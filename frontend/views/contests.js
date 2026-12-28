import { appHeader, mobileNav, esc } from "../ui.js";
const date = value => new Date(value).toLocaleString();
const windowLabel = c => `${esc(date(c.starts))} – ${esc(date(c.ends))} (your local time)`;
export function renderContests(state) {
  const contests = state.contests || [];
  const admin = state.user?.role === "admin";
  return `${appHeader(state,"contests")}
    <main class="page page-md">
      <section class="stack-sm"><h1 class="headline-lg">Practice contests</h1>
      <p class="body-md muted">Time-boxed practice using existing problems, not proctored competitions. Up to 100 recent contests are shown, with joined open contests first. Join voluntarily; your public-in-app standing uses a new random alias for each contest.</p></section>
      ${admin ? `<section class="card"><h2 class="headline-sm">Create a contest</h2>
        <form id="create-contest" class="stack">
          <label class="field"><span class="field-label">Contest title</span><input name="title" required minlength="3" maxlength="80"></label>
          <label class="field"><span class="field-label">Start (your local time)</span><input type="datetime-local" name="starts" required></label>
          <label class="field"><span class="field-label">End (your local time)</span><input type="datetime-local" name="ends" required></label>
          <fieldset class="stack-sm"><legend>Select 1–8 existing problems</legend>
            ${state.problems.map(p=>`<label class="check-row"><input type="checkbox" name="problem" value="${p.id}"> <span>${esc(p.title)} · v${p.version}</span></label>`).join("")}
          </fieldset><p id="contest-error" class="error-inline hidden" role="alert"></p>
          <button class="btn btn-primary self-start" type="submit">Create contest</button>
        </form></section>` : ""}
      <section class="stack-sm"><h2 class="headline-sm">Recent contests</h2>
      ${contests.length ? contests.map(c=>`<article class="card"><div class="row-between"><h3 class="headline-sm wrap">${esc(c.title)}</h3><span class="badge badge-neutral">${esc(c.phase)}</span></div><p class="body-sm muted">${windowLabel(c)}</p><p>${c.problems.length} problems · ${c.entries}/${c.maximumEntries} participants${c.alias ? " · Joined" : ""}</p><a class="btn self-start" href="/contests/${c.id}" data-nav>View contest</a></article>`).join("") : `<div class="card card-low"><p>No contests yet. An admin can create one.</p></div>`}
      </section>
    </main>${mobileNav("contests")}`;
}
export function renderContest(state,c) {
  return `${appHeader(state,"contests")}
    <main class="page page-md">
      <a href="/contests" class="link" data-nav>← All contests</a>
      <section class="card"><div class="row-between"><h1 class="headline-lg wrap">${esc(c.title)}</h1><span class="badge badge-neutral">${esc(c.phase)}</span></div>
        <p class="body-sm muted">${windowLabel(c)}</p>
        <p>${c.entries}/${c.maximumEntries} participants. ${esc(c.scoreRule)}</p>
        <p class="body-sm muted">Scores remain provisional, including after closing, because integrity reviews and rejudging can change accepted results. Modified problem versions lose contest eligibility. No code, names or private account details are published.</p>
        ${c.alias ? `<p>Your contest alias: <strong>${esc(c.alias)}</strong></p>` : c.phase==="Open" ? `<form id="join-contest" class="stack-sm"><label class="check-row"><input name="consent" type="checkbox" required> <span>I agree to show my random alias and score to other signed-in users for this contest.</span></label><p id="contest-error" class="error-inline hidden" role="alert"></p><button type="submit" class="btn btn-primary self-start">Join contest</button></form>` : `<p>Joining is available during the contest window.</p>`}
      </section>
      <section class="card"><h2 class="headline-sm">Problems</h2>
        <p class="body-sm muted">Select this contest explicitly on the existing submission confirmation form after joining. Ordinary practice and sample runs do not count.</p>
        ${c.problems.map(p=>`<div class="row-between"><span class="wrap">${esc(p.title)} · v${p.version}${!p.available ? " (version changed; excluded)" : ""}</span>${p.available && c.phase==="Open" && c.alias ? `<a href="/workspace/${p.id}" data-nav class="btn btn-sm" aria-label="Solve ${esc(p.title)}">Solve</a>` : ""}</div>`).join("")}
      </section>
      <section class="card"><div class="row-between"><h2 class="headline-sm">Leaderboard</h2><a class="btn btn-sm" href="/contests/${c.id}" data-nav>Refresh scores</a></div>
        ${c.standings.length ? `<div style="overflow-x:auto"><table class="contest-table"><caption class="body-sm muted">Provisional standings</caption><thead><tr><th scope="col">Rank</th><th scope="col">Alias</th><th scope="col">Solved</th><th scope="col">Points</th></tr></thead><tbody>${c.standings.map(r=>`<tr><td>${r.rank}</td><th scope="row">${esc(r.alias)}${r.mine?" (you)":""}</th><td>${r.solved}</td><td>${r.score}</td></tr>`).join("")}</tbody></table></div>` : "<p>No participants yet.</p>"}
      </section>
    </main>${mobileNav("contests")}`;
}
