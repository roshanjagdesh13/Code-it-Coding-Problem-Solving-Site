# Code It

**12 language runtimes checked at startup**<br>
A Docker worker runs student submissions separately from the coding workspace. Reviewers can review submissions in private queues.

![Code it welcome screen](docs/code-it-portfolio.png)

## Start locally

Use Node.js 24 with npm, Linux Docker Engine and Chrome for browser tests. On Windows install Docker Engine inside the Ubuntu WSL2 distribution. Run commands from the repository root. The web process does not require Docker access. The worker account requires Docker access. Do not expose Docker to the browser or run the web process as root.

```sh
npm ci
npm run build
docker build -t codeit:1 judge
npm start
```

On Windows replace the Docker command with `wsl -d Ubuntu -- docker build -t codeit:1 judge`. In another terminal run `npm run worker`. Wait for the probe list, then open [Code it](http://127.0.0.1:3030). If the editor was already open, reopen the problem after probes finish. Use the same environment and working directory in both terminals. Restart both after configuration changes.

The optional .env file follows .env.example. The default development database is .private/codeit.sqlite. Set DATA_DIR outside any synced project directory before collecting real data. SQLite applies database/001_initial_schema.sql, database/002_recovery_and_evidence_tokens.sql, and database/003_practice_contests.sql and inserts eight original practice problems and the five initial companies on first use. No sample users, results or evidence are seeded. Use HTTPS and NODE_ENV=production for secure cookies when hosted. Restrict filesystem access, connections and backups. This local implementation has not been certified for hostile multi-tenant deployment.

Register a student account. An operator can run `node --env-file-if-exists=.env backend/set-user-role.mjs USERNAME reviewer` or substitute admin or student. Refresh after role changes. A different account must review your submissions.

## Practice contests

Sign in and choose **Contests**. An admin creates a timed practice event from 1–8 existing problems and specifies the start and end in their local time. The server uses its own clock. Each signed-in user must explicitly join and agree to share only a fresh random contest alias and score; ordinary practice history and code remain private. Select the contest on the existing submission confirmation form to count an attempt. Sample runs and submissions outside the contest do not count.

Each distinct passed problem with cleared integrity and matching pinned problem version earns 100 points once. Equal scores share rank. The dashboard refreshes on demand. Results remain provisional even after the contest closes because the existing review process and test-case rejudging may change results. If an underlying problem version changes, that problem loses eligibility rather than mixing versions. Limits: 200 participants, 100 attempts per participant per contest, 20 simultaneously open contest memberships per account, maximum 30 days per contest; most recent 100 events shown, joined open events prioritized. The new schema migrates existing SQLite data in place, without seeding participants, scores or submissions.

This is local educational practice, not a proctored competition, prize system or independently certified anti-cheating service. Alias/score rows persist for the contest. Contest deletion/withdrawal, scheduled invitations, global leaderboards, challenges/Innovation Lab, gamification and realtime collaboration remain out of this increment. No public multi-tenant deployment or physical device certification is claimed.

## Account recovery

Request recovery at /recover using a username or email. A trusted operator can list pending requests with `node --env-file-if-exists=.env backend/account-recovery.mjs`. Requests expire after 24 hours. Verify the account owner independently before running `node --env-file-if-exists=.env backend/account-recovery.mjs USERNAME` in a private terminal. Give the resulting single-use token directly to that owner through a verified private channel. Avoid terminal recording. This installation does not send email. Tokens expire after 15 minutes. A successful reset revokes existing sessions.

## Verification

- `npm run lint`, `npm run check` and `npm run build` check active source, selected JavaScript modules with TypeScript and the browser production bundle.
- `npm test` uses a temporary .test-* database, ports 3491, 3492 and 3494 and development-only accounts and synthetic proof fixtures.
- With Docker running, set REAL_JUDGE=1 before npm test to include full judge scenarios. Run `node tests/judge-limits.mjs` separately to check isolation and limits. Run `node tests/worker-recovery.mjs` for queued worker recovery with Docker. The real-judge suite includes a contest submission through the existing Docker worker and duplicate-credit regression. Local contest API and browser tests use explicitly synthetic worker verdict fixtures; they do not substitute for real execution.
- `npm run browser` starts an isolated server on ports 3493 and 3495 and checks desktop and mobile Chrome. It captures a clean welcome example before adding simulated worker data for layout tests. Leave BASE unset. Captures go to ignored tests/.shots/. Install the matching Chromium with npx playwright install chromium, or set BROWSER_CHANNEL=chrome for a locally installed Chrome.
- The [delivery checklist](docs/verification-checklist.md) records actual results and gaps.

## Judge and reviews

See [operations](docs/operations-guide.md) for runtime quotas, judging, quality rubric, integrity limitations, appeals, moderation, privacy and retention. The trusted judge/languages.json registry contains language name, version command, compiler command, run command and an echo program. To add a runtime install it in judge/Dockerfile, update the trusted registry and rebuild the image. Only successful input/output probes appear in the editor. The verified version list is in docs/verification-checklist.md.

The active backend uses Express, Node SQLite and role-checked sessions. The original unfinished TypeScript/Prisma prototype, old design docs and its package configuration are historical material. They are not a second API or part of the active build. The supplied source snapshot is preserved in local Git at a6b268b. Existing PostgreSQL databases are not modified or imported.
