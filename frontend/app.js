import { EditorView, basicSetup } from "codemirror";
import { python } from "@codemirror/lang-python";
import { javascript } from "@codemirror/lang-javascript";
import { oneDark } from "@codemirror/theme-one-dark";
import { STARTERS, icon } from "./icons.js";
import {
  esc,
  filteredProblems,
  solvedSet,
  diffBadge,
} from "./ui.js";
import {
  renderWelcome,
  renderRegister,
  renderSignIn,
  renderRecover,
} from "./views/auth.js";
import {
  renderPracticeHome,
  renderProblems,
  renderProblemReader,
  renderProgress,
  renderNotifications,
  renderAccount,
} from "./views/practice.js";
import {
  renderWorkspace,
  renderLanguageSwitch,
  renderRun,
  renderSubmit,
  renderSubmissionResult,
  renderApproachFeedback,
  renderHistory,
  renderPrivateReview,
  renderAppeal,
} from "./views/workspace.js";
import {
  renderContributeHub,
  renderSubmitProblemForm,
  renderAddTestCaseForm,
  renderReportProblemForm,
  renderMyContributions,
  renderVerifiedAppearances,
  renderSeenInExamForm,
  renderSeenInInterviewForm,
  renderEvidenceReceipt,
} from "./views/contribute.js";
import {
  renderStaffQueue,
  renderContributionReview,
  renderEvidenceReview,
  renderAuthorshipReview,
  renderPublication,
  renderAdmin,
  renderJudgeSettings,
} from "./views/staff.js";

import { renderContests, renderContest } from "./views/contests.js";

const appEl = document.querySelector("#app");
const modalEl = document.querySelector("#modal");
const toastEl = document.querySelector("#toast");

let state = { problems: [], counts: [], companies: [], languages: [], configuredLanguages: [], jobs: [], tickets: [], notifications: [], unreadCount: 0, user: null, preferences: {} };
let prefs = { query: "", topic: "", difficulty: "", status: "", lang: "Python", problem: undefined };
let editor = null;
let editorProblemId = null;
let editorLang = null;
let dirty = false;
let savingTimer = null;
let prefTimer = null;
let pollTimer = null;
let toastTimer = null;
let focusMode = false;
let runCustomInput = "";
let runMode = "sample";
let runSampleIdx = 0;
let lastDraftError = false;
let queueFilter = "All";
let problemFormDraft = {};
let historyQuery = "";

// Deep Pine CodeMirror theme layered cleanly on top of oneDark syntax colors
const deepPineTheme = EditorView.theme(
  {
    "&": {
      backgroundColor: "#102B29",
      color: "#F2F1EC",
    },
    ".cm-content": {
      caretColor: "#E5F68B",
      fontFamily: '"IBM Plex Mono", ui-monospace, Consolas, monospace',
    },
    ".cm-gutters": {
      backgroundColor: "#102B29",
      color: "#95B1AE",
      borderRight: "1px solid #1A3533",
    },
    ".cm-activeLine": {
      backgroundColor: "rgba(26, 53, 51, 0.72)",
    },
    ".cm-activeLineGutter": {
      backgroundColor: "#1A3533",
      color: "#F2F1EC",
    },
    ".cm-cursor, .cm-dropCursor": {
      borderLeftColor: "#E5F68B",
      borderLeftWidth: "2px",
    },
    "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection": {
      backgroundColor: "rgba(229, 246, 139, 0.24)",
    },
  },
  { dark: true },
);

function toast(msg) {
  clearTimeout(toastTimer);
  toastEl.textContent = msg;
  toastTimer = setTimeout(() => {
    toastEl.textContent = "";
  }, 4800);
}

async function api(path, data) {
  const res = await fetch(
    "/api/" + path,
    data === undefined
      ? { credentials: "same-origin" }
      : {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", "X-Codeit": "1" },
          body: JSON.stringify(data),
        },
  );
  if (res.status === 429) throw Error("Too many requests. Please wait a minute.");
  const json = await res.json().catch(() => ({ error: "Unexpected response" }));
  if (!res.ok) throw Error(json.error || "Request failed");
  return json;
}

function applyPreferences() {
  const p = state.preferences || {};
  document.documentElement.dataset.theme = p.theme === "high-contrast" ? "high-contrast" : "default";
  document.documentElement.dataset.reduceMotion = p.reduceMotion ? "true" : "false";
  document.documentElement.style.setProperty("--code-font-size", `${Number(p.fontSize) || 15}px`);
}

function draftKey(uid, pid, lang) {
  return `draft:${uid ?? "guest"}:${pid}:${lang}`;
}

function saveLocalDraftHints() {
  const hints = {};
  if (!state.user) return hints;
  for (const p of state.problems || []) {
    for (const l of state.configuredLanguages || []) {
      const key = draftKey(state.user.id, p.id, l.name);
      if (localStorage.getItem(key)) {
        hints[p.id] = l.name;
        break;
      }
    }
  }
  return hints;
}

async function refresh() {
  state = await api("state");
  state.localDraftHints = saveLocalDraftHints();
  if (state.practice) {
    prefs = { ...prefs, ...state.practice };
  }
  if (!prefs.lang) {
    prefs.lang = state.preferences?.defaultLang || state.languages?.[0]?.name || "Python";
  }
  applyPreferences();
}

function savePrefs() {
  if (!state.user) return Promise.resolve();
  return api("practice", {
    problem: prefs.problem,
    lang: prefs.lang || "Python",
    query: prefs.query || "",
    topic: prefs.topic || "",
    difficulty: prefs.difficulty || "",
    status: prefs.status || "",
  }).catch(() => {});
}

function schedulePrefs() {
  clearTimeout(prefTimer);
  prefTimer = setTimeout(() => savePrefs(), 220);
}

function setSaveStatus(text, tone = "ok") {
  const el = document.querySelector("#save-text");
  const dot = document.querySelector("#save-dot");
  if (el) el.textContent = text;
  if (dot) {
    dot.className = "status-dot" + (tone === "warn" ? " status-dot-warn" : tone === "err" ? " status-dot-err" : "");
  }
}

async function flushDraft() {
  clearTimeout(savingTimer);
  if (!editor || !dirty || !editorProblemId || !editorLang) return;
  const code = editor.state.doc.toString();
  const key = draftKey(state.user?.id, editorProblemId, editorLang);
  localStorage.setItem(key, code);
  if (!state.user) {
    dirty = false;
    setSaveStatus("Saved locally", "warn");
    return;
  }
  try {
    await api("draft", { problem: editorProblemId, lang: editorLang, code });
    lastDraftError = false;
    if (editor && code === editor.state.doc.toString()) {
      dirty = false;
      setSaveStatus("Draft saved");
    }
  } catch (err) {
    lastDraftError = true;
    setSaveStatus("Offline buffer saved", "warn");
    throw err;
  }
}

function destroyEditor() {
  if (editor) {
    editor.destroy();
    editor = null;
  }
  editorProblemId = null;
  editorLang = null;
  dirty = false;
}

async function readDraftCode(problemId, lang) {
  const localKey = draftKey(state.user?.id, problemId, lang);
  const local = localStorage.getItem(localKey);
  if (local !== null) return local;
  if (state.user) {
    try {
      const srv = await api(`draft/${problemId}/${encodeURIComponent(lang)}`);
      if (srv?.code !== undefined) return srv.code;
    } catch {
      // Ignore offline draft fetch error
    }
  }
  return STARTERS[lang] || "";
}

async function mountEditor(problemId, lang) {
  const host = document.querySelector("#cm-host");
  if (!host) return;
  const initialCode = await readDraftCode(problemId, lang);
  const key = draftKey(state.user?.id, problemId, lang);
  const langExt =
    lang === "Python"
      ? [python()]
      : lang === "JavaScript"
        ? [javascript()]
        : [];
  const indentSpaces = Number(state.preferences?.indent) === 2 ? 2 : 4;
  editor?.destroy();
  editorProblemId = problemId;
  editorLang = lang;
  editor = new EditorView({
    parent: host,
    doc: initialCode,
    extensions: [
      basicSetup,
      oneDark,
      deepPineTheme,
      ...langExt,
      EditorView.theme({ ".cm-content": { tabSize: String(indentSpaces) } }),
      EditorView.updateListener.of((v) => {
        if (!v.docChanged) return;
        dirty = true;
        setSaveStatus("Saving…", "warn");
        localStorage.setItem(key, v.state.doc.toString());
        clearTimeout(savingTimer);
        savingTimer = setTimeout(() => {
          flushDraft().catch((e) => toast(e.message));
        }, 500);
      }),
    ],
  });
  setSaveStatus(state.user ? "Draft ready" : "Local draft (sign in to sync)", state.user ? "ok" : "warn");
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function openModal(title, html, onSubmit) {
  modalEl.innerHTML = `
    <div class="row-between" style="margin-bottom:14px;">
      <h2 class="headline-sm">${esc(title)}</h2>
      <button type="button" class="btn btn-sm btn-ghost" data-action="close-modal" aria-label="Close">×</button>
    </div>
    <form class="stack">
      ${html}
      <p class="error-inline hidden" id="modal-err" role="alert"></p>
    </form>`;
  if (!modalEl.open) modalEl.showModal();
  const form = modalEl.querySelector("form");
  form.onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.submitter;
    if (btn) btn.disabled = true;
    try {
      await onSubmit(Object.fromEntries(new FormData(form)));
      modalEl.close();
    } catch (err) {
      const errEl = modalEl.querySelector("#modal-err");
      if (errEl) {
        errEl.textContent = err.message;
        errEl.classList.remove("hidden");
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  };
}

function startPolling(rerenderFn) {
  clearInterval(pollTimer);
  pollTimer = setInterval(async () => {
    const needsPoll = (state.jobs || []).some(
      (j) => ["Queued", "Infrastructure failure"].includes(j.verdict) || j.integrity === "Pending",
    );
    if (!needsPoll) return;
    try {
      await refresh();
      rerenderFn();
    } catch {
      // Transient polling error ignored
    }
  }, 1800);
}

export async function navigate(rawPath, replace = false) {
  await flushDraft().catch(() => {});
  clearInterval(pollTimer);
  destroyEditor();

  const urlObj = new URL(rawPath, location.origin);
  const path = urlObj.pathname;
  const params = urlObj.searchParams;
  if (replace) history.replaceState({}, "", path + urlObj.search);
  else if (location.pathname + location.search !== path + urlObj.search) {
    history.pushState({}, "", path + urlObj.search);
  }

  await refresh();

  const authRequired =
    path === "/home" ||
    path === "/progress" ||
    path === "/contests" ||
    path.startsWith("/contests/") ||
    path === "/notifications" ||
    path === "/account" ||
    path === "/history" ||
    path.startsWith("/contribute") ||
    path.startsWith("/review/") ||
    path.startsWith("/appeal/") ||
    path.startsWith("/evidence/") ||
    path.startsWith("/staff/") ||
    /^\/workspace\/\d+\/(submit|run|history|submission)/.test(path) ||
    /^\/problems\/\d+\/(exam|interview)$/.test(path);

  if (authRequired && !state.user) {
    return navigate(`/signin?next=${encodeURIComponent(path + urlObj.search)}`, true);
  }

  if (path.startsWith("/staff/") && (!state.user || state.user.role === "student")) {
    toast("Reviewer or admin access required");
    return navigate("/home", true);
  }

  let m;

  // 01 Welcome / 05 Practice Home
  if (path === "/") {
    appEl.innerHTML = state.user ? renderPracticeHome(state, prefs) : renderWelcome(state);
    bindCommon();
    return;
  }
  if (path === "/welcome") {
    appEl.innerHTML = renderWelcome(state);
    bindCommon();
    return;
  }
  if (path === "/home") {
    appEl.innerHTML = renderPracticeHome(state, prefs);
    bindCommon();
    return;
  }

  // 02 Create account / 03 Sign in / 04 Password recovery
  if (path === "/register") {
    appEl.innerHTML = renderRegister();
    bindRegister();
    return;
  }
  if (path === "/signin") {
    appEl.innerHTML = renderSignIn(state, prefs, params);
    bindSignIn();
    return;
  }
  if (path === "/recover") {
    appEl.innerHTML = renderRecover();
    bindRecover();
    return;
  }

  // 06 Problems
  if (path === "/problems") {
    appEl.innerHTML = renderProblems(state, prefs);
    bindProblems();
    return;
  }

  // 26 Verified Appearances / 27 Seen in an exam / 28 Seen in an interview
  if ((m = path.match(/^\/problems\/(\d+)\/appearances$/))) {
    appEl.innerHTML = renderVerifiedAppearances(state, Number(m[1]));
    return;
  }
  if ((m = path.match(/^\/problems\/(\d+)\/exam$/))) {
    appEl.innerHTML = renderSeenInExamForm(state, Number(m[1]));
    bindEvidenceUploadForm("#form-exam", "Exam", Number(m[1]));
    return;
  }
  if ((m = path.match(/^\/problems\/(\d+)\/interview$/))) {
    appEl.innerHTML = renderSeenInInterviewForm(state, Number(m[1]));
    bindEvidenceUploadForm("#form-interview", "Interview", Number(m[1]));
    return;
  }

  // 07 Problem Reader
  if ((m = path.match(/^\/problems\/(\d+)$/))) {
    const pid = Number(m[1]);
    prefs.problem = pid;
    savePrefs();
    appEl.innerHTML = renderProblemReader(state, pid);
    return;
  }

  // 09 Language Switch
  if ((m = path.match(/^\/workspace\/(\d+)\/languages$/))) {
    const pid = Number(m[1]);
    let draftMeta = {};
    if (state.user) {
      draftMeta = await api(`drafts/${pid}`).catch(() => ({}));
    }
    appEl.innerHTML = renderLanguageSwitch(state, prefs, pid, draftMeta, lastDraftError);
    bindLanguageSearch();
    return;
  }

  // 10 Run
  if ((m = path.match(/^\/workspace\/(\d+)\/run$/))) {
    const pid = Number(m[1]);
    if (params.get("sample") !== null) {
      runMode = "sample";
      runSampleIdx = Number(params.get("sample")) || 0;
    }
    const lang = state.languages?.some((l) => l.name === prefs.lang)
      ? prefs.lang
      : state.languages?.[0]?.name || prefs.lang;
    prefs.lang = lang;
    const codeText = await readDraftCode(pid, lang);
    const draw = () => {
      appEl.innerHTML = renderRun(state, prefs, pid, codeText, runCustomInput, runMode, runSampleIdx);
      const stdinEl = document.querySelector("#run-stdin");
      if (stdinEl && runMode === "custom") {
        stdinEl.oninput = (e) => {
          runCustomInput = e.target.value;
        };
      }
    };
    draw();
    startPolling(draw);
    return;
  }

  // 11 Submit
  if ((m = path.match(/^\/workspace\/(\d+)\/submit$/))) {
    const pid = Number(m[1]);
    const draw = () => {
      const old = document.querySelector("#submit-solution-form");
      if (old?.dataset.submitting === "true") return;
      const values = old ? new FormData(old) : null;
      appEl.innerHTML = renderSubmit(state, prefs, pid);
      if (values) {
        const current = document.querySelector("#submit-solution-form");
        for (const name of ["reasoning","contest","externalEditor","own"]) {
          const input = current?.elements.namedItem(name);
          if (!input) continue;
          if (input.type === "checkbox") input.checked = values.has(name);
          else {
            const value = String(values.get(name) || "");
            if (name === "contest" && value && ![...input.options].some(option=>option.value===value)) {
              const unavailable = new Option("Previously selected contest no longer available",value,true,true);
              input.add(unavailable);
              input.value=value; // server rejects stale selections; never silently switch to practice.
            } else input.value=value;
          }
        }
      }
      bindSubmitForm(pid);
    };
    draw();
    startPolling(draw);
    return;
  }

  // 14 Approach Feedback
  if ((m = path.match(/^\/workspace\/(\d+)\/submission\/(\d+)\/feedback$/))) {
    appEl.innerHTML = renderApproachFeedback(state, prefs, Number(m[1]), Number(m[2]));
    return;
  }

  // 12 Failures / 13 Accepted
  if ((m = path.match(/^\/workspace\/(\d+)\/submission\/(\d+)$/))) {
    const pid = Number(m[1]);
    const jid = Number(m[2]);
    const draw = () => {
      appEl.innerHTML = renderSubmissionResult(state, prefs, pid, jid);
    };
    draw();
    startPolling(draw);
    return;
  }

  // 15 History (problem-scoped or global)
  if ((m = path.match(/^\/workspace\/(\d+)\/history$/))) {
    const pid = Number(m[1]);
    const attemptId = params.get("attempt") ? Number(params.get("attempt")) : null;
    appEl.innerHTML = renderHistory(state, pid, attemptId, historyQuery);
    bindHistorySearch(pid, attemptId);
    return;
  }
  if (path === "/history") {
    const attemptId = params.get("attempt") ? Number(params.get("attempt")) : null;
    appEl.innerHTML = renderHistory(state, null, attemptId, historyQuery);
    bindHistorySearch(null, attemptId);
    return;
  }

  // 08 Workspace
  if ((m = path.match(/^\/workspace\/(\d+)$/))) {
    const pid = Number(m[1]);
    prefs.problem = pid;
    if (state.languages?.length && !state.languages.some((l) => l.name === prefs.lang)) {
      prefs.lang = state.languages[0].name;
    }
    savePrefs();
    appEl.innerHTML = renderWorkspace(state, prefs, pid, focusMode);
    await mountEditor(pid, prefs.lang || "Python");
    return;
  }

  // 16 Private Review / 17 Appeal
  if ((m = path.match(/^\/review\/submission\/(\d+)$/))) {
    const jid = Number(m[1]);
    const draw = () => {
      appEl.innerHTML = renderPrivateReview(state, jid);
    };
    draw();
    startPolling(draw);
    return;
  }
  if ((m = path.match(/^\/appeal\/(\d+)$/))) {
    const jid = Number(m[1]);
    appEl.innerHTML = renderAppeal(state, jid);
    bindAppealForm(jid);
    return;
  }

  if (path === "/contests") {
    appEl.innerHTML = renderContests(state);
    bindContestForm("create-contest", async form => {
      const data = new FormData(form);
      const result = await api("contests", {
        title: String(data.get("title") || ""),
        starts: new Date(String(data.get("starts"))).getTime(),
        ends: new Date(String(data.get("ends"))).getTime(),
        problems: data.getAll("problem").map(Number),
      });
      await navigate("/contests/" + result.id);
    });
    return;
  }
  if ((m = path.match(/^\/contests\/(\d+)$/))) {
    const cid = Number(m[1]);
    try {
      const result = await api("contests/" + cid);
      appEl.innerHTML = renderContest(state,result);
      bindContestForm("join-contest", async () => {
        await api("contests/" + cid + "/join",{consent:true});
        await navigate("/contests/" + cid,true);
      });
    } catch (err) {
      toast(err.message);
      return navigate("/contests", true);
    }
    return;
  }

  // 18 Progress / 19 Notifications / 20 Account
  if (path === "/progress") {
    appEl.innerHTML = renderProgress(state);
    return;
  }
  if (path === "/notifications") {
    appEl.innerHTML = renderNotifications(state);
    return;
  }
  if (path === "/account") {
    appEl.innerHTML = renderAccount(state);
    bindPrefsForm();
    return;
  }

  // 21-25 Contribution Center
  if (path === "/contribute") {
    appEl.innerHTML = renderContributeHub(state);
    return;
  }
  if (path === "/contribute/problem") {
    try {
      const saved = JSON.parse(localStorage.getItem("codeit:problem-draft") || "null");
      if (saved && !Object.keys(problemFormDraft).length) problemFormDraft = saved;
    } catch {
      // Ignore corrupt draft
    }
    appEl.innerHTML = renderSubmitProblemForm(problemFormDraft);
    bindSubmitProblemForm();
    return;
  }
  if (path === "/contribute/test-case") {
    const pid = params.get("problem") ? Number(params.get("problem")) : null;
    appEl.innerHTML = renderAddTestCaseForm(state, pid);
    bindTestForm();
    return;
  }
  if (path === "/contribute/report") {
    const pid = params.get("problem") ? Number(params.get("problem")) : null;
    appEl.innerHTML = renderReportProblemForm(state, pid);
    bindReportForm();
    return;
  }
  if (path === "/contribute/mine") {
    appEl.innerHTML = renderMyContributions(state);
    return;
  }

  // 29 Private Evidence Receipt
  if ((m = path.match(/^\/evidence\/receipt\/(\d+)$/))) {
    appEl.innerHTML = renderEvidenceReceipt(state, Number(m[1]));
    bindReplaceEvidenceForm();
    return;
  }

  // 30-36 Staff Console
  if (path === "/staff/queue") {
    const q = await api("queue");
    appEl.innerHTML = renderStaffQueue(state, q, queueFilter);
    const sel = document.querySelector("#queue-filter");
    if (sel) {
      sel.onchange = (e) => {
        queueFilter = e.target.value;
        navigate("/staff/queue", true);
      };
    }
    return;
  }
  if ((m = path.match(/^\/staff\/contributions\/(\d+)$/))) {
    const q = await api("queue");
    appEl.innerHTML = renderContributionReview(state, q, Number(m[1]));
    bindStaffDecisionForm("#staff-decision-form", "#staff-decision-err");
    return;
  }
  if ((m = path.match(/^\/staff\/evidence\/(\d+)$/))) {
    const q = await api("queue");
    appEl.innerHTML = renderEvidenceReview(state, q, Number(m[1]));
    bindStaffDecisionForm("#evidence-decision-form", "#evidence-decision-err");
    return;
  }
  if ((m = path.match(/^\/staff\/integrity\/(\d+)$/))) {
    const q = await api("queue");
    appEl.innerHTML = renderAuthorshipReview(state, q, Number(m[1]));
    bindStaffJobReviewForm();
    return;
  }
  if (path === "/staff/publication") {
    const pub = await api("publication");
    appEl.innerHTML = renderPublication(state, pub);
    return;
  }
  if (path === "/staff/admin") {
    const adm = await api("admin/overview");
    appEl.innerHTML = renderAdmin(state, adm);
    bindAdminActions();
    return;
  }
  if (path === "/staff/judge") {
    const adm = await api("admin/overview");
    appEl.innerHTML = renderJudgeSettings(state, adm);
    return;
  }

  // Fallback
  return navigate(state.user ? "/home" : "/", true);
}

function bindCommon() {}

function bindRegister() {
  const form = document.querySelector("#register-form");
  const pwInput = form?.querySelector("[name=password]");
  if (pwInput) {
    pwInput.oninput = () => {
      const ok = pwInput.value.length >= 10;
      const rule = document.querySelector("#pw-rule-len");
      if (rule) {
        rule.classList.toggle("text-success", ok);
        rule.classList.toggle("muted", !ok);
      }
    };
  }
  if (!form) return;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const errEl = document.querySelector("#register-error");
    errEl.classList.add("hidden");
    const data = Object.fromEntries(new FormData(form));
    try {
      await api("auth", {
        name: data.name.trim(),
        fullName: data.fullName.trim(),
        email: data.email.trim(),
        password: data.password,
        register: true,
      });
      toast("Account created — welcome to Code it!");
      navigate("/home");
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove("hidden");
    }
  };
}

function bindSignIn() {
  const form = document.querySelector("#signin-form");
  if (!form) return;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const errBox = document.querySelector("#signin-error");
    errBox.classList.add("hidden");
    const data = Object.fromEntries(new FormData(form));
    try {
      await api("auth", { name: data.name.trim(), password: data.password, register: false });
      const next = form.dataset.next;
      if (next && next.startsWith("/")) navigate(next);
      else navigate("/home");
    } catch (err) {
      document.querySelector("#signin-error-title").textContent = err.message;
      errBox.classList.remove("hidden");
    }
  };
}

function bindRecover() {
  const reqForm = document.querySelector("#recover-request-form");
  if (reqForm) {
    reqForm.onsubmit = async (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(reqForm));
      try {
        const res = await api("auth/recover", { identifier: data.identifier });
        document.querySelector("#recover-sent-msg").textContent = res.message;
        document.querySelector("#recover-sent").classList.remove("hidden");
      } catch (err) {
        toast(err.message);
      }
    };
  }
  const resetForm = document.querySelector("#recover-reset-form");
  if (resetForm) {
    resetForm.onsubmit = async (e) => {
      e.preventDefault();
      const errEl = document.querySelector("#recover-reset-err");
      errEl.classList.add("hidden");
      const data = Object.fromEntries(new FormData(resetForm));
      try {
        await api("auth/reset", data);
        document.querySelector("#recover-reset-ok").classList.remove("hidden");
        resetForm.reset();
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove("hidden");
      }
    };
  }
}

function updateProblemsResults() {
  const list = filteredProblems(state, prefs);
  const done = solvedSet(state);
  const countEl = document.querySelector("#problems-count");
  if (countEl) countEl.textContent = `${list.length} match${list.length === 1 ? "" : "es"} · ${state.problems.length} published`;
  const box = document.querySelector("#problems-results");
  if (!box) return;
  if (!list.length) {
    box.innerHTML = `<div class="card card-lg" style="align-items:center; text-align:center; padding:48px 24px;"><span class="muted">${icon("search_off", "icon-xl")}</span><h2 class="headline-md">No matching problems</h2><p class="body-md muted" style="max-width:42ch;">No published problems match your current search and filter combination.</p><button type="button" class="btn btn-primary" data-action="reset-filters">Reset filters</button></div>`;
    return;
  }
  const rowsHtml = list
    .map((p) => {
      const isSolved = done.has(p.id);
      const isResume = prefs.problem === p.id;
      return `
        <tr class="${isResume ? "row-resume" : ""}">
          <td class="mono-sm ${isResume ? "" : "muted"}">#${p.id}</td>
          <td><div class="row" style="gap:8px;"><a href="/problems/${p.id}" data-nav class="problem-title-link">${esc(p.title)}</a>${isResume ? `<span class="sample-preview-chip"><span class="range">active</span><span>${esc(prefs.lang || "Python")}</span></span>` : ""}</div></td>
          <td class="body-sm muted">${esc(p.topic)}</td>
          <td>${diffBadge(p.difficulty)}</td>
          <td><a href="${isResume ? `/workspace/${p.id}` : `/problems/${p.id}`}" data-nav>${isSolved ? `<span class="row text-success label-md" style="gap:5px;">${icon("check_circle", "icon-sm")}<span>Solved</span></span>` : isResume ? `<span class="link label-md">Resume draft</span>` : `<span class="label-md muted">Unsolved</span>`}</a></td>
        </tr>`;
    })
    .join("");
  const mobileHtml = list
    .map((p) => {
      const isSolved = done.has(p.id);
      const isResume = prefs.problem === p.id;
      return `<a href="${isResume ? `/workspace/${p.id}` : `/problems/${p.id}`}" data-nav class="list-row ${isResume ? "list-row-active" : ""}"><div class="stack-sm" style="width:100%;"><div class="row-between"><span class="mono-sm muted">#${p.id} · ${esc(p.topic)}</span>${diffBadge(p.difficulty)}</div><div style="font-weight:600; font-size:16px;">${esc(p.title)}</div><div class="row-between">${isSolved ? `<span class="row text-success label-sm" style="gap:4px;">${icon("check_circle", "icon-sm")}Solved</span>` : `<span class="label-sm ${isResume ? "text-primary" : "muted"}">${isResume ? "Resume draft →" : "Unsolved"}</span>`}<span class="mono-xs muted">v${p.version}</span></div></div></a>`;
    })
    .join("");
  box.innerHTML = `<div class="card card-flush ledger-desktop"><table class="ledger-table"><thead><tr><th scope="col" style="width:92px;">No.</th><th scope="col">Title</th><th scope="col" style="width:190px; white-space:nowrap;">Topic</th><th scope="col" style="width:120px;">Difficulty</th><th scope="col" style="width:150px;">Status</th></tr></thead><tbody>${rowsHtml}</tbody></table></div><div class="card card-flush mobile-problem-cards divider-list">${mobileHtml}</div>`;
}

function bindProblems() {
  const bar = document.querySelector("#problems-filters");
  if (!bar) return;
  const map = {
    "filter-query": "query",
    "filter-topic": "topic",
    "filter-difficulty": "difficulty",
    "filter-status": "status",
  };
  bar.oninput = (e) => {
    if (e.target.id === "filter-query") {
      prefs.query = e.target.value;
      updateProblemsResults();
      schedulePrefs();
    }
  };
  bar.onchange = (e) => {
    const key = map[e.target.id];
    if (!key || key === "query") return;
    prefs[key] = e.target.value;
    updateProblemsResults();
    schedulePrefs();
  };
}

function bindLanguageSearch() {
  const input = document.querySelector("#lang-search");
  if (!input) return;
  input.oninput = () => {
    const q = input.value.trim().toLowerCase();
    for (const el of document.querySelectorAll("#lang-list [data-search]")) {
      el.classList.toggle("hidden", Boolean(q) && !el.dataset.search.includes(q));
    }
  };
}

function bindHistorySearch(problemId, attemptId) {
  const input = document.querySelector("#history-search");
  if (!input) return;
  input.oninput = () => {
    historyQuery = input.value;
    const html = renderHistory(state, problemId, attemptId, historyQuery);
    appEl.innerHTML = html;
    const nextInput = document.querySelector("#history-search");
    if (nextInput) {
      nextInput.focus();
      nextInput.setSelectionRange(historyQuery.length, historyQuery.length);
      bindHistorySearch(problemId, attemptId);
    }
  };
}

function bindContestForm(formId, submit) {
  const form = document.getElementById(formId);
  if (!form) return;
  form.onsubmit = async event => {
    event.preventDefault();
    const btn = event.submitter;
    const error = document.querySelector("#contest-error");
    error.classList.add("hidden");
    if (btn) btn.disabled = true;
    try { await submit(form); }
    catch (err) { error.textContent=err.message; error.classList.remove("hidden"); }
    finally { if (btn) btn.disabled=false; }
  };
}

function bindSubmitForm(problemId) {
  const form = document.querySelector("#submit-solution-form");
  if (!form) return;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const errEl = document.querySelector("#submit-err");
    errEl.classList.add("hidden");
    const btn = e.submitter;
    if (btn) btn.disabled = true;
    form.dataset.submitting = "true";
    try {
      const lang = state.languages?.some((l) => l.name === prefs.lang)
        ? prefs.lang
        : state.languages?.[0]?.name || prefs.lang;
      const code = await readDraftCode(problemId, lang);
      if (!code.trim()) throw Error("Your draft is empty. Write a solution before submitting.");
      const fd = new FormData(form);
      const job = await api("job", {
        problem: problemId,
        lang,
        code,
        run: false,
        own: Boolean(fd.get("own")),
        externalEditor: Boolean(fd.get("externalEditor")),
        reasoning: String(fd.get("reasoning") || ""),
        contest: fd.get("contest") ? Number(fd.get("contest")) : undefined,
      });
      toast(`Submitted #${job.id} · Queued`);
      navigate(`/workspace/${problemId}/submission/${job.id}`);
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove("hidden");
    } finally {
      form.dataset.submitting = "false";
      if (btn) btn.disabled = false;
    }
  };
}

function bindAppealForm(jobId) {
  const form = document.querySelector("#appeal-form");
  if (!form) return;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const errEl = document.querySelector("#appeal-err");
    errEl.classList.add("hidden");
    const reason = String(new FormData(form).get("reason") || "");
    try {
      await api("appeal", { id: jobId, reason });
      toast("Appeal submitted — reopened for private review");
      navigate(`/review/submission/${jobId}`);
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove("hidden");
    }
  };
}

function bindPrefsForm() {
  const form = document.querySelector("#prefs-form");
  if (!form) return;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    try {
      await api("preferences", {
        fontSize: Number(fd.get("fontSize")),
        theme: String(fd.get("theme")),
        indent: Number(fd.get("indent")),
        defaultLang: String(fd.get("defaultLang")),
        reduceMotion: Boolean(fd.get("reduceMotion")),
        privateHistory: Boolean(fd.get("privateHistory")),
      });
      await refresh();
      toast("Preferences saved");
    } catch (err) {
      toast(err.message);
    }
  };
}

function readProblemFormData(form) {
  const fd = new FormData(form);
  const examples = [];
  document.querySelectorAll("[data-example-row]").forEach((_, i) => {
    const input = String(fd.get(`ex_input_${i}`) || "").trim();
    const expected = String(fd.get(`ex_expected_${i}`) || "").trim();
    const why = String(fd.get(`ex_why_${i}`) || "").trim();
    if (input || expected || why) examples.push({ input, expected, why });
  });
  const tests = [];
  document.querySelectorAll("[data-test-row]").forEach((_, i) => {
    const input = String(fd.get(`tc_input_${i}`) || "").trim();
    const expected = String(fd.get(`tc_expected_${i}`) || "").trim();
    if (input || expected) tests.push({ input, expected });
  });
  return {
    title: String(fd.get("title") || ""),
    topic: String(fd.get("topic") || ""),
    difficulty: String(fd.get("difficulty") || "Medium"),
    statement: String(fd.get("statement") || ""),
    constraints: String(fd.get("constraints") || ""),
    format: String(fd.get("format") || ""),
    output: String(fd.get("output") || ""),
    hint: String(fd.get("hint") || ""),
    privateApproach: String(fd.get("privateApproach") || ""),
    examples,
    tests,
  };
}

async function runDupCheck(form) {
  const data = readProblemFormData(form);
  const banner = document.querySelector("#dup-check-banner");
  if (!banner) return;
  try {
    const matches = await api("check-duplicate", {
      title: data.title,
      statement: data.statement,
      examples: data.examples.map(({ input, expected }) => ({ input, expected })),
    });
    if (matches.length) {
      banner.className = "card card-warning card-sm";
      banner.innerHTML = `<span class="label-md">Potential duplicates detected (${matches.length})</span>${matches.map((m) => `<p class="body-sm"><strong>${esc(m.label)}</strong> (${esc(m.kind)}, ${m.score}%) — ${esc(m.reasons.join(", "))}</p>`).join("")}`;
    } else {
      banner.className = "card card-success card-sm";
      banner.innerHTML = `<span class="label-md">No exact or near duplicates detected</span>`;
    }
  } catch (err) {
    toast(err.message);
  }
}

function bindSubmitProblemForm() {
  const form = document.querySelector("#form-problem");
  if (!form) return;
  form.oninput = () => {
    problemFormDraft = readProblemFormData(form);
    localStorage.setItem("codeit:problem-draft", JSON.stringify(problemFormDraft));
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const errEl = document.querySelector("#form-problem-err");
    errEl.classList.add("hidden");
    try {
      const data = readProblemFormData(form);
      const t = await api("ticket", { kind: "Problem", data });
      problemFormDraft = {};
      localStorage.removeItem("codeit:problem-draft");
      toast(`Receipt #CR-${t.id} submitted for review`);
      navigate("/contribute/mine");
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove("hidden");
    }
  };
}

function bindTestForm() {
  const form = document.querySelector("#form-test");
  if (!form) return;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const errEl = document.querySelector("#form-test-err");
    errEl.classList.add("hidden");
    const fd = new FormData(form);
    try {
      const t = await api("ticket", {
        kind: "Test",
        data: {
          problem: Number(fd.get("problem")),
          input: String(fd.get("input") || ""),
          expected: String(fd.get("expected") || ""),
          edge: String(fd.get("edge") || ""),
        },
      });
      toast(`Receipt #CR-${t.id} submitted for review`);
      navigate("/contribute/mine");
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove("hidden");
    }
  };
}

function bindReportForm() {
  const form = document.querySelector("#form-report");
  if (!form) return;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const errEl = document.querySelector("#form-report-err");
    errEl.classList.add("hidden");
    const fd = new FormData(form);
    try {
      const t = await api("ticket", {
        kind: "Report",
        data: {
          problem: Number(fd.get("problem")),
          category: String(fd.get("category") || "Other"),
          description: String(fd.get("description") || ""),
          steps: String(fd.get("steps") || ""),
          expected: String(fd.get("expected") || ""),
          actual: String(fd.get("actual") || ""),
        },
      });
      toast(`Receipt #CR-${t.id} received`);
      navigate("/contribute/mine");
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove("hidden");
    }
  };
}

function bindEvidenceUploadForm(sel, kind, problemId) {
  const form = document.querySelector(sel);
  if (!form) return;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const errEl = form.querySelector(".error-inline");
    errEl.classList.add("hidden");
    const btn = e.submitter;
    if (btn) btn.disabled = true;
    try {
      const fd = new FormData(form);
      const file = fd.get("file");
      if (!(file instanceof File) || !file.size) throw Error("Attach a PNG, JPEG, or static PDF.");
      if (file.size > 3000000) throw Error("Maximum file size is 3 MB.");
      const base64 = await fileToBase64(file);
      const data = Object.fromEntries(fd.entries());
      delete data.file;
      data.problem = problemId;
      data.permission = Boolean(fd.get("permission"));
      const t = await api("ticket", { kind, data, file: base64 });
      toast(`Receipt #EV-${t.id} stored privately`);
      navigate(`/evidence/receipt/${t.id}`);
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove("hidden");
    } finally {
      if (btn) btn.disabled = false;
    }
  };
}

function bindReplaceEvidenceForm() {
  const form = document.querySelector("#replace-evidence-form");
  if (!form) return;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const file = new FormData(form).get("file");
    if (!(file instanceof File) || !file.size) return;
    if (file.size > 3000000) return toast("Maximum file size is 3 MB");
    try {
      const base64 = await fileToBase64(file);
      await api(`evidence/${form.dataset.ticket}/replace`, { file: base64 });
      toast("Replacement redacted evidence uploaded");
      navigate(`/evidence/receipt/${form.dataset.ticket}`, true);
    } catch (err) {
      toast(err.message);
    }
  };
}

function bindStaffDecisionForm(sel, errSel) {
  const form = document.querySelector(sel);
  if (!form) return;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const errEl = document.querySelector(errSel);
    errEl.classList.add("hidden");
    const fd = new FormData(form);
    const payload = {
      id: Number(form.dataset.ticket),
      status: String(fd.get("status")),
      reason: String(fd.get("reason") || ""),
      checked: Boolean(fd.get("checked")),
      proof: Boolean(fd.get("proof")),
      match: Boolean(fd.get("match")),
      canonical: fd.get("canonical") ? String(fd.get("canonical")) : undefined,
      event: fd.get("event") ? String(fd.get("event")) : undefined,
      target: fd.get("target") ? Number(fd.get("target")) : undefined,
      approaches: fd.get("approaches")
        ? String(fd.get("approaches"))
            .split("\n")
            .map((x) => x.trim())
            .filter(Boolean)
        : undefined,
    };
    try {
      await api("decision", payload);
      toast("Decision recorded");
      navigate("/staff/queue");
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove("hidden");
    }
  };
}

function bindStaffJobReviewForm() {
  const form = document.querySelector("#staff-job-review-form");
  if (!form) return;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const errEl = document.querySelector("#staff-job-err");
    errEl.classList.add("hidden");
    const fd = new FormData(form);
    const isIntegrity = form.dataset.mode === "integrity";
    const payload = isIntegrity
      ? {
          id: Number(form.dataset.job),
          status: String(fd.get("status")),
          reason: String(fd.get("reason") || ""),
        }
      : {
          id: Number(form.dataset.job),
          status: "Grade",
          index: Number(fd.get("index")),
          parts: [fd.get("time"), fd.get("space"), fd.get("clarity"), fd.get("edges")].map(Number),
          reason: String(fd.get("reason") || ""),
          tip: String(fd.get("tip") || ""),
        };
    try {
      await api("review", payload);
      toast("Review decision saved");
      navigate("/staff/queue");
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove("hidden");
    }
  };
}

function bindAdminActions() {
  const orgForm = document.querySelector("#org-form");
  if (orgForm) {
    orgForm.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(orgForm);
      try {
        await api("organization", {
          kind: String(fd.get("kind")),
          name: String(fd.get("name")),
          aliases: String(fd.get("aliases") || "")
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean),
        });
        toast("Organization updated");
        navigate("/staff/admin", true);
      } catch (err) {
        toast(err.message);
      }
    };
  }
  document.querySelectorAll(".role-select").forEach((sel) => {
    sel.onchange = async () => {
      try {
        await api("admin/role", { userId: Number(sel.dataset.user), role: sel.value });
        toast("Role updated");
      } catch (err) {
        toast(err.message);
        navigate("/staff/admin", true);
      }
    };
  });
}

async function handleAction(el) {
  const action = el.dataset.action;
  if (action === "close-modal") return modalEl.close();
  if (action === "logout") {
    await flushDraft().catch(() => {});
    await api("logout", {});
    location.assign("/");
    return;
  }
  if (action === "reset-filters") {
    Object.assign(prefs, { query: "", topic: "", difficulty: "", status: "" });
    await savePrefs();
    return navigate("/problems", true);
  }
  if (action === "filter-jump") {
    prefs.query = "";
    prefs.topic = el.dataset.topic || "";
    prefs.difficulty = el.dataset.difficulty || "";
    prefs.status = "";
    await savePrefs();
    return navigate("/problems");
  }
  if (action === "toggle-focus") {
    focusMode = !focusMode;
    document.querySelector("#workspace-grid")?.classList.toggle("focus-mode", focusMode);
    el.querySelector("span")?.replaceWith(
      Object.assign(document.createElement("span"), { textContent: focusMode ? "Exit focus" : "Focus mode" }),
    );
    return;
  }
  if (action === "load-sample") {
    const pid = Number(el.dataset.problem);
    const sIdx = Number(el.dataset.sample) || 0;
    const p = state.problems.find((x) => x.id === pid);
    runMode = "sample";
    runSampleIdx = sIdx;
    runCustomInput = p?.examples?.[sIdx]?.input || "";
    return navigate(`/workspace/${pid}/run?sample=${sIdx}`);
  }
  if (action === "run-sample") {
    await flushDraft().catch(() => {});
    if (!state.user) return navigate(`/signin?next=${encodeURIComponent(location.pathname)}`);
    if (!state.languages?.some((l) => l.name === prefs.lang)) {
      return toast("Judge offline — your draft is saved safely.");
    }
    const job = await api("job", {
      problem: editorProblemId,
      lang: prefs.lang,
      code: editor.state.doc.toString(),
      input: "",
      run: true,
    });
    toast(`Run #${job.id} queued`);
    runMode = "sample";
    runSampleIdx = 0;
    return navigate(`/workspace/${editorProblemId}/run`);
  }
  if (action === "go-submit") {
    await flushDraft().catch(() => {});
    if (!editorProblemId) return;
    return navigate(`/workspace/${editorProblemId}/submit`);
  }
  if (action === "pick-lang") {
    const lang = el.dataset.lang;
    const pid = Number(el.dataset.problem);
    prefs.lang = lang;
    await savePrefs();
    toast(`Switched to ${lang}`);
    return navigate(`/workspace/${pid}`);
  }
  if (action === "restore-starter") {
    const pid = Number(el.dataset.problem);
    const starter = STARTERS[prefs.lang] || "";
    localStorage.setItem(draftKey(state.user?.id, pid, prefs.lang), starter);
    if (state.user) await api("draft", { problem: pid, lang: prefs.lang, code: starter });
    toast(`Restored starter template for ${prefs.lang}`);
    return navigate(`/workspace/${pid}`);
  }
  if (action === "retry-draft-save") {
    lastDraftError = false;
    toast("Draft sync will retry on next save");
    return navigate(location.pathname, true);
  }
  if (action === "run-tab") {
    runMode = el.dataset.mode;
    runSampleIdx = Number(el.dataset.sample) || 0;
    return navigate(`/workspace/${el.dataset.problem}/run`, true);
  }
  if (action === "execute-run") {
    const pid = Number(el.dataset.problem);
    const stdinEl = document.querySelector("#run-stdin");
    const custom = el.dataset.mode === "custom" ? (stdinEl?.value || runCustomInput) : "";
    const lang = state.languages?.some((l) => l.name === prefs.lang)
      ? prefs.lang
      : state.languages?.[0]?.name || prefs.lang;
    const code = await readDraftCode(pid, lang);
    if (!code.trim()) return toast("Write some code in the editor first.");
    const job = await api("job", { problem: pid, lang, code, input: custom, run: true });
    toast(`Run #${job.id} queued`);
    return navigate(`/workspace/${pid}/run`, true);
  }
  if (action === "retry-job") {
    await api("job/retry", { id: Number(el.dataset.job) });
    toast("Safe retry scheduled");
    return navigate(location.pathname, true);
  }
  if (action === "appeal-chip") {
    const ta = document.querySelector("#appeal-reason");
    if (ta) {
      ta.value = el.dataset.text + ta.value;
      ta.focus();
    }
    return;
  }
  if (action === "mark-all-read") {
    await api("notifications/read", { allRead: true });
    toast("All notifications marked read");
    return navigate("/notifications", true);
  }
  if (action === "add-example-row") {
    const box = document.querySelector("#example-rows");
    const idx = box.querySelectorAll("[data-example-row]").length;
    box.insertAdjacentHTML(
      "beforeend",
      `<div class="dynamic-pair" data-example-row><div class="grid-2"><label class="field"><span class="field-label">Example ${idx + 1} input</span><textarea class="code-input" rows="2" name="ex_input_${idx}" required></textarea></label><label class="field"><span class="field-label">Expected output</span><textarea class="code-input" rows="2" name="ex_expected_${idx}" required></textarea></label></div><label class="field"><span class="field-label">Explanation</span><input type="text" name="ex_why_${idx}" required /></label></div>`,
    );
    return;
  }
  if (action === "add-test-row") {
    const box = document.querySelector("#test-rows");
    const idx = box.querySelectorAll("[data-test-row]").length;
    box.insertAdjacentHTML(
      "beforeend",
      `<div class="dynamic-pair" data-test-row><div class="grid-2"><label class="field"><span class="field-label">Test ${idx + 1} input</span><textarea class="code-input" rows="2" name="tc_input_${idx}" required></textarea></label><label class="field"><span class="field-label">Expected output</span><textarea class="code-input" rows="2" name="tc_expected_${idx}" required></textarea></label></div></div>`,
    );
    return;
  }
  if (action === "check-dup-now") {
    const form = document.querySelector("#form-problem");
    if (form) return runDupCheck(form);
    return;
  }
  if (action === "check-constraint-now") {
    const form = document.querySelector("#form-test");
    if (!form) return;
    const fd = new FormData(form);
    const res = await api("constraint-check", {
      problem: Number(fd.get("problem")),
      input: String(fd.get("input") || ""),
      expected: String(fd.get("expected") || ""),
    });
    const out = document.querySelector("#constraint-preview");
    out.className = `card card-sm ${res.ok ? "card-success" : "card-error-soft"}`;
    out.textContent = res.message;
    return;
  }
  if (action === "resubmit-problem") {
    const t = state.tickets.find((x) => x.id === Number(el.dataset.ticket));
    if (t) {
      problemFormDraft = { ...t.data };
      return navigate("/contribute/problem");
    }
    return;
  }
  if (action === "open-withdraw") {
    const tid = Number(el.dataset.ticket);
    return openModal(
      "Withdraw receipt #" + tid,
      `<p class="body-sm muted">For evidence submissions, the stored private proof is permanently deleted immediately.</p><label class="field"><span class="field-label">Reason</span><textarea name="reason" minlength="5" required placeholder="Reason for withdrawal"></textarea></label><button type="submit" class="btn btn-danger-outline self-start">Confirm withdrawal</button>`,
      async (d) => {
        await api("decision", { id: tid, status: "Withdrawn", reason: d.reason });
        toast("Receipt withdrawn");
        navigate(location.pathname, true);
      },
    );
  }
  if (action === "fetch-evidence-link") {
    const tid = Number(el.dataset.ticket);
    const res = await api(`evidence-token/${tid}`, {});
    const slot = document.querySelector("#evidence-link-slot");
    if (slot) {
      const mins = Math.max(1, Math.round((res.expires - Date.now()) / 60000));
      slot.innerHTML = `<a target="_blank" rel="noopener noreferrer" href="${esc(res.url)}" class="link">Inspect private evidence (expires in ${mins}m) ↗</a>`;
    }
    return;
  }
  if (action === "purge-expired") {
    const res = await api("admin/purge", {});
    toast(`Purged ${res.proofs} proof blobs, ${res.sessions} sessions, ${res.evidenceTokens} tokens`);
    return navigate("/staff/admin", true);
  }
}

document.addEventListener("click", (e) => {
  const navEl = e.target.closest("a[data-nav]");
  if (navEl && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
    e.preventDefault();
    const markId = navEl.dataset.markRead;
    if (markId && state.user) {
      api("notifications/read", { ids: [markId] }).catch(() => {});
    }
    navigate(navEl.getAttribute("href")).catch((err) => toast(err.message));
    return;
  }
  const actEl = e.target.closest("[data-action]");
  if (actEl) {
    e.preventDefault();
    handleAction(actEl).catch((err) => toast(err.message));
  }
});

document.addEventListener("keydown", (e) => {
  if (!editor || modalEl.open) return;
  if (e.ctrlKey && e.shiftKey && e.key === "Enter") {
    e.preventDefault();
    handleAction({ dataset: { action: "go-submit" } }).catch((err) => toast(err.message));
  } else if (e.ctrlKey && e.key === "Enter") {
    e.preventDefault();
    handleAction({ dataset: { action: "run-sample" } }).catch((err) => toast(err.message));
  } else if (e.ctrlKey && e.key === "\\") {
    e.preventDefault();
    focusMode = !focusMode;
    document.querySelector("#workspace-grid")?.classList.toggle("focus-mode", focusMode);
  }
});

window.addEventListener("popstate", () => {
  navigate(location.pathname + location.search, true).catch((err) => toast(err.message));
});

window.addEventListener("unhandledrejection", (e) => {
  if (e.reason?.message) toast(e.reason.message);
});

navigate(location.pathname + location.search, true).catch((err) => {
  appEl.innerHTML = `<div class="loading-screen"><span class="brand-mark">Code it<span class="brand-cursor"></span></span><p class="error-inline">${esc(err.message)}</p></div>`;
});
