import { icon } from "../icons.js";
import {
  esc,
  appHeader,
  mobileNav,
  backHeader,
  pTitle,
  ticketTone,
  fmtDate,
  fmtBytes,
} from "../ui.js";

// Screen 21 · Contribution Center (Desktop & Mobile)
export function renderContributeHub(state) {
  const mine = (state.tickets || []).filter((t) => ["Problem", "Test", "Report"].includes(t.kind));
  return `
    ${appHeader(state, "contribute", `<a href="/contribute/mine" data-nav class="btn btn-sm desktop-only">My contributions (${mine.length})</a>`)}
    <main class="page page-md">
      <div class="page-head">
        <div>
          <h1 class="headline-lg">Contribution Center</h1>
          <p class="body-md muted mt-xs">Contribute original problems, edge-case tests, or issue reports. All submissions enter a private team queue.</p>
        </div>
        <a href="/contribute/mine" data-nav class="link label-lg">View My contributions →</a>
      </div>

      <div class="grid-3">
        <a href="/contribute/problem" data-nav class="card card-lg card-link">
          <span class="text-primary">${icon("post_add", "icon-lg")}</span>
          <h2 class="headline-md">Submit a Problem</h2>
          <p class="body-md muted">Author a complete statement, constraints, samples, test suite, concept hints, and a private reference approach.</p>
          <span class="link label-lg mt-auto">Open form →</span>
        </a>

        <a href="/contribute/test-case" data-nav class="card card-lg card-link">
          <span class="text-primary">${icon("playlist_add", "icon-lg")}</span>
          <h2 class="headline-md">Add a Test Case</h2>
          <p class="body-md muted">Propose a boundary or corner-case input with expected output and rationale for an existing problem.</p>
          <span class="link label-lg mt-auto">Add test case →</span>
        </a>

        <a href="/contribute/report" data-nav class="card card-lg card-link">
          <span class="text-primary">${icon("flag", "icon-lg")}</span>
          <h2 class="headline-md">Report a Problem</h2>
          <p class="body-md muted">Flag ambiguous wording, incorrect tests, faulty constraints, broken judging, or duplicates.</p>
          <span class="link label-lg mt-auto">Open report →</span>
        </a>
      </div>

      <section class="card card-low" style="flex-direction:row; align-items:center; justify-content:space-between; flex-wrap:wrap;">
        <div class="stack-sm">
          <h3 class="headline-sm">How review works</h3>
          <p class="body-sm muted">1. Automated constraint &amp; duplicate check → 2. Authorized reviewer check (no self-approval) → 3. Versioned publication &amp; rejudging.</p>
        </div>
        <a href="/problems/${state.problems?.[0]?.id || 101}/appearances" data-nav class="link label-md">Exam &amp; interview appearances →</a>
      </section>
    </main>
    ${mobileNav("contribute")}`;
}

// Screen 22 · Submit a Problem (Dedicated Full Form with Live Duplicate Check)
export function renderSubmitProblemForm(draft = {}) {
  const examples = draft.examples?.length ? draft.examples : [{ input: "", expected: "", why: "" }];
  const tests = draft.tests?.length ? draft.tests : [{ input: "", expected: "" }, { input: "", expected: "" }, { input: "", expected: "" }];
  return `
    ${backHeader("/contribute", "Back to Contribution Center", `<span class="mono-sm muted desktop-only" id="contrib-draft-status">Draft saved locally</span>`)}
    <main class="page page-md">
      <div class="stack-sm">
        <h1 class="headline-lg">Submit a Problem</h1>
        <p class="body-md muted">Every new problem passes exact &amp; near-duplicate checks and private reviewer verification before publication.</p>
      </div>

      <form id="form-problem" class="card card-lg stack-lg">
        <div class="grid-12">
          <label class="field col-6">
            <span class="field-label">Title</span>
            <input type="text" name="title" value="${esc(draft.title || "")}" placeholder="e.g. Balanced Parity Segments" required maxlength="120" />
          </label>
          <label class="field col-3">
            <span class="field-label">Topic</span>
            <input type="text" name="topic" value="${esc(draft.topic || "")}" placeholder="Arrays" required maxlength="120" />
          </label>
          <label class="field col-3">
            <span class="field-label">Proposed difficulty</span>
            <select name="difficulty">
              ${["Easy", "Medium", "Hard"].map((d) => `<option ${draft.difficulty === d ? "selected" : ""}>${d}</option>`).join("")}
            </select>
          </label>
        </div>

        <div id="dup-check-banner" class="hidden card card-warning card-sm"></div>

        <label class="field">
          <span class="field-label">Statement</span>
          <textarea name="statement" rows="4" required placeholder="Describe the task clearly without giving away the intended algorithm.">${esc(draft.statement || "")}</textarea>
        </label>

        <div class="grid-2">
          <label class="field">
            <span class="field-label">Constraints</span>
            <textarea name="constraints" rows="2" required placeholder="1 ≤ n ≤ 2000, −10000 ≤ each value ≤ 10000">${esc(draft.constraints || "")}</textarea>
          </label>
          <label class="field">
            <span class="field-label">Input format</span>
            <textarea name="format" rows="2" required placeholder="First line n, second line n space-separated integers.">${esc(draft.format || "")}</textarea>
          </label>
        </div>

        <div class="grid-2">
          <label class="field">
            <span class="field-label">Output format</span>
            <textarea name="output" rows="2" required placeholder="Print a single integer.">${esc(draft.output || "")}</textarea>
          </label>
          <label class="field">
            <span class="field-label">Concept hint (shown on request, no code)</span>
            <textarea name="hint" rows="2" required placeholder="A guiding question that nudges students without giving away the answer.">${esc(draft.hint || "")}</textarea>
          </label>
        </div>

        <div class="stack">
          <div class="row-between">
            <h2 class="headline-sm">Sample examples (min 1)</h2>
            <button type="button" class="btn btn-sm" data-action="add-example-row">+ Add example</button>
          </div>
          <div id="example-rows" class="stack">
            ${examples
              .map(
                (ex, i) => `
              <div class="dynamic-pair" data-example-row>
                <div class="grid-2">
                  <label class="field"><span class="field-label">Example ${i + 1} input</span><textarea class="code-input" rows="2" name="ex_input_${i}" required>${esc(ex.input || "")}</textarea></label>
                  <label class="field"><span class="field-label">Expected output</span><textarea class="code-input" rows="2" name="ex_expected_${i}" required>${esc(ex.expected || "")}</textarea></label>
                </div>
                <label class="field"><span class="field-label">Explanation</span><input type="text" name="ex_why_${i}" value="${esc(ex.why || "")}" required /></label>
              </div>`,
              )
              .join("")}
          </div>
        </div>

        <div class="stack">
          <div class="row-between">
            <h2 class="headline-sm">Hidden test cases (min 3, include boundaries &amp; scale)</h2>
            <button type="button" class="btn btn-sm" data-action="add-test-row">+ Add test case</button>
          </div>
          <div id="test-rows" class="stack">
            ${tests
              .map(
                (tc, i) => `
              <div class="dynamic-pair" data-test-row>
                <div class="grid-2">
                  <label class="field"><span class="field-label">Test ${i + 1} input</span><textarea class="code-input" rows="2" name="tc_input_${i}" required>${esc(tc.input || "")}</textarea></label>
                  <label class="field"><span class="field-label">Expected output</span><textarea class="code-input" rows="2" name="tc_expected_${i}" required>${esc(tc.expected || "")}</textarea></label>
                </div>
              </div>`,
              )
              .join("")}
          </div>
        </div>

        <label class="field">
          <span class="field-label">Private intended approach (reviewer-only, never shown publicly)</span>
          <textarea name="privateApproach" class="editor-input" rows="3" required placeholder="# Explain the intended algorithm, complexity bounds, and key edge cases.">${esc(draft.privateApproach || "")}</textarea>
        </label>

        <p id="form-problem-err" class="error-inline hidden" role="alert"></p>
        <div class="row" style="justify-content:flex-end;">
          <button type="button" class="btn" data-action="check-dup-now">Check duplicates</button>
          <a href="/contribute" data-nav class="btn">Cancel</a>
          <button type="submit" class="btn btn-primary">Submit for review</button>
        </div>
      </form>
    </main>`;
}

// Screen 23 · Add a Test Case
export function renderAddTestCaseForm(state, preselectId = null) {
  const problems = state.problems || [];
  const chosen = preselectId || problems[0]?.id;
  return `
    ${backHeader("/contribute", "Back to Contribution Center")}
    <main class="page page-sm">
      <div class="stack-sm">
        <h1 class="headline-lg">Add a Test Case</h1>
        <p class="body-md muted">Propose a boundary or edge case to strengthen judging. Approved additions create a new suite version and trigger fair rejudging.</p>
      </div>
      <form id="form-test" class="card card-lg stack">
        <label class="field">
          <span class="field-label">Problem number &amp; title</span>
          <select name="problem" required>
            ${problems.map((p) => `<option value="${p.id}" ${p.id === chosen ? "selected" : ""}>#${p.id} · ${esc(p.title)}</option>`).join("")}
          </select>
        </label>
        <div class="grid-2">
          <label class="field">
            <span class="field-label">Input</span>
            <textarea name="input" class="code-input" rows="4" required placeholder="5\n1 1 1 1 1"></textarea>
          </label>
          <label class="field">
            <span class="field-label">Expected output or validation result</span>
            <textarea name="expected" class="code-input" rows="4" required placeholder="0"></textarea>
          </label>
        </div>
        <label class="field">
          <span class="field-label">Edge-case explanation</span>
          <input type="text" name="edge" required placeholder="Why this case catches a subtle bug or boundary failure." />
        </label>
        <div id="constraint-preview" class="hidden card card-sm"></div>
        <p id="form-test-err" class="error-inline hidden" role="alert"></p>
        <div class="row" style="justify-content:flex-end;">
          <button type="button" class="btn" data-action="check-constraint-now">Check constraints</button>
          <a href="/contribute" data-nav class="btn">Cancel</a>
          <button type="submit" class="btn btn-primary">Submit test case</button>
        </div>
      </form>
    </main>`;
}

// Screen 24 · Report a Problem
export function renderReportProblemForm(state, preselectId = null) {
  const problems = state.problems || [];
  const chosen = preselectId || problems[0]?.id;
  const cats = [
    "Incorrect tests",
    "Ambiguous wording",
    "Faulty constraints",
    "Broken judging",
    "Duplicate",
    "Other",
  ];
  return `
    ${backHeader("/contribute", "Back to Contribution Center")}
    <main class="page page-sm">
      <div class="stack-sm">
        <h1 class="headline-lg">Report a Problem</h1>
        <p class="body-md muted">Help improve problem accuracy and clarity. Reports enter the private moderation queue for investigation and resolution.</p>
      </div>
      <form id="form-report" class="card card-lg stack">
        <div class="grid-2">
          <label class="field">
            <span class="field-label">Problem number &amp; title</span>
            <select name="problem" required>
              ${problems.map((p) => `<option value="${p.id}" ${p.id === chosen ? "selected" : ""}>#${p.id} · ${esc(p.title)}</option>`).join("")}
            </select>
          </label>
          <label class="field">
            <span class="field-label">Issue category</span>
            <select name="category" required>
              ${cats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}
            </select>
          </label>
        </div>
        <label class="field">
          <span class="field-label">Description</span>
          <textarea name="description" rows="3" required placeholder="Describe the issue clearly."></textarea>
        </label>
        <label class="field">
          <span class="field-label">Reproduction steps</span>
          <textarea name="steps" rows="2" required placeholder="Steps or sample input that reproduce the issue."></textarea>
        </label>
        <div class="grid-2">
          <label class="field">
            <span class="field-label">Expected behavior</span>
            <input type="text" name="expected" required placeholder="What should happen" />
          </label>
          <label class="field">
            <span class="field-label">Actual behavior</span>
            <input type="text" name="actual" required placeholder="What currently happens" />
          </label>
        </div>
        <p id="form-report-err" class="error-inline hidden" role="alert"></p>
        <div class="row" style="justify-content:flex-end;">
          <a href="/contribute" data-nav class="btn">Cancel</a>
          <button type="submit" class="btn btn-primary">Submit report</button>
        </div>
      </form>
    </main>`;
}

// Screen 25 · My Contributions
export function renderMyContributions(state) {
  const problems = state.problems || [];
  const tickets = state.tickets || [];
  return `
    ${backHeader("/contribute", "Back to Contribution Center", `<span class="mono-sm muted desktop-only">Private receipts &amp; timelines</span>`)}
    <main class="page page-md">
      <div class="row-between">
        <h1 class="headline-lg">My contributions</h1>
        <span class="mono-sm muted">${tickets.length} receipt${tickets.length === 1 ? "" : "s"}</span>
      </div>
      <div class="card card-flush divider-list">
        ${
          tickets.length
            ? tickets
                .map((t) => {
                  const p = problems.find((x) => x.id === t.data.problem);
                  const isEvidence = ["Exam", "Interview"].includes(t.kind);
                  const canWithdraw =
                    !["Withdrawn", "Revoked", "Merged"].includes(t.status) &&
                    (!["Approved", "Resolved"].includes(t.status) || Boolean(t.event));
                  const label = t.data.title || (p ? pTitle(p) : `#${t.data.problem || ""}`);
                  const lastHist = t.history?.[t.history.length - 1];
                  return `
                    <div class="list-row ${t.status === "Changes requested" ? "list-row-highlight" : ""}" style="align-items:flex-start;">
                      <div class="stack-sm grow">
                        <div class="row" style="gap:8px;">
                          <span class="mono-sm muted">#${isEvidence ? "EV" : "CR"}-${t.id}</span>
                          <span class="badge badge-${ticketTone(t.status)}">${esc(t.status)}</span>
                          <span class="badge badge-neutral">${esc(t.kind)}</span>
                        </div>
                        <h2 class="headline-sm">${esc(label)}</h2>
                        ${lastHist ? `<p class="body-sm muted">${esc(lastHist[1])} · ${fmtDate(lastHist[2])}</p>` : ""}
                        ${
                          t.history?.length > 1
                            ? `<details style="margin-top:4px;">
                                <summary class="link label-sm">View full history (${t.history.length})</summary>
                                <ol class="timeline mt-sm">
                                  ${t.history.map(([s, r, d]) => `<li><span class="label-sm">${esc(s)}</span> — <span class="body-sm muted">${esc(r)} (${fmtDate(d)})</span></li>`).join("")}
                                </ol>
                              </details>`
                            : ""
                        }
                      </div>
                      <div class="row" style="gap:8px;">
                        ${t.status === "Changes requested" && t.kind === "Problem" ? `<button type="button" class="btn btn-sm btn-primary" data-action="resubmit-problem" data-ticket="${t.id}">Edit &amp; resubmit</button>` : ""}
                        ${isEvidence ? `<a href="/evidence/receipt/${t.id}" data-nav class="btn btn-sm">Receipt &amp; privacy</a>` : ""}
                        ${canWithdraw ? `<button type="button" class="btn btn-sm btn-danger-outline" data-action="open-withdraw" data-ticket="${t.id}">Withdraw</button>` : ""}
                      </div>
                    </div>`;
                })
                .join("")
            : `<div style="padding:32px; text-align:center;"><p class="body-md muted">No receipts yet. Submit a problem, test case, report, or verified appearance to track decisions here.</p></div>`
        }
      </div>
    </main>`;
}

// Screen 26 · Verified Appearances
export function renderVerifiedAppearances(state, problemId) {
  const p = (state.problems || []).find((x) => x.id === problemId);
  if (!p) return backHeader("/problems", "Problems");
  const allCounts = (state.counts || []).filter((c) => c.problem === p.id);
  const exams = allCounts.filter((c) => c.kind === "Exam");
  const interviews = allCounts.filter((c) => c.kind === "Interview");
  const myClaims = (state.tickets || []).filter(
    (t) => ["Exam", "Interview"].includes(t.kind) && t.data.problem === p.id,
  );

  return `
    ${backHeader(`/problems/${p.id}`, `Back to #${p.id} Reader`, `<div class="row desktop-only" style="gap:8px;"><a href="/problems/${p.id}/exam" data-nav class="btn btn-sm">Seen in an exam</a><a href="/problems/${p.id}/interview" data-nav class="btn btn-sm btn-primary">Seen in an interview</a></div>`)}
    <main class="page page-md">
      <div class="stack-sm">
        <h1 class="headline-lg">Verified appearances · #${p.id}</h1>
        <p class="body-md muted">
          Grouped by canonical institution or approved employer. Five students confirming one exam paper counts as <strong style="color:var(--on-surface);">1 appearance, 5 confirmations</strong>. Another term adds 1 appearance. Only verified records appear in public counts.
        </p>
      </div>

      <div class="row" style="gap:10px;">
        <a href="/problems/${p.id}/exam" data-nav class="btn">Seen in an exam</a>
        <a href="/problems/${p.id}/interview" data-nav class="btn btn-primary">Seen in an interview</a>
      </div>

      <div class="grid-2">
        <section class="card">
          <h2 class="headline-sm">University &amp; college exams</h2>
          ${
            exams.length
              ? exams
                  .map(
                    (c) => `
                <div class="row-between" style="padding-top:12px; border-top:1px solid var(--outline-variant);">
                  <div class="stack-sm">
                    <span style="font-weight:600;">${esc(c.name)}</span>
                    <span class="body-sm muted">Verified institutional appearance</span>
                  </div>
                  <span class="mono-sm text-primary">${c.events} app · ${c.votes} conf</span>
                </div>`,
                  )
                  .join("")
              : `<p class="body-sm muted" style="padding-top:8px; border-top:1px solid var(--outline-variant);">No verified exam appearances yet.</p>`
          }
        </section>

        <section class="card">
          <h2 class="headline-sm">Approved employers</h2>
          ${
            interviews.length
              ? interviews
                  .map(
                    (c) => `
                <div class="row-between" style="padding-top:12px; border-top:1px solid var(--outline-variant);">
                  <div class="stack-sm">
                    <span style="font-weight:600;">${esc(c.name)}</span>
                    <span class="body-sm muted">Verified interview record</span>
                  </div>
                  <span class="mono-sm text-primary">${c.events} app · ${c.votes} conf</span>
                </div>`,
                  )
                  .join("")
              : `<p class="body-sm muted" style="padding-top:8px; border-top:1px solid var(--outline-variant);">No verified interview appearances yet.</p>`
          }
        </section>
      </div>

      ${
        myClaims.length
          ? `<section class="card card-flush">
              <div class="row-head"><h2 class="headline-sm">Your private evidence submissions</h2><span class="mono-xs muted">Only visible to you &amp; reviewers</span></div>
              <div class="divider-list">
                ${myClaims
                  .map(
                    (t) => `
                  <a href="/evidence/receipt/${t.id}" data-nav class="list-row list-row-link">
                    <div class="stack-sm">
                      <span class="mono-xs muted">#EV-${t.id} · ${esc(t.kind)}</span>
                      <span style="font-weight:600;">${esc(t.data.institution || t.data.company)} · ${esc(t.data.term || t.data.period)}</span>
                    </div>
                    <span class="badge badge-${ticketTone(t.status)}">${esc(t.status)}</span>
                  </a>`,
                  )
                  .join("")}
              </div>
            </section>`
          : ""
      }
    </main>`;
}

// Screen 27 · Seen in an Exam
export function renderSeenInExamForm(state, problemId) {
  const p = (state.problems || []).find((x) => x.id === problemId);
  if (!p) return backHeader("/problems", "Problems");
  return `
    ${backHeader(`/problems/${p.id}/appearances`, "Back to Verified appearances")}
    <main class="page page-sm">
      <h1 class="headline-lg">Seen in an exam · #${p.id}</h1>
      <form id="form-exam" class="card card-lg stack" data-problem="${p.id}">
        <div class="grid-2">
          <label class="field">
            <span class="field-label">Institution</span>
            <input type="text" name="institution" required placeholder="State University" maxlength="120" />
          </label>
          <label class="field">
            <span class="field-label">Course</span>
            <input type="text" name="course" required placeholder="CS 201 · Algorithms" maxlength="120" />
          </label>
        </div>
        <div class="grid-3">
          <label class="field">
            <span class="field-label">Exam type</span>
            <select name="type" required>
              <option>Midterm</option>
              <option>Final</option>
              <option>Quiz</option>
              <option>Other</option>
            </select>
          </label>
          <label class="field">
            <span class="field-label">Term / Date</span>
            <input type="text" name="term" required placeholder="Fall 2026" maxlength="120" />
          </label>
          <label class="field">
            <span class="field-label">Question number</span>
            <input type="text" name="question" required placeholder="Q3" maxlength="120" />
          </label>
        </div>
        <div class="card card-low card-sm">
          <span class="label-md">Permitted image or static PDF (max 3 MB, up to 5 pages)</span>
          <p class="body-sm muted">Redact unrelated personal information (student name, ID) while keeping the question text, instructor&apos;s signature, and official stamp visible for private reviewer verification.</p>
          <input type="file" name="file" accept="image/png,image/jpeg,application/pdf" required />
        </div>
        <label class="check-row">
          <input type="checkbox" name="permission" required />
          <span class="body-sm">I have permission to share this material and have redacted unrelated personal details. Stored privately for up to 30 days.</span>
        </label>
        <p id="form-exam-err" class="error-inline hidden" role="alert"></p>
        <div class="row" style="justify-content:flex-end;">
          <a href="/problems/${p.id}/appearances" data-nav class="btn">Cancel</a>
          <button type="submit" class="btn btn-primary">Submit private evidence →</button>
        </div>
      </form>
    </main>`;
}

// Screen 28 · Seen in an Interview
export function renderSeenInInterviewForm(state, problemId) {
  const p = (state.problems || []).find((x) => x.id === problemId);
  if (!p) return backHeader("/problems", "Problems");
  const companies = state.companies || [];
  const options = companies.flatMap((c) => [
    { value: c.name, label: c.aliases?.length ? `${c.name} (includes ${c.aliases.join(", ")})` : c.name },
    ...(c.aliases || []).map((a) => ({ value: a, label: `${a} → maps to ${c.name}` })),
  ]);

  return `
    ${backHeader(`/problems/${p.id}/appearances`, "Back to Verified appearances")}
    <main class="page page-sm">
      <h1 class="headline-lg">Seen in an interview · #${p.id}</h1>
      <form id="form-interview" class="card card-lg stack" data-problem="${p.id}">
        <div class="grid-2">
          <label class="field">
            <span class="field-label">Approved employer</span>
            <select name="company" required>
              ${options.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join("")}
            </select>
            <span class="field-hint">Only administrator-approved companies are listed.</span>
          </label>
          <label class="field">
            <span class="field-label">Role</span>
            <input type="text" name="role" required placeholder="Software Engineer Intern" maxlength="120" />
          </label>
        </div>
        <div class="grid-2">
          <label class="field">
            <span class="field-label">Interview period</span>
            <input type="text" name="period" required placeholder="2026 Q3" maxlength="120" />
          </label>
          <label class="field">
            <span class="field-label">Round</span>
            <input type="text" name="round" required placeholder="Technical Screen (Round 1)" maxlength="120" />
          </label>
        </div>
        <label class="field">
          <span class="field-label">Permitted question summary (no confidential NDA text)</span>
          <textarea name="description" rows="3" required placeholder="Briefly describe the algorithmic task without copying confidential correspondence."></textarea>
        </label>
        <div class="card card-low card-sm">
          <span class="label-md">Redacted proof of passing Round 1 (PNG, JPEG, or static PDF ≤ 3 MB)</span>
          <p class="body-sm muted">Passing a round alone does not verify the question — reviewers verify Round-1 proof and the question match separately.</p>
          <input type="file" name="file" accept="image/png,image/jpeg,application/pdf" required />
        </div>
        <label class="check-row">
          <input type="checkbox" name="permission" required />
          <span class="body-sm">I have permission to share this redacted proof and have removed unrelated personal information.</span>
        </label>
        <p id="form-interview-err" class="error-inline hidden" role="alert"></p>
        <div class="row" style="justify-content:flex-end;">
          <a href="/problems/${p.id}/appearances" data-nav class="btn">Cancel</a>
          <button type="submit" class="btn btn-primary">Submit private proof →</button>
        </div>
      </form>
    </main>`;
}

// Screen 29 · Private Evidence & Receipt
export function renderEvidenceReceipt(state, ticketId) {
  const t = (state.tickets || []).find((x) => x.id === ticketId);
  if (!t) {
    return `${backHeader("/contribute/mine", "Back to My contributions")}<main class="page"><div class="card"><h1>Receipt not found</h1><p class="muted">Private evidence receipts are visible only to their submitter.</p></div></main>`;
  }
  const canModify = ["Pending", "Changes requested"].includes(t.status);
  const canWithdraw = !["Withdrawn", "Revoked", "Merged"].includes(t.status);
  const fileDeleted = ["Withdrawn", "Revoked", "Rejected"].includes(t.status);
  const expiresAt = t.fileMeta?.uploadedAt ? t.fileMeta.uploadedAt + 30 * 86400000 : null;

  return `
    ${backHeader(`/problems/${t.data.problem}/appearances`, "Back to Appearances", `<span class="mono-sm muted">Receipt #EV-${t.id} · Private</span>`)}
    <main class="page page-md">
      <div class="grid-12">
        <section class="col-7 card card-lg">
          <div class="row-between">
            <h1 class="headline-md">Private evidence metadata</h1>
            <span class="badge badge-${fileDeleted ? "neutral" : "success"}">
              ${fileDeleted ? "File purged" : `${esc(t.fileMeta?.mime || "Verified file")} · ${fmtBytes(t.fileMeta?.size || 0)}`}
            </span>
          </div>
          <div class="evidence-frame">
            <div class="row-between" style="padding-bottom:10px; border-bottom:1px solid var(--outline-variant);">
              <span>${esc(t.data.institution || t.data.company)} · ${esc(t.data.course || t.data.role)}</span>
              <span>${esc(t.data.term || t.data.period)}</span>
            </div>
            <div class="row" style="gap:8px;">
              <span class="muted">Identity:</span><span class="redact-bar">REDACTED</span>
              <span class="muted">File URL:</span><span class="redact-bar">PRIVATE</span>
            </div>
            <p class="body-sm" style="font-family:var(--font-body);">
              ${t.kind === "Exam" ? `Type: ${esc(t.data.type)} · Question: ${esc(t.data.question)}` : `Round: ${esc(t.data.round)} · ${esc(t.data.description)}`}
            </p>
            <div class="row-between muted" style="padding-top:10px; border-top:1px solid var(--outline-variant); font-size:12px;">
              <span>${fileDeleted ? "Stored blob permanently deleted" : "Re-encoded / active-element checked"}</span>
              <span>Never linked publicly</span>
            </div>
          </div>

          ${
            canModify
              ? `<form id="replace-evidence-form" class="row" data-ticket="${t.id}" style="align-items:center;">
                  <input type="file" name="file" accept="image/png,image/jpeg,application/pdf" required style="flex:1; min-width:200px;" />
                  <button type="submit" class="btn btn-sm">Replace file</button>
                </form>`
              : `<p class="body-sm muted">This receipt is closed to file replacement.</p>`
          }
        </section>

        <aside class="col-5 card card-lg">
          <h2 class="headline-sm">Receipt &amp; retention</h2>
          <div class="card card-low card-sm mono-sm">
            <div>Receipt: #EV-${t.id}</div>
            <div>Status: ${esc(t.status)}</div>
            <div>Retention: ${fileDeleted ? "Deleted early" : expiresAt ? `Auto-purges ${fmtDate(expiresAt)}` : "30 days max"}</div>
          </div>
          ${
            t.history?.length
              ? `<ol class="timeline">
                  ${t.history.map(([s, r, d]) => `<li><span class="label-sm">${esc(s)}</span> — <span class="body-sm muted">${esc(r)} (${fmtDate(d)})</span></li>`).join("")}
                </ol>`
              : ""
          }
          ${
            canWithdraw
              ? `<button type="button" class="btn btn-danger-outline btn-block mt-auto" data-action="open-withdraw" data-ticket="${t.id}">Withdraw &amp; delete immediately</button>`
              : ""
          }
        </aside>
      </div>
    </main>`;
}
