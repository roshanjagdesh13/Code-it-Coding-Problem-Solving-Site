import { icon } from "../icons.js";
import {
  esc,
  appHeader,
  mobileNav,
  backHeader,
  diffBadge,
  pTitle,
  solvedSet,
  filteredProblems,
  nextUnsolved,
  sampleVisualizer,
  verdictTone,
  timeAgo,
  fmtDate,
  initials,
} from "../ui.js";

// Screen 05 · Practice Home (Desktop & Mobile)
export function renderPracticeHome(state, prefs) {
  const problems = state.problems || [];
  const done = solvedSet(state);
  const attempts = (state.jobs || []).filter((j) => !j.run);
  const resume = problems.find((p) => p.id === prefs.problem) || problems[0];
  const next = nextUnsolved(state, prefs, resume?.id);
  const matchList = filteredProblems(state, prefs);
  const unsolvedMatches = matchList.filter((p) => !done.has(p.id)).length;
  const recent = attempts.slice(0, 5);
  const hasFilters = Boolean(prefs.query || prefs.topic || prefs.difficulty || prefs.status);
  const firstSession = attempts.length === 0 && !prefs.problem;

  return `
    ${appHeader(state, "practice")}
    <main class="page">
      <div class="page-head">
        <div>
          <h1 class="headline-lg">Practice home</h1>
          <p class="body-md muted mt-xs">
            ${done.size} of ${problems.length} published problems solved · Pick up where you left off in one click.
          </p>
        </div>
        <a href="/problems" data-nav class="btn btn-sm">Browse all ${problems.length} problems</a>
      </div>

      ${
        resume
          ? `<section class="card card-lg">
              <div class="grid-12" style="align-items:center;">
                <div class="col-8 stack-sm">
                  <div class="row" style="gap:10px;">
                    <span class="mono-sm text-primary" style="font-weight:600;">${firstSession ? "RECOMMENDED START" : "RESUME PRACTICE"}</span>
                    <span class="mono-sm muted">${esc(prefs.lang || "Python")}</span>
                  </div>
                  <div class="row" style="gap:12px;">
                    <h2 class="headline-lg">${esc(pTitle(resume))}</h2>
                    ${diffBadge(resume.difficulty)}
                  </div>
                  <div class="row" style="gap:12px; margin-top:4px;">
                    <span class="sample-preview-chip"><span class="range">${esc(resume.topic)}</span><span>v${resume.version}</span></span>
                    ${
                      hasFilters
                        ? `<span class="body-sm muted">Active filters: <strong style="color:var(--on-surface);">${esc([prefs.topic, prefs.difficulty, prefs.status, prefs.query].filter(Boolean).join(" · "))}</strong></span>`
                        : `<span class="body-sm muted">All published topics</span>`
                    }
                  </div>
                </div>
                <div class="col-4 stack-sm">
                  <a href="/workspace/${resume.id}" data-nav class="btn btn-lg btn-primary btn-block">
                    ${icon("play")}
                    <span>${firstSession ? `Start #${resume.id}` : `Resume #${resume.id}`}</span>
                  </a>
                  ${
                    next
                      ? `<a href="/problems/${next.id}" data-nav class="btn btn-secondary-tint btn-block" style="white-space:normal; text-align:center; padding:8px 14px;">
                          Next unsolved: #${next.id} · ${esc(next.title)}
                        </a>`
                      : `<a href="/problems" data-nav class="btn btn-secondary-tint btn-block">Explore all problems</a>`
                  }
                </div>
              </div>
            </section>`
          : ""
      }

      ${
        firstSession
          ? `<section class="card card-primary-soft" style="flex-direction:row; align-items:center; justify-content:space-between; flex-wrap:wrap;">
              <div class="stack-sm">
                <span class="label-md text-primary">First-session guide</span>
                <p class="body-md">Every original solution that passes the tests within resource limits earns full credit. Start with #${problems[0]?.id || 101} or filter by topic.</p>
              </div>
              <a href="/problems" data-nav class="btn btn-primary">Filter Problems →</a>
            </section>`
          : ""
      }

      <section class="grid-12">
        <div class="col-8 card card-flush">
          <div class="row-head">
            <h3 class="headline-sm">Recent attempts</h3>
            <a href="/history" data-nav class="link label-md">All history →</a>
          </div>
          <div class="divider-list">
            ${
              recent.length
                ? recent
                    .map((j) => {
                      const p = problems.find((x) => x.id === j.problem);
                      const target = j.accepted
                        ? `/workspace/${j.problem}/submission/${j.id}`
                        : ["Review", "AI confirmed", "Copy confirmed", "Pending"].includes(j.integrity)
                          ? `/review/submission/${j.id}`
                          : `/workspace/${j.problem}/submission/${j.id}`;
                      const badgeTxt = j.accepted
                        ? `Accepted${j.quality?.score ? ` · ${j.quality.score}/100` : ""}`
                        : j.integrity === "Review"
                          ? "Review pending"
                          : j.verdict;
                      return `
                        <a href="${target}" data-nav class="list-row list-row-link">
                          <div class="row" style="gap:12px;">
                            <span class="mono-sm muted">#${j.problem}</span>
                            <span style="font-weight:600;">${esc(p?.title || "Problem")}</span>
                            <span class="mono-sm muted">${esc(j.lang)}</span>
                          </div>
                          <span class="badge badge-${verdictTone(j)}">${esc(badgeTxt)}</span>
                        </a>`;
                    })
                    .join("")
                : `<div class="card-sm" style="padding:24px;"><p class="body-sm muted">No submissions yet. Run samples in the workspace or submit your first solution to track attempts here.</p></div>`
            }
          </div>
        </div>

        <div class="col-4 card">
          <h3 class="headline-sm">Current practice filters</h3>
          <div class="row" style="gap:8px;">
            ${
              hasFilters
                ? [
                    prefs.query && `<span class="badge badge-neutral">Search: ${esc(prefs.query)}</span>`,
                    prefs.topic && `<span class="badge badge-neutral">Topic: ${esc(prefs.topic)}</span>`,
                    prefs.difficulty && diffBadge(prefs.difficulty),
                    prefs.status && `<span class="badge badge-primary">${esc(prefs.status)}</span>`,
                  ]
                    .filter(Boolean)
                    .join("")
                : `<span class="badge badge-neutral">Showing all topics &amp; difficulties</span>`
            }
          </div>
          <p class="body-sm muted">${matchList.length} matching problems · ${unsolvedMatches} unsolved</p>
          <a href="/problems" data-nav class="btn btn-block mt-auto">Edit filters in Problems</a>
        </div>
      </section>
    </main>
    ${mobileNav("practice")}`;
}

// Screen 06 · Problems (Desktop Ledger & Responsive Mobile Cards)
export function renderProblems(state, prefs) {
  const problems = state.problems || [];
  const topics = [...new Set(problems.map((p) => p.topic))].sort();
  const done = solvedSet(state);
  const draftMap = state.localDraftHints || {};
  const list = filteredProblems(state, prefs);
  const next = nextUnsolved(state, prefs, prefs.problem);

  const filterSummary = [prefs.topic, prefs.difficulty, prefs.status, prefs.query]
    .filter(Boolean)
    .join(" · ");

  const rowsHtml = list
    .map((p) => {
      const isSolved = done.has(p.id);
      const isResume = prefs.problem === p.id;
      const draftLang = draftMap[p.id];
      const statusHtml = isSolved
        ? `<span class="row text-success label-md" style="gap:5px;">${icon("check_circle", "icon-sm")}<span>Solved</span></span>`
        : isResume
          ? `<span class="link label-md">Resume draft</span>`
          : `<span class="label-md muted">Unsolved</span>`;
      return `
        <tr class="${isResume ? "row-resume" : ""}">
          <td class="mono-sm ${isResume ? "" : "muted"}">#${p.id}</td>
          <td>
            <div class="row" style="gap:8px;">
              <a href="/problems/${p.id}" data-nav class="problem-title-link">${esc(p.title)}</a>
              ${isResume ? `<span class="sample-preview-chip"><span class="range">active</span><span>${esc(draftLang || prefs.lang || "Python")}</span></span>` : ""}
            </div>
          </td>
          <td class="body-sm muted">${esc(p.topic)}</td>
          <td>${diffBadge(p.difficulty)}</td>
          <td><a href="${isResume ? `/workspace/${p.id}` : `/problems/${p.id}`}" data-nav>${statusHtml}</a></td>
        </tr>`;
    })
    .join("");

  const mobileCardsHtml = list
    .map((p) => {
      const isSolved = done.has(p.id);
      const isResume = prefs.problem === p.id;
      return `
        <a href="${isResume ? `/workspace/${p.id}` : `/problems/${p.id}`}" data-nav class="list-row ${isResume ? "list-row-active" : ""}">
          <div class="stack-sm" style="width:100%;">
            <div class="row-between">
              <span class="mono-sm muted">#${p.id} · ${esc(p.topic)}</span>
              ${diffBadge(p.difficulty)}
            </div>
            <div style="font-weight:600; font-size:16px;">${esc(p.title)}</div>
            <div class="row-between">
              ${isSolved ? `<span class="row text-success label-sm" style="gap:4px;">${icon("check_circle", "icon-sm")}Solved</span>` : `<span class="label-sm ${isResume ? "text-primary" : "muted"}">${isResume ? "Resume draft →" : "Unsolved"}</span>`}
              <span class="mono-xs muted">v${p.version}</span>
            </div>
          </div>
        </a>`;
    })
    .join("");

  return `
    ${appHeader(state, "problems")}
    <main class="page">
      <div class="page-head">
        <div>
          <h1 class="headline-lg">Problems</h1>
          <p class="body-md muted mt-xs">
            <span class="mono-sm" style="color:var(--on-surface);" id="problems-count">${list.length} match${list.length === 1 ? "" : "es"} · ${problems.length} published</span>${filterSummary ? ` — filtered by ${esc(filterSummary)}.` : "."}
          </p>
        </div>
        <div class="row">
          <button type="button" class="btn" data-action="reset-filters">Clear filters</button>
          ${
            next
              ? `<a href="/workspace/${next.id}" data-nav class="btn btn-primary">${icon("arrow_forward", "icon-sm")}<span>Next unsolved (#${next.id})</span></a>`
              : ""
          }
        </div>
      </div>

      <div class="filter-bar" id="problems-filters">
        <label class="field filter-search">
          <span class="field-label">Search</span>
          <div class="search-wrap">
            ${icon("search")}
            <input type="search" id="filter-query" maxlength="120" value="${esc(prefs.query || "")}" placeholder="Number, title, keyword or topic" aria-label="Search problems" />
          </div>
        </label>
        <label class="field">
          <span class="field-label">Topic</span>
          <select id="filter-topic" aria-label="Filter by topic">
            <option value="">All topics</option>
            ${topics.map((t) => `<option value="${esc(t)}" ${prefs.topic === t ? "selected" : ""}>${esc(t)}</option>`).join("")}
          </select>
        </label>
        <label class="field">
          <span class="field-label">Difficulty</span>
          <select id="filter-difficulty" aria-label="Filter by difficulty">
            <option value="">All</option>
            ${["Easy", "Medium", "Hard"].map((d) => `<option value="${d}" ${prefs.difficulty === d ? "selected" : ""}>${d}</option>`).join("")}
          </select>
        </label>
        <label class="field filter-status">
          <span class="field-label">Solved status</span>
          <select id="filter-status" aria-label="Filter by status">
            <option value="">All</option>
            <option value="Unsolved" ${prefs.status === "Unsolved" ? "selected" : ""}>Unsolved</option>
            <option value="Solved" ${prefs.status === "Solved" ? "selected" : ""}>Solved</option>
          </select>
        </label>
      </div>

      <div id="problems-results">
        ${
          list.length
            ? `<div class="card card-flush ledger-desktop">
                <table class="ledger-table">
                  <thead>
                    <tr>
                      <th scope="col" style="width:92px;">No.</th>
                      <th scope="col">Title</th>
                      <th scope="col" style="width:190px; white-space:nowrap;">Topic</th>
                      <th scope="col" style="width:120px;">Difficulty</th>
                      <th scope="col" style="width:150px;">Status</th>
                    </tr>
                  </thead>
                  <tbody>${rowsHtml}</tbody>
                </table>
              </div>
              <div class="card card-flush mobile-problem-cards divider-list">${mobileCardsHtml}</div>`
            : `<div class="card card-lg" style="align-items:center; text-align:center; padding:48px 24px;">
                <span class="muted">${icon("search_off", "icon-xl")}</span>
                <h2 class="headline-md">No matching problems</h2>
                <p class="body-md muted" style="max-width:42ch;">No published problems match your current search and filter combination.</p>
                <button type="button" class="btn btn-primary" data-action="reset-filters">Reset filters</button>
              </div>`
        }
      </div>
    </main>
    ${mobileNav("problems")}`;
}

// Screen 07 · Problem Reader (Desktop & Mobile)
export function renderProblemReader(state, problemId) {
  const p = (state.problems || []).find((x) => x.id === problemId);
  if (!p) {
    return `${appHeader(state, "problems")}<main class="page"><div class="card"><h1>Problem not found</h1><a href="/problems" data-nav class="btn self-start">Back to Problems</a></div></main>${mobileNav("problems")}`;
  }
  const appearances = (state.counts || []).filter((c) => c.problem === p.id);
  const totalAppearances = appearances.reduce((sum, c) => sum + c.events, 0);
  return `
    ${appHeader(state, "problems")}
    <main class="page page-md">
      <div class="grid-12">
        <div class="col-8 stack-lg">
          <div class="row-between" style="padding-bottom:16px; border-bottom:1px solid var(--outline-variant);">
            <div class="stack-sm">
              <a href="/problems" data-nav class="row link-muted body-sm" style="gap:6px;">${icon("arrow_back", "icon-sm")}<span>All problems</span></a>
              <div class="row" style="gap:10px;">
                <span class="mono-md muted">#${p.id}</span>
                <h1 class="headline-lg">${esc(p.title)}</h1>
                ${diffBadge(p.difficulty)}
              </div>
              <div class="row mono-sm muted" style="gap:10px;">
                <span>${esc(p.topic)}</span>
                <span>·</span>
                <span>Suite v${p.version}</span>
                <span>·</span>
                <span>${p.testCount || 0} hidden tests</span>
              </div>
            </div>
            <a href="/workspace/${p.id}" data-nav class="btn btn-primary">
              <span>Start coding</span>
              ${icon("code", "icon-sm")}
            </a>
          </div>

          <section class="stack-sm">
            <h2 class="headline-sm">Statement</h2>
            <p class="body-lg wrap">${esc(p.statement)}</p>
          </section>

          <section class="grid-2">
            <div class="card card-sm">
              <h3 class="label-md muted">Input &amp; Constraints</h3>
              <p class="body-sm wrap">${esc(p.format)}</p>
              <p class="mono-sm muted mt-xs">${esc(p.constraints)}</p>
            </div>
            <div class="card card-sm">
              <h3 class="label-md muted">Output &amp; Limits</h3>
              <p class="body-sm wrap">${esc(p.output)}</p>
              <p class="mono-sm muted mt-xs">3s execution · 384 MiB RAM · 64 KiB output</p>
            </div>
          </section>

          ${(p.examples || []).map((_, i) => sampleVisualizer(p, i, true)).join("")}

          <details class="hint-box">
            <summary>Concept hint (no solution code)</summary>
            <p class="body-md">${esc(p.hint)}</p>
          </details>
        </div>

        <aside class="col-4 stack">
          <div class="card">
            <div class="row-between">
              <h2 class="headline-sm">Verified appearances</h2>
              <a href="/problems/${p.id}/appearances" data-nav class="link label-sm">View all (${totalAppearances})</a>
            </div>
            ${
              appearances.length
                ? `<div class="stack-sm">
                    ${appearances
                      .map(
                        (c) => `
                      <div class="row-between body-sm">
                        <span style="font-weight:600;">${esc(c.name)} · ${esc(c.kind)}</span>
                        <span class="mono-xs muted">${c.events} app (${c.votes})</span>
                      </div>`,
                      )
                      .join("")}
                  </div>`
                : `<p class="body-sm muted">No verified exam or interview appearances recorded yet.</p>`
            }
            <div class="stack-sm" style="padding-top:12px; border-top:1px solid var(--outline-variant);">
              <a href="/problems/${p.id}/exam" data-nav class="btn btn-secondary-tint btn-block">Seen in an exam</a>
              <a href="/problems/${p.id}/interview" data-nav class="btn btn-secondary-tint btn-block">Seen in an interview</a>
            </div>
          </div>

          <div class="card card-sm">
            <a href="/contribute/test-case?problem=${p.id}" data-nav class="link label-md">Add a test case →</a>
            <a href="/contribute/report?problem=${p.id}" data-nav class="link-muted label-md">Report a problem</a>
          </div>
        </aside>
      </div>
    </main>
    ${mobileNav("problems")}`;
}

// Screen 18 · Progress (Desktop & Mobile)
export function renderProgress(state) {
  const problems = state.problems || [];
  const doneIds = solvedSet(state);
  const done = problems.filter((p) => doneIds.has(p.id));
  const attempts = (state.jobs || []).filter((j) => !j.run);
  const diffs = ["Easy", "Medium", "Hard"];
  const topics = [...new Set(problems.map((p) => p.topic))].sort();

  return `
    ${appHeader(state, "progress")}
    <main class="page">
      <div class="page-head">
        <div>
          <h1 class="headline-lg">${done.length} unique solve${done.length === 1 ? "" : "s"} in ${attempts.length} attempt${attempts.length === 1 ? "" : "s"}</h1>
          <p class="body-md muted mt-xs">Repeated accepted attempts on the same problem count once toward your progress.</p>
        </div>
        <a href="/problems" data-nav class="btn btn-primary">Practice unsolved problems →</a>
      </div>

      <section class="grid-3">
        ${diffs
          .map((d) => {
            const c = done.filter((p) => p.difficulty === d).length;
            const total = problems.filter((p) => p.difficulty === d).length;
            return `
              <div class="card" style="flex-direction:row; align-items:center; justify-content:space-between;">
                <div class="stack-sm">
                  ${diffBadge(d)}
                  <div class="headline-lg tabular-nums">${c} <span class="body-sm muted">/ ${total}</span></div>
                </div>
                <button type="button" class="link label-md" data-action="filter-jump" data-difficulty="${d}">Filter ${d} →</button>
              </div>`;
          })
          .join("")}
      </section>

      <section class="grid-12">
        <div class="col-5 card">
          <h2 class="headline-sm">Topic breakdown</h2>
          <div class="stack-sm">
            ${topics
              .map((t) => {
                const c = done.filter((p) => p.topic === t).length;
                const total = problems.filter((p) => p.topic === t).length;
                return `
                  <button type="button" class="row-between link-muted" style="background:none; border:0; padding:6px 0; cursor:pointer; width:100%;" data-action="filter-jump" data-topic="${esc(t)}">
                    <span class="body-sm" style="color:var(--on-surface); font-weight:600;">${esc(t)}</span>
                    <span class="mono-sm muted">${c} / ${total} solved</span>
                  </button>`;
              })
              .join("")}
          </div>
        </div>

        <div class="col-7 card card-flush">
          <div class="row-head">
            <h2 class="headline-sm">Solved problems</h2>
            <a href="/history" data-nav class="link label-md">Full history →</a>
          </div>
          <div class="divider-list">
            ${
              done.length
                ? done
                    .map(
                      (p) => `
                  <a href="/problems/${p.id}" data-nav class="list-row list-row-link">
                    <span style="font-weight:600;"><span class="mono-sm muted" style="margin-right:10px;">#${p.id}</span>${esc(p.title)}</span>
                    ${diffBadge(p.difficulty)}
                  </a>`,
                    )
                    .join("")
                : `<div class="card-sm" style="padding:24px;"><p class="body-sm muted">No problems solved yet. Pass all tests and clear integrity review to earn your first unique solve.</p></div>`
            }
          </div>
        </div>
      </section>

      <section class="card card-flush">
        <div class="row-head">
          <h2 class="headline-sm">Recent submission verdicts</h2>
          <a href="/history" data-nav class="link label-md">Inspect code &amp; dates →</a>
        </div>
        <div class="divider-list">
          ${
            attempts.slice(0, 10).length
              ? attempts
                  .slice(0, 10)
                  .map((j) => {
                    const p = problems.find((x) => x.id === j.problem);
                    return `
                      <a href="/workspace/${j.problem}/submission/${j.id}" data-nav class="list-row list-row-link">
                        <div class="stack-sm">
                          <span style="font-weight:600;">#${j.problem} · ${esc(p?.title || "Problem")}</span>
                          <span class="mono-xs muted">${fmtDate(j.date)} · ${esc(j.lang)}${j.runtime ? ` (${esc(j.runtime)})` : ""} · Attempt #${j.id}</span>
                        </div>
                        <div class="row" style="gap:8px;">
                          <span class="badge badge-${verdictTone(j)}">${esc(j.accepted ? "Accepted" : j.verdict)}</span>
                          <span class="badge badge-neutral">${esc(j.integrity)}</span>
                        </div>
                      </a>`;
                  })
                  .join("")
              : `<div style="padding:24px;"><p class="body-sm muted">No submission attempts yet.</p></div>`
          }
        </div>
      </section>
    </main>
    ${mobileNav("progress")}`;
}

// Screen 19 · Notifications (Desktop & Mobile)
export function renderNotifications(state) {
  const list = state.notifications || [];
  const unread = list.filter((n) => !n.read).length;
  return `
    ${backHeader("/home", "Back to Practice", `<span class="mono-sm muted">${unread} unread update${unread === 1 ? "" : "s"}</span>`)}
    <main class="page page-md">
      <div class="row-between">
        <h1 class="headline-lg">Notifications</h1>
        ${unread ? `<button type="button" class="btn btn-sm" data-action="mark-all-read">Mark all read</button>` : ""}
      </div>
      <div class="card card-flush divider-list">
        ${
          list.length
            ? list
                .map(
                  (n) => `
              <a href="${esc(n.href)}" data-nav data-mark-read="${esc(n.id)}" class="list-row list-row-link ${n.read ? "" : "list-row-highlight"}">
                <div class="stack-sm grow">
                  <div class="row" style="gap:8px;">
                    <span class="badge badge-${n.tone === "success" ? "success" : n.tone === "error" ? "error" : n.tone === "primary" ? "primary" : "warning"}">${esc(n.kind)}</span>
                    <span class="mono-xs muted">${timeAgo(n.date)}</span>
                    ${!n.read ? `<span class="status-dot" aria-label="Unread"></span>` : ""}
                  </div>
                  <div class="headline-sm">${esc(n.title)}</div>
                  <p class="body-sm muted">${esc(n.body)}</p>
                </div>
                <span class="mono-sm text-primary">Open →</span>
              </a>`,
                )
                .join("")
            : `<div style="padding:32px; text-align:center;"><p class="body-md muted">You are all caught up. Contribution decisions, rejudging updates, and appeal outcomes appear here.</p></div>`
        }
      </div>
    </main>
    ${mobileNav("practice")}`;
}

// Screen 20 · Account (Desktop & Mobile)
export function renderAccount(state) {
  const u = state.user;
  const pref = state.preferences || {};
  const langs = state.configuredLanguages || [];
  return `
    ${backHeader("/home", "Back to Practice", `<button type="button" class="btn btn-sm btn-danger-outline" data-action="logout">Sign out</button>`)}
    <main class="page page-md">
      <div class="row-between" style="padding-bottom:18px; border-bottom:1px solid var(--outline-variant);">
        <div class="row" style="gap:16px;">
          <span class="avatar-circle avatar-circle-lg">${esc(initials(u))}</span>
          <div class="stack-sm">
            <h1 class="headline-lg">${esc(u.fullName || u.name)}</h1>
            <p class="mono-sm muted">${esc(u.email || u.name)} · ${esc(u.role[0].toUpperCase() + u.role.slice(1))}</p>
          </div>
        </div>
        ${u.role !== "student" ? `<a href="/staff/admin" data-nav class="link label-md">Admin &amp; roles →</a>` : ""}
      </div>

      <form id="prefs-form" class="grid-2">
        <section class="card">
          <h2 class="headline-sm">Editor preferences</h2>
          <label class="field">
            <span class="field-label">Code font size</span>
            <select name="fontSize">
              ${[13, 14, 15, 16, 18].map((sz) => `<option value="${sz}" ${Number(pref.fontSize) === sz ? "selected" : ""}>IBM Plex Mono · ${sz}px</option>`).join("")}
            </select>
          </label>
          <label class="field">
            <span class="field-label">Theme</span>
            <select name="theme">
              <option value="default" ${pref.theme !== "high-contrast" ? "selected" : ""}>Paper &amp; Deep Pine (Default)</option>
              <option value="high-contrast" ${pref.theme === "high-contrast" ? "selected" : ""}>High-Contrast Paper</option>
            </select>
          </label>
          <label class="field">
            <span class="field-label">Indentation</span>
            <select name="indent">
              <option value="4" ${Number(pref.indent) !== 2 ? "selected" : ""}>4 spaces</option>
              <option value="2" ${Number(pref.indent) === 2 ? "selected" : ""}>2 spaces</option>
            </select>
          </label>
          <label class="field">
            <span class="field-label">Default language</span>
            <select name="defaultLang">
              ${langs.map((l) => `<option value="${esc(l.name)}" ${pref.defaultLang === l.name ? "selected" : ""}>${esc(l.name)}${l.active ? "" : " (offline)"}</option>`).join("")}
            </select>
          </label>
          <button type="submit" class="btn btn-primary self-start mt-xs">Save preferences</button>
        </section>

        <section class="card">
          <h2 class="headline-sm">Shortcuts, accessibility &amp; privacy</h2>
          <div class="card card-low card-sm mono-sm">
            <div class="row-between"><span>Run sample</span><span>Ctrl + Enter</span></div>
            <div class="row-between"><span>Submit</span><span>Ctrl + Shift + Enter</span></div>
            <div class="row-between"><span>Focus mode</span><span>Ctrl + \\</span></div>
          </div>
          <label class="check-between">
            <span class="body-md">Reduce motion</span>
            <input type="checkbox" name="reduceMotion" ${pref.reduceMotion ? "checked" : ""} />
          </label>
          <label class="check-between">
            <span class="body-md">Keep solve history private</span>
            <input type="checkbox" name="privateHistory" ${pref.privateHistory !== false ? "checked" : ""} />
          </label>
          <p class="body-sm muted mt-auto">
            Drafts are stored separately per account, problem, and language. No hidden keystrokes or clipboard contents are recorded.
          </p>
        </section>
      </form>
    </main>
    ${mobileNav("practice")}`;
}
