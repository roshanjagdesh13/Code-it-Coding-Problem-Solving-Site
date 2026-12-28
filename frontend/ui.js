import { icon } from "./icons.js";

export const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;")
    .replaceAll(">", "&gt;");

export const pTitle = (p) => (p ? `#${p.id} · ${p.title}` : "Unknown problem");

export function initials(user) {
  const name = user?.fullName || user?.name || "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export function fmtDate(ts) {
  if (!ts) return "—";
  return new Date(ts).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function fmtShortDate(ts) {
  if (!ts) return "—";
  return new Date(ts).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function timeAgo(ts) {
  if (!ts) return "";
  const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (sec < 5) return "just now";
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return `${Math.floor(hr / 24)}d ago`;
}

export function fmtBytes(bytes) {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function diffBadge(diff) {
  return `<span class="badge badge-${esc(diff)}">${esc(diff)}</span>`;
}

export function statusPill(label, tone = "neutral") {
  return `<span class="badge badge-${tone}">${esc(label)}</span>`;
}

export function verdictTone(j) {
  if (j.accepted) return "success";
  if (j.verdict === "Queued" || j.integrity === "Pending") return "primary";
  if (j.integrity === "Review" || j.verdict === "Time limit" || j.verdict === "Memory limit") return "warning";
  if (j.verdict === "Infrastructure failure") return "neutral";
  return "error";
}

export function ticketTone(status) {
  if (status === "Approved" || status === "Resolved") return "success";
  if (status === "Merged") return "primary";
  if (status === "Changes requested" || status === "Investigating" || status === "Pending") return "warning";
  return "error";
}

export function solvedSet(state) {
  return new Set((state.jobs || []).filter((j) => j.accepted).map((j) => j.problem));
}

export function filteredProblems(state, prefs) {
  const done = solvedSet(state);
  const q = (prefs.query || "").trim().toLowerCase();
  return (state.problems || []).filter((p) => {
    if (prefs.topic && prefs.topic !== p.topic) return false;
    if (prefs.difficulty && prefs.difficulty !== p.difficulty) return false;
    if (prefs.status === "Solved" && !done.has(p.id)) return false;
    if (prefs.status === "Unsolved" && done.has(p.id)) return false;
    if (!q) return true;
    return [pTitle(p), String(p.id), p.topic, p.statement, p.output]
      .join(" ")
      .toLowerCase()
      .includes(q);
  });
}

export function nextUnsolved(state, prefs, currentId) {
  const done = solvedSet(state);
  const list = filteredProblems(state, prefs);
  const idx = list.findIndex((p) => p.id === currentId);
  const rotated = idx >= 0 ? [...list.slice(idx + 1), ...list.slice(0, idx)] : list;
  return rotated.find((p) => !done.has(p.id) && p.id !== currentId) || null;
}

// Computes the highlighted slice for our signature citron + cobalt bracket visualizer
function sampleHighlight(p, values) {
  const n = values.length;
  if (!n) return { start: 0, end: 0, caption: "" };
  const exp = p.examples?.[0]?.expected ?? "";
  if (p.id === 101) {
    // Distinct Signals: highlight first occurrence of each distinct value
    const seen = new Set();
    let maxIdx = 0;
    values.forEach((v, i) => {
      if (!seen.has(v)) {
        seen.add(v);
        maxIdx = i;
      }
    });
    return { start: 0, end: maxIdx, caption: `${seen.size} distinct values · Output: ${exp}` };
  }
  if (p.id === 102) {
    // Peak Frequency: highlight range containing the maximum frequency
    const freq = new Map();
    for (const v of values) freq.set(v, (freq.get(v) || 0) + 1);
    const best = [...freq.entries()].sort((a, b) => b[1] - a[1])[0];
    return { start: 0, end: Math.max(0, n - 1), caption: `Value ${best?.[0]} occurs ${best?.[1]}× · Output: ${exp}` };
  }
  if (p.id === 104) {
    // Balance Point: highlight the pivot index where left sum == right sum
    const idx = Number(exp);
    if (!Number.isNaN(idx) && idx >= 0 && idx < n) {
      const left = values.slice(0, idx).reduce((a, b) => a + b, 0);
      return { start: idx, end: idx, caption: `Pivot idx ${idx} · Left ${left} = Right ${left}` };
    }
  }
  if (p.id === 103) {
    // Longest Rising Run: highlight the actual longest strictly increasing run
    let bestS = 0, bestE = 0, curS = 0;
    for (let i = 1; i < n; i++) {
      if (values[i] > values[i - 1]) {
        if (i - curS > bestE - bestS) {
          bestS = curS;
          bestE = i;
        }
      } else curS = i;
    }
    return { start: bestS, end: bestE, caption: `Indices ${bestS}–${bestE} · Output: ${exp}` };
  }
  if (p.id === 105) {
    // Zero Sum Windows: find a zero-sum contiguous segment
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let j = i; j < n; j++) {
        s += values[j];
        if (s === 0) return { start: i, end: j, caption: `Indices ${i}–${j} sum 0 · Output: ${exp}` };
      }
    }
  }
  if (p.id === 107) {
    // Any Peak: highlight a peak element
    const maxV = Math.max(...values);
    const k = values.indexOf(maxV);
    return { start: k, end: k, caption: `Peak idx ${k} (${maxV}) · Output: ${exp}` };
  }
  if (p.id === 108) {
    // Best Stretch: Kadane segment
    let best = -Infinity, bs = 0, be = 0, cur = 0, cs = 0;
    for (let i = 0; i < n; i++) {
      if (cur <= 0) {
        cur = values[i];
        cs = i;
      } else cur += values[i];
      if (cur > best) {
        best = cur;
        bs = cs;
        be = i;
      }
    }
    return { start: bs, end: be, caption: `Indices ${bs}–${be} · Max sum: ${exp}` };
  }
  const end = Math.min(n - 1, Math.max(0, Math.min(3, n - 1)));
  return { start: 0, end, caption: `Indices 0–${end} · Output: ${exp}` };
}

export function sampleVisualizer(p, sampleIdx = 0, showLoadBtn = true) {
  const sample = p?.examples?.[sampleIdx];
  if (!sample) return "";
  const lines = sample.input.trim().split(/\r?\n/);
  const values = (lines[1] || lines[0] || "").trim().split(/\s+/).map(Number).filter((x) => !Number.isNaN(x));
  const showCells = values.length > 0 && values.length <= 10;
  const hl = showCells ? sampleHighlight(p, values) : null;
  const spanCols = hl ? hl.end - hl.start + 1 : 1;
  return `
    <div class="card card-sm">
      <div class="row-between">
        <div>
          <h3 class="headline-sm">Explained sample ${sampleIdx + 1}</h3>
          <p class="body-sm muted">
            ${values.length ? `Input length <span class="mono">${values.length}</span> · ` : ""}Output <span class="mono"><strong>${esc(sample.expected)}</strong></span>
          </p>
        </div>
        ${showLoadBtn ? `<button type="button" class="btn btn-sm btn-cobalt-soft" data-action="load-sample" data-problem="${p.id}" data-sample="${sampleIdx}">${icon("science", "icon-sm")}<span>Load in Tests</span></button>` : ""}
      </div>
      ${
        showCells
          ? `<div class="sample-strip" role="img" aria-label="Sample values ${esc(values.join(", "))} yielding ${esc(sample.expected)}">
              <div class="sample-cells" style="grid-template-columns: repeat(${values.length}, minmax(0, 1fr));">
                ${values
                  .map(
                    (v, i) => `
                  <div class="sample-cell">
                    <span class="sample-idx">${i}</span>
                    <div class="sample-val ${i >= hl.start && i <= hl.end ? "highlight" : ""}">${esc(v)}</div>
                  </div>`,
                  )
                  .join("")}
              </div>
              <div class="sample-cells" style="grid-template-columns: repeat(${values.length}, minmax(0, 1fr));">
                <div style="grid-column: ${hl.start + 1} / span ${spanCols}; display:flex; flex-direction:column; align-items:center;">
                  <div class="sample-bracket-bar"></div>
                </div>
              </div>
              <div style="display:flex; justify-content:center;">
                <span class="sample-bracket-caption">${esc(hl.caption)}</span>
              </div>
            </div>`
          : `<pre>${esc(sample.input)}\n→ ${esc(sample.expected)}</pre>`
      }
      <p class="body-sm muted">${esc(sample.why)}</p>
    </div>`;
}

export function brandMark(large = false, href = "/") {
  return `<a href="${href}" data-nav class="brand-mark ${large ? "brand-mark-lg" : ""}"><span>Code it</span><span class="brand-cursor" aria-hidden="true"></span></a>`;
}

export function welcomeHeader(state) {
  const isStaff = state.user && state.user.role !== "student";
  return `
    <header class="topbar topbar-lg">
      ${brandMark(true, "/")}
      <div class="topbar-right">
        <a href="/problems" data-nav class="nav-link desktop-only">Browse problems</a>
        ${isStaff ? `<a href="/staff/queue" data-nav class="nav-link desktop-only">Staff queue</a>` : ""}
        <a href="/signin" data-nav class="btn btn-sm">Sign in</a>
        <a href="/register" data-nav class="btn btn-sm btn-primary desktop-only">Create account</a>
      </div>
    </header>`;
}

export function appHeader(state, activeSection, extraRight = "") {
  const u = state.user;
  const unread = state.unreadCount || 0;
  const isStaff = u && u.role !== "student";
  const items = [
    ["practice", "/home", "Practice"],
    ["problems", "/problems", "Problems"],
    ["progress", "/progress", "Progress"],
    ["contests", "/contests", "Contests"],
    ["contribute", "/contribute", "Contribute"],
  ];
  return `
    <header class="topbar">
      <div class="topbar-group">
        ${brandMark(false, u ? "/home" : "/")}
        <nav aria-label="Primary" class="primary-nav">
          ${items
            .map(
              ([key, href, label]) =>
                `<a href="${href}" data-nav class="nav-link ${activeSection === key ? "active" : ""}" ${activeSection === key ? 'aria-current="page"' : ""}>${label}</a>`,
            )
            .join("")}
        </nav>
      </div>
      <div class="topbar-right">
        ${extraRight}
        ${isStaff ? `<a href="/staff/queue" data-nav class="staff-pill desktop-only">${icon("shield", "icon-sm")}<span>${u.role === "admin" ? "Admin" : "Reviewer"}</span></a>` : ""}
        ${
          u
            ? `<a href="/notifications" data-nav class="icon-btn" aria-label="Notifications${unread ? `, ${unread} unread` : ""}">
                ${icon("bell")}
                ${unread ? `<span class="notif-count">${unread > 99 ? "99+" : unread}</span>` : ""}
              </a>
              <a href="/account" data-nav class="avatar-pill" aria-label="Account settings for ${esc(u.fullName || u.name)}">
                <span class="avatar-circle">${esc(initials(u))}</span>
                <span class="desktop-only">${esc(u.fullName || u.name)}</span>
              </a>`
            : `<a href="/signin" data-nav class="btn btn-sm">Sign in</a>
               <a href="/register" data-nav class="btn btn-sm btn-primary desktop-only">Create account</a>`
        }
      </div>
    </header>`;
}

export function mobileNav(activeSection) {
  const items = [
    ["practice", "/home", "Practice", "edit_note"],
    ["problems", "/problems", "Problems", "list_alt"],
    ["progress", "/progress", "Progress", "insights"],
    ["contests", "/contests", "Contests", "flag"],
    ["contribute", "/contribute", "Contribute", "add_circle"],
  ];
  return `
    <nav aria-label="Mobile navigation" class="mobile-nav">
      ${items
        .map(
          ([key, href, label, ic]) =>
            `<a href="${href}" data-nav class="${activeSection === key ? "active" : ""}" ${activeSection === key ? 'aria-current="page"' : ""}>
              ${icon(ic)}
              <span>${label}</span>
            </a>`,
        )
        .join("")}
    </nav>`;
}

export function backHeader(href, label, rightHtml = "") {
  return `
    <header class="topbar">
      <a href="${href}" data-nav class="row" style="gap:8px; font-weight:600; font-size:15px;">
        ${icon("arrow_back")}
        <span>${esc(label)}</span>
      </a>
      <div class="topbar-right">${rightHtml}</div>
    </header>`;
}

export function staffHeader(state, activeTab) {
  const tabs = [
    ["queue", "/staff/queue", "Queue"],
    ["publication", "/staff/publication", "Publication"],
    ["admin", "/staff/admin", "Admin"],
    ["judge", "/staff/judge", "Judge"],
  ];
  return `
    <header class="topbar">
      <div class="topbar-group">
        ${brandMark(false, "/home")}
        <span class="staff-badge-dark desktop-only">${state.user?.role === "admin" ? "Admin Console" : "Reviewer Console"}</span>
        <nav aria-label="Staff" class="primary-nav">
          ${tabs
            .map(
              ([key, href, label]) =>
                `<a href="${href}" data-nav class="nav-link ${activeTab === key ? "active" : ""}" ${activeTab === key ? 'aria-current="page"' : ""}>${label}</a>`,
            )
            .join("")}
        </nav>
      </div>
      <div class="topbar-right">
        <a href="/home" data-nav class="link label-md">Exit to Student view</a>
      </div>
    </header>`;
}

export function staffMobileNav(activeTab) {
  const items = [
    ["queue", "/staff/queue", "Queue", "fact_check"],
    ["publication", "/staff/publication", "Versions", "history"],
    ["admin", "/staff/admin", "Admin", "shield"],
    ["judge", "/staff/judge", "Judge", "terminal"],
  ];
  return `
    <nav aria-label="Staff navigation" class="mobile-nav">
      ${items
        .map(
          ([key, href, label, ic]) =>
            `<a href="${href}" data-nav class="${activeTab === key ? "active" : ""}">
              ${icon(ic)}
              <span>${label}</span>
            </a>`,
        )
        .join("")}
    </nav>`;
}
