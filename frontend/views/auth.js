import { icon } from "../icons.js";
import {
  esc,
  brandMark,
  welcomeHeader,
  sampleVisualizer,
  diffBadge,
  pTitle,
} from "../ui.js";

// Screen 01 · Welcome (Desktop & Mobile)
export function renderWelcome(state) {
  const problems = state.problems || [];
  const featured = problems.find((p) => p.id === 104) || problems[0];
  const langLabel = state.languages?.[0]
    ? `${state.languages[0].name} · ${state.languages[0].version.split(" ").slice(0, 2).join(" ")}`
    : "Judge offline · Drafts saved locally";
  return `
    ${welcomeHeader(state)}
    <main class="welcome-grid">
      <div class="col-6 stack-lg">
        <div class="problem-meta-strip">
          <span>${problems.length} published problems · Verified exam &amp; interview archive</span>
        </div>
        <h1 class="display-lg">One problem. Your approach.</h1>
        <p class="body-lg muted" style="max-width:52ch;">
          Solve algorithmic problems your own way in a calm notebook and deep-pine editor. Earn full credit for any original solution within limits, learn from fair rubrics, and contribute verified material.
        </p>
        <div class="row">
          <a href="${featured ? `/workspace/${featured.id}` : "/problems"}" data-nav class="btn btn-lg btn-primary">
            ${icon("play")}
            <span>${featured ? `Try #${featured.id}` : "Start practicing"}</span>
          </a>
          <a href="/problems" data-nav class="btn btn-lg">Browse problems</a>
        </div>
        <div class="card card-low card-sm" style="flex-direction:row; align-items:flex-start; gap:12px;">
          <span class="text-primary" style="margin-top:2px;">${icon("shield")}</span>
          <p class="body-sm muted">
            <strong style="color:var(--on-surface);">Original-work rule:</strong> Write your own code. External editors are welcome, AI-generated submissions are prohibited, and we never score authorship from writing style alone.
          </p>
        </div>
      </div>

      <div class="col-6">
        ${
          featured
            ? `<div class="card card-lg">
                <div class="row-between" style="padding-bottom:14px; border-bottom:1px solid var(--outline-variant);">
                  <div>
                    <div class="mono-sm muted">#${featured.id} · ${esc(featured.topic)}</div>
                    <h2 class="headline-md mt-xs">${esc(featured.title)}</h2>
                  </div>
                  ${diffBadge(featured.difficulty)}
                </div>
                <p class="body-md">${esc(featured.statement)}</p>
                ${sampleVisualizer(featured, 0, true)}
                <div class="sample-editor-bar">
                  <span class="truncate">${esc(langLabel)}</span>
                  <a href="/workspace/${featured.id}" data-nav>Open in editor →</a>
                </div>
              </div>`
            : `<div class="card card-lg"><p class="muted">No published problems yet.</p></div>`
        }
      </div>
    </main>`;
}

// Screen 02 · Create Account (Desktop & Mobile)
export function renderRegister() {
  return `
    <header class="topbar topbar-lg">
      ${brandMark(true, "/")}
      <a href="/signin" data-nav class="link label-lg">Already have an account? Sign in</a>
    </header>
    <main class="page-auth">
      <div class="card card-lg auth-card">
        <div class="stack-sm">
          <h1 class="headline-lg">Create account</h1>
          <p class="body-md muted">
            Save drafts per language, track unique solves, and submit verified exam or interview appearances.
          </p>
        </div>
        <div id="register-banner" class="hidden card card-success card-sm">
          <div class="row" style="gap:8px;">
            ${icon("mail_check")}
            <span class="label-md">Account created</span>
          </div>
          <p class="body-sm">Your local session is active. Continue directly to Practice home.</p>
          <a href="/home" data-nav class="link self-start" style="color:var(--on-success-container); text-decoration:underline;">Continue to Practice home →</a>
        </div>
        <form id="register-form" class="stack">
          <label class="field">
            <span class="field-label">Full name (display)</span>
            <input type="text" name="fullName" placeholder="Alex Rivera" autocomplete="name" required />
          </label>
          <label class="field">
            <span class="field-label">Username</span>
            <input type="text" name="name" placeholder="alex_rivera" pattern="[a-zA-Z0-9_-]{3,30}" autocomplete="username" required />
            <span class="field-hint">3–30 letters, numbers, underscores or hyphens.</span>
          </label>
          <label class="field">
            <span class="field-label">Email <span class="muted">(optional on local instances)</span></span>
            <input type="email" name="email" placeholder="alex@university.edu" autocomplete="email" />
            <span class="field-hint">Use your email or username to sign in.</span>
          </label>
          <label class="field">
            <span class="field-label">Password</span>
            <input type="password" name="password" minlength="10" maxlength="128" autocomplete="new-password" required />
            <div class="row" style="gap:14px; margin-top:4px;">
              <span id="pw-rule-len" class="row body-sm muted" style="gap:5px;">${icon("check_circle", "icon-sm")}10+ characters</span>
              <span id="pw-rule-max" class="row body-sm text-success" style="gap:5px;">${icon("check_circle", "icon-sm")}Private scrypt hash</span>
            </div>
          </label>
          <p id="register-error" class="error-inline hidden" role="alert"></p>
          <div class="row-between mt-xs">
            <a href="/" data-nav class="btn">Cancel</a>
            <button type="submit" class="btn btn-primary">Create account</button>
          </div>
        </form>
      </div>
    </main>`;
}

// Screen 03 · Sign In (Desktop & Mobile)
export function renderSignIn(state, prefs, params) {
  const resumeProblem = prefs.problem && state.problems?.find((p) => p.id === prefs.problem);
  const nextHref = params?.get("next") || "";
  return `
    <header class="topbar topbar-lg">
      ${brandMark(true, "/")}
      <a href="/register" data-nav class="link label-lg">Create account</a>
    </header>
    <main class="page-auth">
      <div class="card card-lg auth-card auth-card-sm">
        <div class="stack-sm">
          <h1 class="headline-lg">Sign in</h1>
          <p class="body-md muted">
            ${
              resumeProblem
                ? `Return directly to your <span class="mono">${esc(pTitle(resumeProblem))}</span> draft.`
                : "Sign in with your username or email to resume drafts and progress."
            }
          </p>
        </div>
        <div id="signin-error" class="hidden card card-error card-sm" role="alert">
          <div class="row" style="gap:8px; align-items:flex-start;">
            ${icon("error")}
            <div class="stack-sm">
              <span class="label-md" id="signin-error-title">Incorrect username or password</span>
              <p class="body-sm">Check your credentials or <a href="/recover" data-nav class="link" style="color:var(--on-error-container); text-decoration:underline;">recover your password</a>.</p>
            </div>
          </div>
        </div>
        <form id="signin-form" class="stack" data-next="${esc(nextHref)}">
          <label class="field">
            <span class="field-label">Username or email</span>
            <input type="text" name="name" autocomplete="username" placeholder="username or email" required />
          </label>
          <label class="field">
            <div class="row-between">
              <span class="field-label">Password</span>
              <a href="/recover" data-nav class="link label-sm">Forgot password?</a>
            </div>
            <input type="password" name="password" minlength="10" autocomplete="current-password" required />
          </label>
          <button type="submit" class="btn btn-primary btn-block mt-xs">
            ${resumeProblem ? `Sign in &amp; return to #${resumeProblem.id}` : "Sign in"}
          </button>
        </form>
      </div>
    </main>`;
}

// Screen 04 · Password Recovery (Desktop & Mobile)
export function renderRecover() {
  return `
    <header class="topbar topbar-lg">
      ${brandMark(true, "/")}
      <a href="/signin" data-nav class="link label-lg">Back to Sign in</a>
    </header>
    <main class="page page-md">
      <div class="stack-sm">
        <h1 class="headline-lg">Password recovery</h1>
        <p class="body-md muted">Request a 15-minute recovery token or complete a reset with an issued token.</p>
      </div>
      <div class="grid-2">
        <section class="card">
          <span class="mono-sm text-primary">1 · Request recovery token</span>
          <form id="recover-request-form" class="stack">
            <label class="field">
              <span class="field-label">Username or account email</span>
              <input type="text" name="identifier" placeholder="you@university.edu" required />
            </label>
            <button type="submit" class="btn btn-primary self-start">Request a token</button>
          </form>
          <div id="recover-sent" class="hidden card card-success card-sm">
            <span class="mono-sm">2 · Request processed</span>
            <p id="recover-sent-msg" class="body-sm"></p>
          </div>
        </section>

        <section class="card">
          <span class="mono-sm text-primary">3 · Set new password</span>
          <form id="recover-reset-form" class="stack">
            <label class="field">
              <span class="field-label">Recovery token</span>
              <input type="text" name="token" placeholder="Paste issued 48-character token" minlength="16" required />
            </label>
            <label class="field">
              <span class="field-label">New password (10+ characters)</span>
              <input type="password" name="password" minlength="10" required />
            </label>
            <p id="recover-reset-err" class="error-inline hidden" role="alert"></p>
            <div id="recover-reset-ok" class="hidden card card-success card-sm">
              <p class="body-sm">Password updated and prior sessions cleared. <a href="/signin" data-nav style="text-decoration:underline; font-weight:600;">Sign in →</a></p>
            </div>
            <button type="submit" class="btn btn-primary self-start">Update password</button>
          </form>
        </section>
      </div>
      <section class="card card-warning card-sm">
        <span class="mono-sm">4 · Self-hosted notice &amp; expired tokens</span>
        <p class="body-sm">
          Recovery tokens expire after 15 minutes and can only be used once. Your site operator verifies your identity and gives you a token privately.
        </p>
      </section>
    </main>`;
}
