import { icon } from "../icons.js";
import {
  esc,
  appHeader,
  backHeader,
  diffBadge,
  pTitle,
  sampleVisualizer,
  verdictTone,
  nextUnsolved,
  timeAgo,
  fmtDate,
  solvedSet,
} from "../ui.js";

// Screen 08 · Workspace (Desktop Split-Pane & Mobile 4-Tab Solver)
export function renderWorkspace(state, prefs, problemId, focusMode = false) {
  const p = (state.problems || []).find((x) => x.id === problemId);
  if (!p) {
    return `${appHeader(state, "problems")}<main class="page"><div class="card"><h1>Problem not found</h1><a href="/problems" data-nav class="btn self-start">Back to Problems</a></div></main>`;
  }
  const activeLang = state.languages?.find((l) => l.name === prefs.lang);
  const langLabel = activeLang
    ? `${activeLang.name} · ${activeLang.version.split(" ").slice(0, 2).join(" ")}`
    : `${prefs.lang || "Python"} (offline)`;
  const appearances = (state.counts || [])
    .filter((c) => c.problem === p.id)
    .reduce((sum, c) => sum + c.events, 0);
  const s0 = p.examples?.[0];
  const s0Line = s0 ? s0.input.trim().split(/\r?\n/)[1] || s0.input.trim() : "";

  return `
    ${appHeader(
      state,
      "problems",
      `<span class="desktop-only problem-meta-strip" id="save-indicator" style="font-size:12px;"><span class="status-dot" id="save-dot"></span><span id="save-text">${state.user ? "Draft ready" : "Sign in to sync"}</span></span>`,
    )}
    <div class="subbar">
      <div class="subbar-left">
        <a href="/problems" data-nav class="row link-muted label-md" style="gap:5px;">
          ${icon("arrow_back", "icon-sm")}
          <span>Problems</span>
        </a>
        <span class="nav-spacer">/</span>
        <span class="mono-sm muted">#${p.id}</span>
        <h1 class="headline-sm">${esc(p.title)}</h1>
        ${diffBadge(p.difficulty)}
        <span class="badge badge-neutral desktop-only">${esc(p.topic)}</span>
      </div>
      <div class="subbar-right desktop-only">
        <button type="button" class="btn btn-sm" data-action="toggle-focus">
          ${icon("fullscreen", "icon-sm")}
          <span>${focusMode ? "Exit focus" : "Focus mode"}</span>
        </button>
        <a href="/account" data-nav class="btn btn-sm">
          ${icon("tune", "icon-sm")}
          <span>Editor settings</span>
        </a>
        <a href="/workspace/${p.id}/history" data-nav class="btn btn-sm">
          ${icon("history", "icon-sm")}
          <span>History</span>
        </a>
      </div>
    </div>

    <nav aria-label="Solver sections" class="mobile-solver-tabs">
      <a href="/problems/${p.id}" data-nav>Problem</a>
      <a href="/workspace/${p.id}" data-nav class="active" aria-current="page">Code</a>
      <a href="/workspace/${p.id}/run" data-nav>Tests</a>
      <a href="/workspace/${p.id}/history" data-nav>History</a>
    </nav>

    <main class="workspace-grid ${focusMode ? "focus-mode" : ""}" id="workspace-grid">
      <section class="workspace-read">
        <div class="row-between" style="border-bottom:1px solid var(--outline-variant); padding-bottom:8px;">
          <div class="workspace-tabs" style="border-bottom:0; padding-bottom:0;">
            <span class="ws-tab active">Statement</span>
            <a href="/problems/${p.id}" data-nav class="ws-tab">Full reader &amp; hints</a>
          </div>
          <a href="/problems/${p.id}/appearances" data-nav class="link label-sm">${appearances} verified appearance${appearances === 1 ? "" : "s"}</a>
        </div>

        <div class="stack-sm">
          <p class="body-md wrap">${esc(p.statement)}</p>
          <p class="body-sm muted">
            Constraints: <span class="mono-sm">${esc(p.constraints)}</span> · 3s limit · 384 MiB RAM
          </p>
        </div>

        ${sampleVisualizer(p, 0, true)}

        <details class="hint-box">
          <summary>Concept hint (no solution code)</summary>
          <p class="body-sm">${esc(p.hint)}</p>
        </details>

        <div class="card card-low card-sm" style="flex-direction:row; align-items:flex-start; gap:10px;">
          <span class="text-primary" style="margin-top:2px;">${icon("shield")}</span>
          <div class="stack-sm" style="gap:3px;">
            <span class="label-md">Original work rule</span>
            <p class="body-sm muted">Solve in your own way using any language within limits. External editors are allowed. AI-generated code is prohibited on submissions.</p>
          </div>
        </div>

        <div class="row-between mt-auto" style="padding-top:14px; border-top:1px solid var(--outline-variant);">
          <a href="/contribute/report?problem=${p.id}" data-nav class="link-muted label-sm">Report a problem</a>
          <div class="row" style="gap:14px;">
            <a href="/problems/${p.id}/exam" data-nav class="link label-sm">Seen in an exam</a>
            <a href="/problems/${p.id}/interview" data-nav class="link label-sm">Seen in an interview</a>
          </div>
        </div>
      </section>

      <section class="workspace-editor-pane">
        <div class="mobile-sample-strip">
          <span class="truncate"><span class="badge-citron" style="padding:1px 6px; border-radius:4px;">${esc(s0Line.slice(0, 18))}</span> → ${esc(s0?.expected ?? "")}</span>
          <a href="/workspace/${p.id}/run" data-nav class="text-tertiary" style="text-decoration:underline; font-size:12px;">Load in Tests</a>
        </div>
        <div class="editor-toolbar">
          <div class="row" style="gap:10px;">
            <a href="/workspace/${p.id}/languages" data-nav class="lang-trigger" id="lang-switch-btn">
              <span>${esc(langLabel)}</span>
              ${icon("chevron_down", "icon-sm")}
            </a>
            <span class="editor-muted-text desktop-only">Draft · #${p.id}</span>
          </div>
          <span class="editor-muted-text desktop-only">Ctrl+↵ Run · Ctrl+Shift+↵ Submit</span>
        </div>

        <div id="cm-host" class="editor-canvas" aria-label="Code editor"></div>

        <div class="editor-footer">
          <div class="row editor-footer-meta" style="gap:12px;">
            <a href="/workspace/${p.id}/run" data-nav class="btn btn-sm btn-editor">
              ${icon("terminal", "icon-sm")}
              <span>Tests &amp; custom input</span>
            </a>
            <span class="editor-muted-text">Run checks public samples only · No credit</span>
          </div>
          <div class="row" style="gap:10px;">
            <button type="button" class="btn btn-editor" data-action="run-sample">Run sample</button>
            <button type="button" class="btn btn-primary" data-action="go-submit">Submit solution</button>
          </div>
        </div>
      </section>
    </main>`;
}

// Screen 09 · Language Switch (Desktop & Mobile)
export function renderLanguageSwitch(state, prefs, problemId, draftMeta = {}, offlineError = false) {
  const configured = state.configuredLanguages || [];
  const activeName = prefs.lang;
  return `
    ${backHeader(`/workspace/${problemId}`, `Back to #${problemId} Workspace`, `<span class="mono-sm muted desktop-only">Separate drafts per student, problem, and language</span>`)}
    <main class="page page-md">
      <div class="row-between">
        <div class="stack-sm">
          <h1 class="headline-lg">Switch runtime</h1>
          <p class="body-md muted">Search compiled, interpreted, and functional runtimes by version. Switching preserves your draft safely.</p>
        </div>
        <div class="row">
          <button type="button" class="btn" data-action="restore-starter" data-problem="${problemId}">Restore starter</button>
          <a href="/workspace/${problemId}" data-nav class="btn">Cancel</a>
        </div>
      </div>

      <div class="search-wrap">
        ${icon("search")}
        <input type="search" id="lang-search" placeholder="Search Python, C++, Rust, Go, Java, Scheme..." aria-label="Search languages" />
      </div>

      ${
        offlineError
          ? `<div class="card card-warning card-sm" style="flex-direction:row; justify-content:space-between; align-items:center;">
              <span class="body-sm">Draft sync paused for ${esc(activeName)} — local buffer preserved safely.</span>
              <button type="button" class="link label-md" style="color:var(--on-warning-container); text-decoration:underline;" data-action="retry-draft-save">Retry save</button>
            </div>`
          : ""
      }

      <div class="card card-flush divider-list" id="lang-list">
        ${configured
          .map((l) => {
            const meta = draftMeta[l.name];
            const isCurrent = l.name === activeName;
            const subtitle = `${l.category}${meta ? ` · Saved draft (${meta.lines} lines${meta.updatedAt ? `, ${timeAgo(meta.updatedAt)}` : ""})` : " · No saved draft yet"}`;
            return l.active
              ? `<button type="button" class="list-row list-row-link ${isCurrent ? "list-row-active" : ""}" style="width:100%; border:0; border-bottom:1px solid var(--outline-variant); background:${isCurrent ? "rgba(229,246,139,0.22)" : "transparent"}; text-align:left; cursor:pointer;" data-action="pick-lang" data-lang="${esc(l.name)}" data-problem="${problemId}" data-search="${esc((l.name + " " + l.category + " " + (l.version || "")).toLowerCase())}">
                  <div class="stack-sm">
                    <div class="mono-md" style="font-weight:600; color:var(--on-surface);">${esc(l.name)} · ${esc(l.version)}</div>
                    <div class="body-sm muted">${esc(subtitle)}</div>
                  </div>
                  ${isCurrent ? `<span class="badge badge-solid-primary">Active</span>` : `<span class="link label-md">Switch</span>`}
                </button>`
              : `<div class="list-row" style="opacity:0.72;" data-search="${esc((l.name + " " + l.category).toLowerCase())}">
                  <div class="stack-sm">
                    <div class="mono-md" style="font-weight:600;">${esc(l.name)}</div>
                    <div class="body-sm text-error">${esc(l.statusReason)}</div>
                  </div>
                  <span class="badge badge-neutral">Unavailable</span>
                </div>`;
          })
          .join("")}
      </div>
    </main>`;
}

// Screen 10 · Run (Sample & Custom Input Split View)
export function renderRun(state, prefs, problemId, codeText, customInput = "", runMode = "sample", sampleIdx = 0) {
  const p = (state.problems || []).find((x) => x.id === problemId);
  if (!p) return backHeader("/problems", "Problems");
  const latestRun = (state.jobs || []).find(
    (j) =>
      j.problem === problemId &&
      j.run &&
      (runMode === "custom" ? Boolean(j.input) : !j.input),
  );
  const sample = p.examples?.[sampleIdx] || p.examples?.[0];
  const displayInput = runMode === "custom" ? customInput : (sample?.input || "");
  const r0 = runMode === "custom" ? latestRun?.results?.[0] : (latestRun?.results?.[sampleIdx] || latestRun?.results?.[0]);
  const isWaiting = latestRun && latestRun.verdict === "Queued";
  const isInfra = latestRun && latestRun.verdict === "Infrastructure failure";

  return `
    ${backHeader(`/workspace/${problemId}`, "Back to Editor", `<span class="badge badge-neutral desktop-only">No credit for Run · Public samples or custom stdin</span>`)}
    <main class="run-grid">
      <section class="run-left">
        <div class="row" style="gap:8px;">
          ${(p.examples || [])
            .map(
              (_, i) =>
                `<button type="button" class="btn btn-sm ${runMode === "sample" && sampleIdx === i ? "btn-cobalt-soft" : ""}" data-action="run-tab" data-mode="sample" data-sample="${i}" data-problem="${p.id}">Sample ${i + 1}</button>`,
            )
            .join("")}
          <button type="button" class="btn btn-sm ${runMode === "custom" ? "btn-cobalt-soft" : ""}" data-action="run-tab" data-mode="custom" data-problem="${p.id}">Custom input</button>
        </div>

        <label class="field">
          <span class="field-label">${runMode === "custom" ? "Custom standard input" : `Sample ${sampleIdx + 1} input`}</span>
          <textarea id="run-stdin" class="code-input" rows="4" ${runMode === "sample" ? "readonly" : ""}>${esc(displayInput)}</textarea>
        </label>

        ${
          isWaiting
            ? `<div class="card card-primary-soft card-sm" style="flex-direction:row; align-items:center; gap:10px;">
                ${icon("hourglass")}
                <span class="label-md">Queued in isolated judge worker… waiting for result.</span>
              </div>`
            : isInfra
              ? `<div class="card card-low card-sm">
                  <span class="label-md">Judge worker unavailable (No penalty)</span>
                  <p class="body-sm muted">Your draft is safe. Retry when the execution worker is online.</p>
                  <button type="button" class="btn btn-sm self-start" data-action="retry-job" data-job="${latestRun.id}">Safe retry</button>
                </div>`
              : latestRun && r0
                ? `<div class="grid-2">
                    <div class="card card-sm ${r0.verdict === "Passed" ? "card-success" : "card-error-soft"}">
                      <span class="label-md">Your output (${esc(r0.verdict)})</span>
                      <pre>${esc(r0.out || "(empty)")}</pre>
                      ${r0.err ? `<pre class="code-dark" style="font-size:12px;">${esc(r0.err)}</pre>` : ""}
                    </div>
                    ${
                      runMode === "sample" && sample
                        ? `<div class="card card-sm card-success">
                            <span class="label-md">Expected output</span>
                            <pre>${esc(sample.expected)}</pre>
                          </div>`
                        : `<div class="card card-sm card-low">
                            <span class="label-md">Custom run</span>
                            <p class="body-sm muted">No expected answer configured for custom input.</p>
                          </div>`
                    }
                  </div>
                  <div class="card card-low card-sm" style="flex-direction:row; justify-content:space-between; align-items:center;">
                    <span class="mono-sm muted">${typeof r0.elapsedMs === "number" ? `Elapsed: ${r0.elapsedMs} ms · ` : ""}${esc(latestRun.lang)}</span>
                    <span class="label-sm ${r0.verdict === "Passed" ? "text-success" : "text-error"}">${esc(r0.verdict)}</span>
                  </div>`
                : `<div class="card card-low card-sm">
                    <p class="body-sm muted">Click <strong>Run test</strong> below to execute your draft against ${runMode === "custom" ? "your custom stdin" : "the public sample cases"} inside an isolated container.</p>
                  </div>`
        }
      </section>

      <section class="run-right">
        <div class="stack">
          <div class="row-between" style="padding-bottom:14px; border-bottom:1px solid var(--editor-surface);">
            <span class="editor-muted-text">${esc(prefs.lang || "Python")} · #${p.id} Draft</span>
            <a href="/workspace/${p.id}" data-nav class="text-tertiary label-md" style="text-decoration:underline;">Edit code</a>
          </div>
          <pre class="code-dark" style="max-height:480px; overflow:auto;">${esc(codeText || "(empty draft)")}</pre>
        </div>
        <div class="row" style="justify-content:flex-end; padding-top:16px; border-top:1px solid var(--editor-surface);">
          <button type="button" class="btn btn-editor" data-action="execute-run" data-problem="${p.id}" data-mode="${runMode}">${isWaiting ? "Queued…" : "Run test"}</button>
          <a href="/workspace/${p.id}/submit" data-nav class="btn btn-primary">Submit solution</a>
        </div>
      </section>
    </main>`;
}

// Screen 11 · Submit (Confirmation, Original-Work Declaration & Live Status)
export function renderSubmit(state, prefs, problemId) {
  const p = (state.problems || []).find((x) => x.id === problemId);
  if (!p) return backHeader("/problems", "Problems");
  const activeLang = state.languages?.find((l) => l.name === prefs.lang);
  const latestSub = (state.jobs || []).find((j) => j.problem === problemId && !j.run);
  const inFlight = latestSub && (latestSub.verdict === "Queued" || latestSub.integrity === "Pending");

  return `
    ${backHeader(`/workspace/${problemId}`, `Back to #${p.id} Workspace`, `<span class="mono-sm muted desktop-only">Submission confirmation &amp; checks</span>`)}
    <main class="page page-sm">
      <div class="card card-lg">
        <div class="row-between" style="padding-bottom:16px; border-bottom:1px solid var(--outline-variant);">
          <div>
            <span class="mono-sm muted">#${p.id} · ${esc(activeLang ? `${activeLang.name} ${activeLang.version}` : prefs.lang || "Judge offline")}</span>
            <h1 class="headline-lg mt-xs">Submit ${esc(p.title)}</h1>
          </div>
          <a href="/workspace/${p.id}" data-nav class="btn btn-sm">Edit code</a>
        </div>

        <div class="grid-2">
          <div class="card card-low card-sm">
            <span class="label-md">Full test suite (v${p.version})</span>
            <p class="body-sm muted">Evaluates public samples plus ${p.testCount || 0} hidden boundary and performance cases under 3s / 384 MiB limits.</p>
          </div>
          <div class="card card-low card-sm">
            <span class="label-md">Disclosed authorship checks</span>
            <p class="body-sm muted">Checks matching code across accounts and explicit AI disclosures. Never grades authorship from writing style alone.</p>
          </div>
        </div>

        ${
          !activeLang
            ? `<div class="card card-warning card-sm">
                <span class="label-md">Judge worker offline</span>
                <p class="body-sm">No active runtime is verified for ${esc(prefs.lang || "this language")}. Your draft is saved safely.</p>
              </div>`
            : ""
        }

        <form id="submit-solution-form" class="stack" data-problem="${p.id}">
          <label class="field">
            <span class="field-label">Submission destination</span>
            <select name="contest"><option value="">Ordinary practice (no contest points)</option>${(state.contests || []).filter(c=>c.alias && c.phase==="Open" && c.problems.some(cp=>cp.id===p.id && cp.available)).map(c=>`<option value="${c.id}">${esc(c.title)} · contest</option>`).join("")}</select>
          </label>
          <label class="field">
            <span class="field-label">Explain your reasoning <span class="muted">(required · min 10 chars)</span></span>
            <textarea name="reasoning" required minlength="10" maxlength="3000" placeholder="Briefly describe the key invariant, data structure, or edge-case decision behind your solution."></textarea>
          </label>
          <label class="check-row">
            <input type="checkbox" name="externalEditor" />
            <span class="body-sm muted">I wrote part or all of this solution in an external editor (completely allowed).</span>
          </label>
          <label class="card card-sm check-row" style="background:var(--surface);">
            <input type="checkbox" name="own" required />
            <span class="body-md">I confirm this is my own original work. External editors are allowed; AI-generated code is prohibited on submissions.</span>
          </label>
          <p id="submit-err" class="error-inline hidden" role="alert"></p>
          <div class="row" style="justify-content:flex-end;">
            <a href="/workspace/${p.id}" data-nav class="btn">Cancel</a>
            <button type="submit" class="btn btn-primary" ${!activeLang ? "disabled" : ""}>Confirm &amp; submit</button>
          </div>
        </form>

        ${
          latestSub
            ? `<div class="card ${inFlight ? "card-primary-soft" : latestSub.accepted ? "card-success" : "card-low"} card-sm">
                <div class="row-between">
                  <div class="row" style="gap:10px;">
                    ${icon(inFlight ? "hourglass" : latestSub.accepted ? "check_circle" : "fact_check")}
                    <div>
                      <div class="label-md">Latest attempt #${latestSub.id}: ${esc(latestSub.verdict)} · Integrity: ${esc(latestSub.integrity)}</div>
                      <div class="body-sm muted">Credit is awarded only after tests pass and authorship clears. ${latestSub.contest ? "This attempt was entered in a practice contest." : ""}</div>
                    </div>
                  </div>
                  <div class="row" style="gap:8px;">
                    <a href="${latestSub.integrity === "Review" || latestSub.integrity === "AI confirmed" || latestSub.integrity === "Copy confirmed" || latestSub.integrity === "Pending" ? `/review/submission/${latestSub.id}` : `/workspace/${p.id}/submission/${latestSub.id}`}" data-nav class="btn btn-sm">Open result →</a>
                  </div>
                </div>
              </div>`
            : ""
        }
      </div>
    </main>`;
}

// Screens 12 (Failures) & 13 (Accepted) · Submission Verdict View
export function renderSubmissionResult(state, prefs, problemId, jobId) {
  const j = (state.jobs || []).find((x) => x.id === jobId);
  const p = (state.problems || []).find((x) => x.id === (j?.problem || problemId));
  if (!j || !p) {
    return `${backHeader(`/workspace/${problemId}`, "Back to Workspace")}<main class="page"><div class="card"><h1>Submission not found</h1><p class="muted">It may belong to another account or is still loading.</p></div></main>`;
  }

  // Screen 13 · Accepted
  if (j.accepted) {
    const q = j.quality;
    const next = nextUnsolved(state, prefs, p.id);
    return `
      ${appHeader(state, "problems")}
      <main class="page page-md">
        <div class="row-between">
          <a href="/workspace/${p.id}" data-nav class="row link-muted label-md" style="gap:6px;">
            ${icon("arrow_back", "icon-sm")}
            <span>Back to ${esc(pTitle(p))}</span>
          </a>
          <span class="mono-sm muted">${esc(j.lang)}${j.runtime ? ` · ${esc(j.runtime)}` : ""} · Attempt #${j.id}</span>
        </div>

        <section class="card card-lg card-success">
          <div class="row-between">
            <div class="row" style="gap:12px;">
              ${icon("check_circle", "icon-xl")}
              <h1 class="display-lg">Accepted</h1>
            </div>
            <span class="sample-preview-chip"><span class="range">v${j.version}</span><span>Verified</span></span>
          </div>
          <div class="row" style="gap:24px;">
            <span class="row label-lg" style="gap:8px;">${icon("fact_check")}<span>Tests passed</span></span>
            <span class="row label-lg" style="gap:8px;">${icon("shield")}<span>Authorship cleared</span></span>
          </div>
        </section>

        <section class="card card-lg">
          <div class="grid-12" style="align-items:center;">
            <div class="col-7 stack-sm">
              <span class="label-md muted">Independent rubric</span>
              <h2 class="headline-lg tabular-nums">
                ${q?.score ? `Approach quality ${q.score}/100` : "Approach quality pending"}
              </h2>
              <p class="body-lg text-success" style="font-weight:600;">You earned full credit.</p>
              <p class="body-sm muted">
                Correctness, authorship, and approach quality are independent. Any original approach within resource limits earns full credit — even at 40/100 or below.
              </p>
            </div>
            <div class="col-5 stack-sm border-l-divider">
              <span class="label-md muted">Guiding idea</span>
              <p class="headline-sm">${esc(q?.tip || "Compare how your solution behaves as the input size doubles.")}</p>
              <div class="row mt-sm" style="gap:10px;">
                <a href="/workspace/${p.id}/submission/${j.id}/feedback" data-nav class="btn btn-secondary-tint">View breakdown</a>
                ${
                  next
                    ? `<a href="/workspace/${next.id}" data-nav class="btn btn-primary"><span>Next unsolved (#${next.id})</span>${icon("arrow_forward", "icon-sm")}</a>`
                    : `<a href="/problems" data-nav class="btn btn-primary">All problems →</a>`
                }
              </div>
            </div>
          </div>
        </section>
      </main>`;
  }

  // Pending / Integrity Review redirects visually to clear cards or link to Screen 16
  const isInfra = j.verdict === "Infrastructure failure";
  const isQueued = j.verdict === "Queued";
  const isIntegrityIssue = j.integrity !== "Clear" && j.integrity !== "Run only";
  const cardTone = isInfra ? "card-low" : isQueued ? "card-primary-soft" : j.verdict === "Time limit" || j.verdict === "Memory limit" ? "card-warning-soft" : "card-error-soft";

  return `
    ${backHeader(`/workspace/${p.id}`, `Back to #${p.id} Workspace`, `<a href="/workspace/${p.id}" data-nav class="btn btn-sm btn-primary">Edit code</a>`)}
    <main class="page page-md">
      <div class="stack-sm">
        <h1 class="headline-lg">Submission diagnostics · Attempt #${j.id}</h1>
        <p class="body-md muted">Judge diagnostics only — hidden test inputs and reference answers are never revealed.</p>
      </div>

      <section class="card card-lg ${cardTone}">
        <div class="row-between">
          <div class="stack-sm">
            <span class="label-md">${esc(j.verdict)}${j.lang ? ` · ${esc(j.lang)}` : ""}</span>
            <h2 class="headline-md">${esc(pTitle(p))}</h2>
          </div>
          <span class="badge badge-${verdictTone(j)}">Integrity: ${esc(j.integrity)}</span>
        </div>
        ${
          isInfra
            ? `<p class="body-md">The execution worker encountered an infrastructure issue before finishing grading. Your draft is safe and this attempt is not penalized.</p>
               <button type="button" class="btn self-start" data-action="retry-job" data-job="${j.id}">Safe retry</button>`
            : isQueued
              ? `<p class="body-md">This submission is queued for isolated execution. This page updates automatically.</p>`
              : j.verdict === "Passed" && isIntegrityIssue
                ? `<p class="body-md">All tests passed! Credit is held until the private authorship check completes or clears.</p>
                   <a href="/review/submission/${j.id}" data-nav class="btn btn-primary self-start">Open private authorship status →</a>`
                : `<p class="body-md">${
                    j.verdict === "Wrong answer"
                      ? "Your output did not match the expected result on at least one test case. Check boundary inputs, edge cases, and output format."
                      : j.verdict === "Compilation error"
                        ? "The program did not compile cleanly. Review the diagnostic output below."
                        : j.verdict === "Runtime error"
                          ? "The program terminated abnormally during execution."
                          : j.verdict === "Time limit"
                            ? "The solution exceeded the 3-second per-case limit."
                            : j.verdict === "Memory limit"
                              ? "The solution exceeded the 384 MiB memory limit."
                              : j.verdict === "Output limit"
                                ? "Output exceeded the 64 KiB cap."
                                : "Submission did not pass."
                  }</p>`
        }
        ${(j.results || [])
          .map(
            (r, i) => `
          <div class="card card-sm" style="background:var(--surface-lowest);">
            <div class="row-between">
              <span class="label-md">Sample ${i + 1} · ${esc(r.verdict)}</span>
              ${typeof r.elapsedMs === "number" ? `<span class="mono-xs muted">${r.elapsedMs} ms</span>` : ""}
            </div>
            ${r.out ? `<pre>${esc(r.out)}</pre>` : ""}
            ${r.err ? `<pre class="code-dark">${esc(r.err)}</pre>` : ""}
          </div>`,
          )
          .join("")}
      </section>

      ${
        isIntegrityIssue && j.verdict !== "Passed"
          ? `<section class="card card-warning card-sm">
              <span class="label-md">Separate authorship status: ${esc(j.integrity)}</span>
              <p class="body-sm">Correctness and authorship are tracked independently. <a href="/review/submission/${j.id}" data-nav style="text-decoration:underline; font-weight:600;">View private review status →</a></p>
            </section>`
          : ""
      }

      <section class="card card-flush">
        <div class="row-head"><span class="label-md">Submitted code (read-only)</span><span class="mono-xs muted">${esc(j.lang)} · Suite v${j.version}</span></div>
        <pre class="code-dark" style="border:0; border-radius:0;">${esc(j.code)}</pre>
      </section>
    </main>`;
}

// Screen 14 · Approach Feedback (4-Dimension Independent Rubric)
export function renderApproachFeedback(state, prefs, problemId, jobId) {
  const j = (state.jobs || []).find((x) => x.id === jobId);
  const p = (state.problems || []).find((x) => x.id === (j?.problem || problemId));
  if (!j || !p) return backHeader(`/problems/${problemId}`, "Back to Problem");
  const q = j.quality;
  const next = nextUnsolved(state, prefs, p.id);
  const dims = [
    ["Efficiency", "Growth relative to approach target and repeated scans."],
    ["Memory", "Extra storage relative to input size and runtime baseline."],
    ["Clarity", "Naming, visible invariants, and explanation readability."],
    ["Edge cases", "Handling of minimum, maximum, ties, and extreme values."],
  ];

  return `
    ${backHeader(`/workspace/${p.id}/submission/${j.id}`, `Back to Result (#${p.id})`, `<span class="mono-sm muted desktop-only">Independent rubric · ${esc(j.lang)}</span>`)}
    <main class="page page-md">
      <div class="page-head">
        <div>
          <h1 class="headline-lg">Approach feedback · ${q?.score ? `${q.score}/100` : "Unclassified"}</h1>
          <p class="body-md muted mt-xs">
            Rubric scores are per approach family and account for language runtime differences and measurement noise. Full credit was already awarded.
          </p>
        </div>
        ${next ? `<a href="/workspace/${next.id}" data-nav class="btn btn-primary">Next unsolved (#${next.id})</a>` : `<a href="/problems" data-nav class="btn btn-primary">Problems →</a>`}
      </div>

      ${
        q?.score
          ? `<div class="card card-low card-sm">
              <span class="label-md">Matched approach: ${esc(q.approach)}</span>
              <p class="body-sm muted">${esc(q.reason)}</p>
            </div>
            <div class="grid-4">
              ${dims
                .map(([name, desc], i) => {
                  const pts = q.parts[i] ?? 0;
                  return `
                    <div class="card card-sm">
                      <span class="label-md muted">${name}</span>
                      <span class="headline-md tabular-nums">${pts} / 25</span>
                      <div class="dim-bar"><div class="dim-bar-fill" style="width:${pts * 4}%;"></div></div>
                      <p class="body-sm muted">${desc}</p>
                    </div>`;
                })
                .join("")}
            </div>
            <div class="card card-success">
              <span class="label-md">Improvement idea (no solution code)</span>
              <p class="body-lg">${esc(q.tip)}</p>
            </div>`
          : `<section class="card card-primary-soft card-lg">
              <div class="row-between" style="align-items:flex-start;">
                <div class="stack-sm">
                  <div class="row" style="gap:10px;">
                    <span class="badge badge-solid-primary">Unclassified / Pending review</span>
                    <h2 class="headline-sm">Benchmark awaiting reviewer evaluation</h2>
                  </div>
                  <p class="body-md muted">
                    Your accepted solution is passing and credited. No numeric quality score is fabricated while reviewers classify your approach or calibrate a benchmark.
                  </p>
                  <p class="body-sm" style="margin-top:6px;"><strong>Guiding question:</strong> ${esc(q?.tip || p.hint)}</p>
                </div>
                <span class="mono-md muted" style="white-space:nowrap;">Score: — / 100</span>
              </div>
            </section>`
      }
    </main>`;
}

// Screen 15 · History (Global or Problem-Scoped Split View)
export function renderHistory(state, problemId = null, selectedId = null, searchQuery = "") {
  const problems = state.problems || [];
  let list = (state.jobs || []).filter((j) => (!problemId || j.problem === problemId));
  const q = searchQuery.trim().toLowerCase();
  if (q) {
    list = list.filter((j) => {
      const p = problems.find((x) => x.id === j.problem);
      return [`#${j.problem}`, p?.title, j.lang, j.verdict, j.integrity, fmtDate(j.date)]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }
  const active = list.find((j) => j.id === selectedId) || list[0] || null;
  const activeProblem = active ? problems.find((x) => x.id === active.problem) : null;
  const solvedCount = solvedSet(state).size;

  return `
    ${backHeader(
      problemId ? `/workspace/${problemId}` : "/progress",
      problemId ? `Back to #${problemId} Workspace` : "Back to Progress",
      `<span class="mono-sm muted">${list.length} total · ${solvedCount} unique solved</span>`,
    )}
    <main class="page">
      <div class="grid-12">
        <section class="col-5 stack">
          <h1 class="headline-lg">Attempt history</h1>
          <input type="search" id="history-search" value="${esc(searchQuery)}" placeholder="Search #ID, title, language or verdict" aria-label="Search attempt history" />
          <div class="card card-flush divider-list">
            ${
              list.length
                ? list
                    .map((j) => {
                      const p = problems.find((x) => x.id === j.problem);
                      const isSel = active && active.id === j.id;
                      const href = problemId
                        ? `/workspace/${problemId}/history?attempt=${j.id}`
                        : `/history?attempt=${j.id}`;
                      return `
                        <a href="${href}" data-nav class="list-row list-row-link ${isSel ? "list-row-active" : ""}">
                          <div class="stack-sm">
                            <span class="mono-xs muted">#${j.problem} · ${fmtDate(j.date)} · ${j.run ? "Run" : "Submit"} #${j.id}</span>
                            <span style="font-weight:600;">${esc(p?.title || "Problem")}</span>
                            <span class="mono-xs muted">${esc(j.lang)} · ${esc(j.verdict)}</span>
                          </div>
                          <span class="badge badge-${verdictTone(j)}">${esc(j.accepted ? "Accepted" : j.integrity === "Review" ? "Review" : j.verdict)}</span>
                        </a>`;
                    })
                    .join("")
                : `<div style="padding:24px;"><p class="body-sm muted">No attempts match your filter.</p></div>`
            }
          </div>
        </section>

        <section class="col-7 card card-lg">
          ${
            active
              ? `<div class="row-between" style="padding-bottom:14px; border-bottom:1px solid var(--outline-variant);">
                  <div>
                    <span class="mono-sm muted">${active.run ? "Run" : "Attempt"} #${active.id} · ${esc(active.lang)}${active.runtime ? ` (${esc(active.runtime)})` : ""}</span>
                    <h2 class="headline-md mt-xs">${esc(pTitle(activeProblem))}</h2>
                  </div>
                  <span class="badge badge-${verdictTone(active)}">${esc(active.accepted ? "Accepted" : active.verdict)} · ${esc(active.integrity)}</span>
                </div>
                <div class="grid-3">
                  <div class="card card-low card-sm mono-sm">Suite: v${active.version}</div>
                  <div class="card card-low card-sm mono-sm">Integrity: ${esc(active.integrity)}</div>
                  <div class="card card-low card-sm mono-sm">Quality: ${active.quality?.score ? `${active.quality.score}/100` : "— / 100"}</div>
                </div>
                ${
                  !active.run
                    ? `<div class="row" style="gap:10px;">
                        <a href="/workspace/${active.problem}/submission/${active.id}" data-nav class="btn btn-sm">Open diagnostics</a>
                        ${active.accepted ? `<a href="/workspace/${active.problem}/submission/${active.id}/feedback" data-nav class="btn btn-sm btn-cobalt-soft">Approach feedback</a>` : ""}
                        ${["Review", "AI confirmed", "Copy confirmed", "Pending"].includes(active.integrity) ? `<a href="/review/submission/${active.id}" data-nav class="btn btn-sm btn-primary">Authorship / Appeal →</a>` : ""}
                      </div>`
                    : ""
                }
                <pre class="code-dark" style="max-height:420px; overflow:auto;">${esc(active.code)}</pre>
                ${
                  active.history?.length
                    ? `<div class="stack-sm">
                        <span class="label-md muted">Review timeline</span>
                        <ol class="timeline">
                          ${active.history.map(([s, r, d]) => `<li><div class="label-md">${esc(s)}</div><div class="body-sm muted">${esc(r)}</div><div class="mono-xs muted">${fmtDate(d)}</div></li>`).join("")}
                        </ol>
                      </div>`
                    : ""
                }`
              : `<p class="muted">Select an attempt to inspect code, verdict, integrity status, and feedback.</p>`
          }
        </section>
      </div>
    </main>`;
}

// Screen 16 · Private Review (Student View of Authorship Status)
export function renderPrivateReview(state, jobId) {
  const j = (state.jobs || []).find((x) => x.id === jobId);
  const p = j ? (state.problems || []).find((x) => x.id === j.problem) : null;
  if (!j || !p) {
    return `${backHeader("/history", "Back to Attempt history")}<main class="page"><div class="card"><h1>Submission not found</h1></div></main>`;
  }
  const canAppeal = ["Review", "AI confirmed", "Copy confirmed"].includes(j.integrity);
  const clarifyNote = [...(j.history || [])].reverse().find(([s]) => s === "Clarify");
  const decisionNote = [...(j.history || [])].reverse().find(([s]) => ["Clear", "AI confirmed", "Copy confirmed"].includes(s));

  return `
    ${backHeader("/history", "Back to Attempt history", `<span class="label-sm muted desktop-only">Private to you · Never shown publicly</span>`)}
    <main class="page page-md">
      <div class="stack-sm">
        <h1 class="headline-lg">Private authorship review · Attempt #${j.id}</h1>
        <p class="body-md muted">
          External editors are allowed. Authorship is never inferred from style, pasting, missing revision history, or a detector score alone.
        </p>
      </div>

      <div class="grid-2">
        <section class="card ${j.integrity === "Review" ? "card-warning-soft" : "card-low"}">
          <span class="label-md">Correctness · ${esc(j.verdict)}</span>
          <p class="body-sm">${j.verdict === "Passed" ? `All tests passed on ${esc(pTitle(p))} (${esc(j.lang)}). Credit is held until authorship resolves.` : `Test status is separate from authorship review.`}</p>
        </section>

        ${
          j.integrity === "Pending"
            ? `<section class="card card-low">
                <span class="label-md">Integrity check pending / unavailable</span>
                <p class="body-sm muted">The verification check has not completed yet or was temporarily paused. Retry safely with zero penalty or duplicate credit.</p>
                <button type="button" class="btn btn-sm self-start" data-action="retry-job" data-job="${j.id}">Safe retry</button>
              </section>`
            : j.integrity === "Clear"
              ? `<section class="card card-success">
                  <span class="label-md">Clearance granted · Credit restored</span>
                  <p class="body-sm">${esc(decisionNote?.[1] || "Authorship cleared.")} ${j.accepted ? "Full credit counts once toward your unique solve total." : ""}</p>
                  ${j.accepted ? `<a href="/workspace/${p.id}/submission/${j.id}" data-nav class="btn btn-sm btn-success self-start">View Accepted</a>` : ""}
                </section>`
              : j.integrity === "AI confirmed" || j.integrity === "Copy confirmed"
                ? `<section class="card card-error-soft">
                    <span class="label-md text-error">${esc(j.integrity)} · No credit</span>
                    <p class="body-sm">${esc(decisionNote?.[1] || "Adverse decision recorded after review.")} You may submit an explanation or appeal below.</p>
                    <a href="/appeal/${j.id}" data-nav class="btn btn-sm btn-primary self-start">Submit explanation / Appeal →</a>
                  </section>`
                : `<section class="card card-primary-soft">
                    <span class="label-md text-primary">${clarifyNote ? "Reasoning requested" : "Under private review"}</span>
                    <p class="body-sm">${esc(clarifyNote?.[1] || "A reviewer is privately examining the submission concern. Share an explanation or trace an example to help clear it.")}</p>
                    <a href="/appeal/${j.id}" data-nav class="btn btn-sm btn-primary self-start">Submit explanation / Appeal →</a>
                  </section>`
        }
      </div>

      ${
        j.history?.length
          ? `<section class="card">
              <h2 class="headline-sm">Review &amp; appeal history</h2>
              <ol class="timeline">
                ${j.history.map(([s, r, d]) => `<li><div class="label-md">${esc(s)}</div><div class="body-sm muted">${esc(r)}</div><div class="mono-xs muted">${fmtDate(d)}</div></li>`).join("")}
              </ol>
            </section>`
          : ""
      }

      ${canAppeal ? `<div class="row"><a href="/appeal/${j.id}" data-nav class="btn btn-primary">Explain design choice or appeal →</a></div>` : ""}
    </main>`;
}

// Screen 17 · Appeal (Desktop & Mobile)
export function renderAppeal(state, jobId) {
  const j = (state.jobs || []).find((x) => x.id === jobId);
  if (!j) {
    return `${backHeader("/history", "Back to Attempt history")}<main class="page"><div class="card"><h1>Submission not found</h1></div></main>`;
  }
  const canAppeal = ["Review", "AI confirmed", "Copy confirmed"].includes(j.integrity);
  const solvedCount = solvedSet(state).size;

  return `
    ${backHeader(`/review/submission/${j.id}`, "Back to Private review", `<span class="mono-sm muted">Attempt #${j.id} · #${j.problem}</span>`)}
    <main class="page page-md">
      <div class="grid-12">
        <section class="col-7 card card-lg">
          <div class="stack-sm">
            <h1 class="headline-lg">Appeal &amp; explanation</h1>
            <p class="body-md muted">Explain a design choice, trace an example, or describe external editing. Appeals reopen private review.</p>
          </div>
          <div class="row" style="gap:8px;">
            <button type="button" class="btn btn-sm btn-cobalt-soft" data-action="appeal-chip" data-text="I designed this approach around the core invariant: ">Explain design choice</button>
            <button type="button" class="btn btn-sm" data-action="appeal-chip" data-text="Tracing Sample 1 step by step: ">Trace an example</button>
            <button type="button" class="btn btn-sm" data-action="appeal-chip" data-text="I wrote and tested this solution locally in an external editor before submitting: ">External editor</button>
          </div>
          ${
            canAppeal
              ? `<form id="appeal-form" class="stack" data-job="${j.id}">
                  <label class="field">
                    <span class="field-label">Your explanation</span>
                    <textarea id="appeal-reason" name="reason" rows="6" minlength="5" maxlength="2000" required placeholder="Walk through how you arrived at your solution or trace a sample input."></textarea>
                  </label>
                  <p id="appeal-err" class="error-inline hidden" role="alert"></p>
                  <div class="row" style="justify-content:flex-end;">
                    <a href="/review/submission/${j.id}" data-nav class="btn">Cancel</a>
                    <button type="submit" class="btn btn-primary">Submit appeal</button>
                  </div>
                </form>`
              : `<div class="card card-success card-sm">
                  <span class="label-md">Already cleared</span>
                  <p class="body-sm">No appeal is needed for this attempt.</p>
                </div>`
          }
        </section>

        <aside class="col-5 card card-lg">
          <h2 class="headline-sm">Receipt &amp; timeline</h2>
          <div class="mono-sm muted">Tracking ID: #AP-${j.id}</div>
          ${
            j.history?.length
              ? `<ol class="timeline">
                  ${j.history.map(([s, r, d]) => `<li><div class="label-md">${esc(s)}</div><div class="body-sm muted">${esc(r)}</div><div class="mono-xs muted">${fmtDate(d)}</div></li>`).join("")}
                </ol>`
              : `<p class="body-sm muted">No timeline events yet. Submitting an explanation creates a recorded review entry.</p>`
          }
          ${
            j.accepted
              ? `<a href="/workspace/${j.problem}/submission/${j.id}" data-nav class="btn btn-success btn-block mt-auto">View restored Accepted status (${solvedCount} unique)</a>`
              : `<p class="body-sm muted mt-auto">Unique solves currently: <span class="mono">${solvedCount}</span></p>`
          }
        </aside>
      </div>
    </main>`;
}
