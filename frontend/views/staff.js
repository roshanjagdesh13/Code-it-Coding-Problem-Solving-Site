import {
  esc,
  staffHeader,
  staffMobileNav,
  backHeader,
  ticketTone,
  fmtDate,
  timeAgo,
  pTitle,
  diffBadge,
} from "../ui.js";

// Screen 30 · Private Review Queue
export function renderStaffQueue(state, queueData, filterType = "All") {
  const tickets = queueData?.tickets || [];
  const selfTickets = queueData?.selfTickets || [];
  const jobs = queueData?.jobs || [];

  const items = [];
  for (const t of tickets) {
    if (["Approved", "Resolved", "Rejected", "Merged", "Withdrawn", "Revoked"].includes(t.status) && !["Exam", "Interview"].includes(t.kind)) {
      continue;
    }
    if (["Withdrawn", "Revoked", "Merged", "Rejected"].includes(t.status)) continue;
    const group = ["Exam", "Interview"].includes(t.kind) ? t.kind + "s" : "Contributions";
    items.push({
      sortDate: t.history?.[0]?.[2] || 0,
      group,
      href: ["Exam", "Interview"].includes(t.kind) ? `/staff/evidence/${t.id}` : `/staff/contributions/${t.id}`,
      meta: `#${["Exam", "Interview"].includes(t.kind) ? "EV" : "CR"}-${t.id} · ${t.kind} · ${t.status} · ${timeAgo(t.history?.[0]?.[2])}`,
      title: t.data.title || `${t.data.institution || t.data.company || "#" + t.data.problem}${t.data.term ? " · " + t.data.term : ""}`,
      cta: ["Exam", "Interview"].includes(t.kind)
        ? t.status === "Approved"
          ? "Manage / Revoke →"
          : "Verify proof →"
        : "Review →",
      tone: t.matches?.length ? "warning" : "primary",
    });
  }
  for (const j of jobs) {
    const p = (state.problems || []).find((x) => x.id === j.problem);
    items.push({
      sortDate: j.date || 0,
      group: "Authorship & Appeals",
      href: `/staff/integrity/${j.id}`,
      meta: `#${j.integrity === "Review" ? "AP" : "GR"}-${j.id} · ${j.integrity === "Review" ? "Authorship / Appeal" : "Approach grading"} · ${timeAgo(j.date)}`,
      title: `${pTitle(p)} · ${j.lang}`,
      cta: j.integrity === "Review" ? "Inspect →" : "Grade rubric →",
      tone: j.integrity === "Review" ? "warning" : "neutral",
    });
  }

  const visible = items
    .filter((i) => filterType === "All" || i.group === filterType)
    .sort((a, b) => a.sortDate - b.sortDate);

  return `
    ${staffHeader(state, "queue")}
    <main class="page">
      <div class="row-between">
        <div class="stack-sm">
          <h1 class="headline-lg">Private review queue</h1>
          <p class="body-md muted">Self-approval is blocked server-side on all items. Showing ${visible.length} open item${visible.length === 1 ? "" : "s"}.</p>
        </div>
        <select id="queue-filter" style="width:auto; min-width:200px;" aria-label="Filter queue by type">
          ${["All", "Contributions", "Exams", "Interviews", "Authorship & Appeals"]
            .map((opt) => `<option ${filterType === opt ? "selected" : ""}>${opt}</option>`)
            .join("")}
        </select>
      </div>

      <div class="card card-flush divider-list">
        ${
          visible.length
            ? visible
                .map(
                  (it) => `
              <a href="${it.href}" data-nav class="list-row list-row-link">
                <div class="stack-sm">
                  <span class="mono-xs text-primary">${esc(it.meta)}</span>
                  <div class="headline-sm">${esc(it.title)}</div>
                </div>
                <span class="badge badge-${it.tone}">${esc(it.cta)}</span>
              </a>`,
                )
                .join("")
            : `<div style="padding:32px; text-align:center;"><p class="body-md muted">Queue empty for this filter.</p></div>`
        }
        ${selfTickets
          .map(
            (st) => `
          <div class="list-row" style="opacity:0.65;">
            <div class="stack-sm">
              <span class="mono-xs muted">#CR-${st.id} · ${esc(st.kind)} · Authored by you</span>
              <div class="headline-sm">${esc(st.label)} (self-approval blocked)</div>
            </div>
            <span class="badge badge-error">Blocked</span>
          </div>`,
          )
          .join("")}
      </div>
    </main>
    ${staffMobileNav("queue")}`;
}

// Screen 31 · Contribution Review
export function renderContributionReview(state, queueData, ticketId) {
  const t = (queueData?.tickets || []).find((x) => x.id === ticketId);
  if (!t) {
    return `${backHeader("/staff/queue", "Back to Queue")}<main class="page"><div class="card"><h1>Contribution not found</h1><p class="muted">It may be closed, already handled, or authored by you (self-approval is blocked).</p></div></main>`;
  }
  const dMatches = t.detailedMatches || [];
  const mergeTargets = (queueData?.tickets || []).filter(
    (x) => x.id !== t.id && x.kind === t.kind && x.status === "Approved" && x.data.problem === t.data.problem,
  );
  return `
    ${backHeader("/staff/queue", "Back to Queue", `<span class="mono-sm muted">#CR-${t.id} · No self-approval</span>`)}
    <main class="page">
      <div class="grid-12">
        <section class="col-7 stack">
          <div class="row" style="gap:10px;">
            <h1 class="headline-lg">Contribution review · #CR-${t.id}</h1>
            <span class="badge badge-${ticketTone(t.status)}">${esc(t.status)}</span>
            <span class="badge badge-neutral">${esc(t.kind)}</span>
          </div>

          ${
            t.kind === "Problem"
              ? `<div class="card card-sm ${dMatches.length ? "card-warning-soft" : "card-success"}">
                  <span class="label-md">Duplicate &amp; reworded match scan</span>
                  ${
                    dMatches.length
                      ? dMatches
                          .map((m) => `<p class="body-sm"><strong>${esc(m.label)}</strong> (${esc(m.kind)}, ${m.score}% overlap) — ${esc(m.reasons.join(", "))}</p>`)
                          .join("")
                      : `<p class="body-sm">0 exact or near matches detected across published problems and pending queue.</p>`
                  }
                </div>`
              : ""
          }

          <div class="card card-sm">
            <span class="label-md muted">Submitted payload</span>
            <pre>${esc(JSON.stringify(t.data, null, 2))}</pre>
          </div>
        </section>

        <aside class="col-5 card card-lg">
          <h2 class="headline-sm">Decision &amp; reason</h2>
          <form id="staff-decision-form" class="stack" data-ticket="${t.id}" data-kind="${esc(t.kind)}">
            ${
              t.kind === "Problem"
                ? `<label class="field">
                    <span class="field-label">Public approach benchmarks (one per line, min 2 to approve)</span>
                    <textarea name="approaches" rows="3" placeholder="Hash map · O(n) time, O(n) space\nSorting scan · O(n log n) time, O(1) extra space"></textarea>
                  </label>`
                : ""
            }
            <label class="field">
              <span class="field-label">Decision</span>
              <select name="status">
                ${["Approved", "Changes requested", "Investigating", "Resolved", "Merged", "Rejected"]
                  .map((s) => `<option>${s}</option>`)
                  .join("")}
              </select>
            </label>
            ${
              mergeTargets.length
                ? `<label class="field">
                    <span class="field-label">Merge into approved receipt</span>
                    <select name="target">
                      <option value="">None</option>
                      ${mergeTargets.map((m) => `<option value="${m.id}">#${m.id} · ${esc(m.data.title || m.data.problem)}</option>`).join("")}
                    </select>
                  </label>`
                : `<label class="field"><span class="field-label">Merge into receipt # (if Merging)</span><input type="number" name="target" placeholder="Receipt ID" /></label>`
            }
            <label class="check-row">
              <input type="checkbox" name="checked" />
              <span class="body-sm">Verified content, constraints, correctness, duplicate coverage, and regression where applicable.</span>
            </label>
            <label class="field">
              <span class="field-label">Reviewer reason (sent to contributor)</span>
              <textarea name="reason" rows="3" required minlength="5" placeholder="Record clear rationale for approval, requested changes, merge, or rejection."></textarea>
            </label>
            <p id="staff-decision-err" class="error-inline hidden" role="alert"></p>
            <button type="submit" class="btn btn-primary btn-block">Record decision</button>
          </form>
        </aside>
      </div>
    </main>`;
}

// Screen 32 · Evidence Review (with Real 15-Minute Expiring Token Link & Live Count Preview)
export function renderEvidenceReview(state, queueData, ticketId) {
  const t = (queueData?.tickets || []).find((x) => x.id === ticketId);
  if (!t) {
    return `${backHeader("/staff/queue", "Back to Queue")}<main class="page"><div class="card"><h1>Evidence receipt not found</h1></div></main>`;
  }
  const existingEvents = (queueData?.events || []).filter(
    (e) => e.kind === t.kind && e.problem === t.data.problem,
  );
  const currentCounts = (state.counts || []).filter(
    (c) => c.problem === t.data.problem && c.kind === t.kind,
  );
  const approvedTargets = existingEvents.filter((e) => e.id !== t.id);

  return `
    ${backHeader("/staff/queue", "Back to Queue", `<span class="badge badge-warning desktop-only">Private evidence · Expiring access logged</span>`)}
    <main class="page">
      <div class="grid-12">
        <section class="col-7 card card-lg">
          <div class="row-between">
            <h1 class="headline-lg">Evidence review · #EV-${t.id}</h1>
            <span class="badge badge-${ticketTone(t.status)}">${esc(t.status)}</span>
          </div>
          <div class="evidence-frame">
            <div><strong>${esc(t.kind)}</strong> · Problem #${t.data.problem}</div>
            <div>${esc(t.data.institution || t.data.company)} · ${esc(t.data.course || t.data.role)} · ${esc(t.data.term || t.data.period)}</div>
            <div>${t.kind === "Exam" ? `Type: ${esc(t.data.type)} · Q: ${esc(t.data.question)}` : `Round: ${esc(t.data.round)} · ${esc(t.data.description)}`}</div>
          </div>
          <div class="row" style="gap:10px;">
            <button type="button" class="btn btn-cobalt-soft" id="open-evidence-btn" data-action="fetch-evidence-link" data-ticket="${t.id}">Generate 15-min expiring evidence link</button>
            <span id="evidence-link-slot" class="body-sm"></span>
          </div>
          <p class="body-sm muted">Opening evidence writes an audit log entry tied to your reviewer account. Evidence links expire after 15 minutes and never appear in public pages or logs.</p>

          ${
            existingEvents.length
              ? `<div class="card card-low card-sm">
                  <span class="label-md">Existing approved event keys for #${t.data.problem}</span>
                  <div class="mono-xs">${existingEvents.map((e) => `#${e.id}: ${esc(e.group)} / ${esc(e.event)}`).join("\n")}</div>
                </div>`
              : ""
          }
        </section>

        <aside class="col-5 card card-lg">
          <h2 class="headline-sm">Count effect &amp; decision</h2>
          <div class="card card-low card-sm mono-sm">
            ${
              currentCounts.length
                ? currentCounts.map((c) => `<div>${esc(c.name)}: ${c.events} app · ${c.votes} conf</div>`).join("")
                : "<div>Current public count: 0 appearances · 0 confirmations</div>"
            }
            <div class="text-primary mt-xs">Reusing an event key adds +1 confirmation. A new term/event key adds +1 appearance.</div>
          </div>

          <form id="evidence-decision-form" class="stack" data-ticket="${t.id}" data-kind="${esc(t.kind)}">
            <label class="check-row">
              <input type="checkbox" name="proof" />
              <span class="body-sm">${t.kind === "Exam" ? "Institution, signature & official stamp verified" : "Round-1 pass proof verified"}</span>
            </label>
            <label class="check-row">
              <input type="checkbox" name="match" />
              <span class="body-sm">Question match independently verified</span>
            </label>
            <label class="check-row">
              <input type="checkbox" name="checked" />
              <span class="body-sm">All metadata and redaction guidelines confirmed</span>
            </label>
            ${
              t.kind === "Exam"
                ? `<label class="field"><span class="field-label">Canonical institution name</span><input type="text" name="canonical" value="${esc(t.data.institution || "")}" /></label>`
                : `<input type="hidden" name="canonical" value="${esc(t.data.company || "")}" />`
            }
            <label class="field">
              <span class="field-label">Stable event key (include term/date)</span>
              <input type="text" name="event" value="${esc(t.event || "")}" placeholder="${t.kind === "Exam" ? "Fall 2026 CS201 Q3" : "2026 Q3 Tech Screen"}" />
            </label>
            <label class="field">
              <span class="field-label">Action</span>
              <select name="status">
                ${["Approved", "Changes requested", "Merged", "Rejected", "Revoked"].map((s) => `<option>${s}</option>`).join("")}
              </select>
            </label>
            ${
              approvedTargets.length
                ? `<label class="field">
                    <span class="field-label">Merge target (for Merged)</span>
                    <select name="target">
                      <option value="">None</option>
                      ${approvedTargets.map((e) => `<option value="${e.id}">#${e.id} · ${esc(e.group)} / ${esc(e.event)}</option>`).join("")}
                    </select>
                  </label>`
                : ""
            }
            <label class="field">
              <span class="field-label">Reviewer reason</span>
              <textarea name="reason" rows="2" required minlength="5" placeholder="Verified redacted proof and exact question match."></textarea>
            </label>
            <p id="evidence-decision-err" class="error-inline hidden" role="alert"></p>
            <button type="submit" class="btn btn-primary btn-block">Verify &amp; record decision</button>
          </form>
        </aside>
      </div>
    </main>`;
}

// Screen 33 · Authorship, Appeal & Approach Quality Review
export function renderAuthorshipReview(state, queueData, jobId) {
  const j = (queueData?.jobs || []).find((x) => x.id === jobId);
  const p = j ? (state.problems || []).find((x) => x.id === j.problem) : null;
  if (!j || !p) {
    return `${backHeader("/staff/queue", "Back to Queue")}<main class="page"><div class="card"><h1>Submission not found in review queue</h1></div></main>`;
  }
  const isIntegrity = j.integrity === "Review";

  return `
    ${backHeader("/staff/queue", "Back to Queue", `<span class="mono-sm muted">#${isIntegrity ? "AP" : "GR"}-${j.id} · #${p.id}</span>`)}
    <main class="page">
      <div class="grid-12">
        <section class="col-7 stack">
          <h1 class="headline-lg">${isIntegrity ? "Authorship &amp; appeal review" : "Approach rubric grading"}</h1>
          <div class="grid-2">
            <div class="card card-sm">
              <span class="label-md">Copying vs AI concerns (separate)</span>
              <p class="body-sm muted">${esc(j.concern || "No automated concern recorded.")}</p>
            </div>
            <div class="card card-sm card-low">
              <span class="label-md">Policy limitations</span>
              <p class="body-sm muted">External editors allowed. Never infer AI use from style, pasting, missing history, or detector score alone.</p>
            </div>
          </div>
          <div class="card card-sm">
            <span class="label-md muted">Student reasoning &amp; disclosures</span>
            <p class="body-md wrap">${esc(j.reasoning || "—")}</p>
            <p class="mono-xs muted">External editor disclosed: ${j.externalEditor ? "Yes" : "No"} · Verdict: ${esc(j.verdict)} · Integrity: ${esc(j.integrity)}</p>
          </div>
          <pre class="code-dark" style="max-height:380px; overflow:auto;">${esc(j.code)}</pre>
          ${
            j.history?.length
              ? `<div class="card card-sm">
                  <span class="label-md muted">Timeline &amp; student appeals</span>
                  <ol class="timeline">
                    ${j.history.map(([s, r, d]) => `<li><span class="label-sm">${esc(s)}</span> — <span class="body-sm muted">${esc(r)} (${fmtDate(d)})</span></li>`).join("")}
                  </ol>
                </div>`
              : ""
          }
        </section>

        <aside class="col-5 card card-lg">
          <h2 class="headline-sm">${isIntegrity ? "Record authorship decision" : "Independent 100-point rubric"}</h2>
          <form id="staff-job-review-form" class="stack" data-job="${j.id}" data-mode="${isIntegrity ? "integrity" : "grade"}">
            ${
              isIntegrity
                ? `<label class="field">
                    <span class="field-label">Decision</span>
                    <select name="status">
                      <option value="Clear">Clear (restore full credit once)</option>
                      <option value="Clarify">Request clarification / trace</option>
                      <option value="AI confirmed">AI confirmed (no credit)</option>
                      <option value="Copy confirmed">Copy confirmed (no credit)</option>
                    </select>
                  </label>
                  <div class="card card-success card-sm">
                    <span class="body-sm">Clearing restores credit once if all tests passed. Confirmed AI or copy use receives no accepted credit.</span>
                  </div>`
                : `<label class="field">
                    <span class="field-label">Matched approach family</span>
                    <select name="index">
                      ${(p.approaches || []).map((a, idx) => `<option value="${idx}">${esc(a)}</option>`).join("")}
                    </select>
                  </label>
                  <div class="grid-2">
                    <label class="field"><span class="field-label">Time (0–25)</span><input type="number" name="time" min="0" max="25" value="20" required /></label>
                    <label class="field"><span class="field-label">Memory (0–25)</span><input type="number" name="space" min="0" max="25" value="20" required /></label>
                    <label class="field"><span class="field-label">Clarity (0–25)</span><input type="number" name="clarity" min="0" max="25" value="20" required /></label>
                    <label class="field"><span class="field-label">Edge cases (0–25)</span><input type="number" name="edges" min="0" max="25" value="20" required /></label>
                  </div>
                  <label class="field">
                    <span class="field-label">Idea-only improvement tip (no code)</span>
                    <textarea name="tip" rows="2" placeholder="Optional guiding question in plain language without code or solution recipes."></textarea>
                  </label>`
            }
            <label class="field">
              <span class="field-label">Recorded reason</span>
              <textarea name="reason" rows="3" required minlength="5" placeholder="Cite concrete evidence supporting this decision."></textarea>
            </label>
            <p id="staff-job-err" class="error-inline hidden" role="alert"></p>
            <button type="submit" class="btn btn-primary btn-block">Record decision</button>
          </form>
        </aside>
      </div>
    </main>`;
}

// Screen 34 · Publication & Rejudging
export function renderPublication(state, pubData) {
  const problems = pubData?.problems || [];
  return `
    ${staffHeader(state, "publication")}
    <main class="page">
      <div class="stack-sm">
        <h1 class="headline-lg">Publication &amp; rejudging</h1>
        <p class="body-md muted">Track versioned test suites, archived snapshots, and live rejudging progress after approved changes.</p>
      </div>
      <div class="card card-flush divider-list">
        ${problems
          .map(
            (p) => `
          <div class="list-row" style="align-items:flex-start;">
            <div class="stack-sm grow">
              <div class="row" style="gap:10px;">
                <span class="mono-sm muted">#${p.id}</span>
                <span class="headline-sm">${esc(p.title)}</span>
                ${diffBadge(p.difficulty)}
                <span class="badge badge-primary">v${p.version}</span>
              </div>
              <div class="mono-xs muted">
                ${p.exampleCount} samples · ${p.testCount} hidden tests · ${p.archivedCount} archived version${p.archivedCount === 1 ? "" : "s"}
              </div>
            </div>
            <div class="row mono-sm" style="gap:12px;">
              <span class="badge badge-neutral">${p.attempts} attempts</span>
              ${p.queued ? `<span class="badge badge-warning">${p.queued} queued</span>` : ""}
              ${p.shifted ? `<span class="badge badge-error">${p.shifted} shifted</span>` : ""}
              ${p.unchanged ? `<span class="badge badge-success">${p.unchanged} unchanged</span>` : ""}
            </div>
          </div>`,
          )
          .join("")}
      </div>
    </main>
    ${staffMobileNav("publication")}`;
}

// Screen 35 · Admin Console
export function renderAdmin(state, adminData) {
  const companies = adminData?.companies || [];
  const institutions = adminData?.institutions || [];
  const users = adminData?.users || [];
  const audits = adminData?.audits || [];
  const ret = adminData?.retention || { retentionDays: 30, activeProofs: 0, expiringSoon: 0 };
  const isAdmin = state.user?.role === "admin";

  return `
    ${staffHeader(state, "admin")}
    <main class="page">
      <div class="grid-2">
        <section class="card">
          <h1 class="headline-md">Approved employers &amp; institutions</h1>
          <div class="stack-sm">
            <span class="label-sm muted">Interview allowlist</span>
            <div class="row" style="gap:8px;">
              ${companies
                .map(
                  (c) => `<span class="badge badge-neutral">${esc(c.name)}${c.aliases?.length ? ` (${esc(c.aliases.join(", "))})` : ""}</span>`,
                )
                .join("")}
            </div>
            ${
              institutions.length
                ? `<span class="label-sm muted mt-xs">Normalized institutions</span>
                   <div class="row" style="gap:8px;">
                     ${institutions.map((i) => `<span class="badge badge-neutral">${esc(i.name)}${i.aliases?.length ? ` (${esc(i.aliases.join(", "))})` : ""}</span>`).join("")}
                   </div>`
                : ""
            }
          </div>
          ${
            isAdmin
              ? `<form id="org-form" class="stack mt-xs" style="padding-top:14px; border-top:1px solid var(--outline-variant);">
                  <div class="grid-2">
                    <label class="field"><span class="field-label">Type</span><select name="kind"><option value="company">Company</option><option value="institution">Institution</option></select></label>
                    <label class="field"><span class="field-label">Canonical name</span><input type="text" name="name" required placeholder="Canonical name" /></label>
                  </div>
                  <label class="field"><span class="field-label">Aliases (comma separated)</span><input type="text" name="aliases" placeholder="Historical name, acronym" /></label>
                  <button type="submit" class="btn btn-primary self-start">Approve / extend</button>
                </form>`
              : `<p class="body-sm muted">Only administrators can modify the approved employer and alias registry.</p>`
          }
        </section>

        <section class="card">
          <h2 class="headline-md">Retention &amp; evidence access log</h2>
          <div class="card card-low card-sm row-between">
            <div class="body-sm">
              <strong>${ret.retentionDays} days</strong> retention · ${ret.activeProofs} active · ${ret.expiringSoon} expiring within 7d
            </div>
            ${isAdmin ? `<button type="button" class="btn btn-sm" data-action="purge-expired">Purge expired now</button>` : ""}
          </div>
          <div class="card card-sm mono-xs" style="max-height:260px; overflow:auto; gap:6px;">
            ${
              audits.length
                ? audits
                    .map((a) => `<div>${fmtDate(a.accessed)} · ${esc(a.reviewerName)} · Viewed #EV-${a.ticket} (no file link)</div>`)
                    .join("")
                : `<div class="muted">No evidence accesses logged yet.</div>`
            }
          </div>
        </section>
      </div>

      ${
        isAdmin
          ? `<section class="card card-flush">
              <div class="row-head"><h2 class="headline-sm">Account roles</h2><span class="mono-xs muted">${users.length} users</span></div>
              <div class="divider-list">
                ${users
                  .map(
                    (u) => `
                  <div class="list-row">
                    <div class="stack-sm">
                      <span style="font-weight:600;">${esc(u.fullName || u.name)} <span class="mono-xs muted">@${esc(u.name)}</span></span>
                      <span class="body-sm muted">${esc(u.email || "No email set")}</span>
                    </div>
                    <select class="role-select" data-user="${u.id}" style="width:auto; min-width:140px;" aria-label="Role for ${esc(u.name)}">
                      ${["student", "reviewer", "admin"].map((r) => `<option value="${r}" ${u.role === r ? "selected" : ""}>${r}</option>`).join("")}
                    </select>
                  </div>`,
                  )
                  .join("")}
              </div>
            </section>`
          : ""
      }
    </main>
    ${staffMobileNav("admin")}`;
}

// Screen 36 · Judge Settings
export function renderJudgeSettings(state, adminData) {
  const j = adminData?.judge || { online: false, checkerOnline: true, limits: {}, runtimes: [] };
  const lim = j.limits || {};
  return `
    ${staffHeader(state, "judge")}
    <main class="page">
      <div class="row-between">
        <h1 class="headline-lg">Judge &amp; runtime health</h1>
        <span class="mono-sm muted">Secrets masked · Image: ${esc(j.image || "codeit:1")}</span>
      </div>

      <div class="grid-3">
        <div class="card ${j.online ? "card-success" : "card-warning"}">
          <span class="label-md">Execution workers</span>
          <div class="headline-md">${j.online ? "Healthy · Online" : "Offline · Standby"}</div>
          <span class="mono-xs">${j.lastHeartbeat ? `Last heartbeat ${timeAgo(j.lastHeartbeat)}` : "No heartbeat received"}</span>
        </div>
        <div class="card ${j.checkerOnline ? "card-success" : "card-warning"}">
          <span class="label-md">Authorship checker</span>
          <div class="headline-md">${j.checkerOnline ? "Online · Retry on" : "Paused · Pending safe"}</div>
          <span class="mono-xs">${esc(j.registryPath || "judge/languages.json")}</span>
        </div>
        <div class="card">
          <span class="label-md muted">Per-case resource limits</span>
          <div class="mono-sm">${lim.executionSeconds || 3}s CPU · ${lim.memoryMiB || 384} MiB RAM · ${lim.pids || 48} PIDs</div>
          <span class="mono-xs muted">${lim.compileSeconds || 30}s compile (${lim.goCompileSeconds || 120}s Go) · ${lim.outputKiB || 64} KiB cap</span>
        </div>
      </div>

      <div class="card card-flush divider-list mono-sm">
        <div class="row-head"><span class="label-md">Configured language registry</span><span class="mono-xs muted">${j.runtimes.filter((r) => r.active).length} / ${j.runtimes.length} active</span></div>
        ${j.runtimes
          .map(
            (r) => `
          <div class="list-row">
            <div>
              <strong>${esc(r.name)}</strong>
              <span class="muted" style="margin-left:10px;">${esc(r.category)}${r.version ? ` · ${esc(r.version)}` : ""}</span>
            </div>
            <span class="${r.active ? "text-success" : "text-error"}">${r.active ? "Active" : "Unavailable — " + esc(r.statusReason)}</span>
          </div>`,
          )
          .join("")}
        <div class="list-row">
          <span>Session / database credentials</span>
          <span class="muted">•••••••••••• (masked)</span>
        </div>
      </div>
    </main>
    ${staffMobileNav("judge")}`;
}
