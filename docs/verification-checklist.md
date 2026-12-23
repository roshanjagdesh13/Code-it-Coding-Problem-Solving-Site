# Code it delivery and verification

Checked boxes indicate implemented paths. The evidence column below describes what was actually exercised. Open boxes identify residual risk or incomplete verification. Reproduce with the root README. No public deployment is claimed.

## 1 · Existing project

- [x] Read the eight sections. Inspected local source, routes, original status, Prisma schemas, Docker and package configuration. No Git directory, running project database, frontend, complete route set or test suite was supplied.
- [x] Confirmed GitHub advertised no refs on authenticated network access. Preserved the original files locally as a6b268b. Moved the incomplete TypeScript scaffold to legacy and retired simulated judging.
- [x] Reused Express, the Code it identity, the problems/submission model and existing repository organization. The active app is root-managed JavaScript with Node SQLite. Legacy design documents describe the old system.

## 2 · Practice

- [x] Eight permanent problems #101–108. Published and filtered totals, text and color difficulty, keyword/number/topic search, topic/difficulty/status filters, next unsolved and saved resume state.
- [x] Statement, constraints, input/output, explained samples, concept hints, CodeMirror, probed language/version selector, sample/custom Run, Submit, separate verdicts and history.
- [x] Per-account/problem/language drafts with server storage and local recovery. Progress groups unique accepted IDs by topic and difficulty with titles, dates and languages.
- [x] Responsive navigation, visible focus, native dialog controls, Ctrl+Enter, queue/error/empty states. Chrome tests passed at 1440×980 and 390×844. Tested search, registration, language switch, saved draft after reload, exam dialog and contribution receipt. Desktop additionally executed custom input. API restart test confirmed authenticated drafts and practice filters.
- [ ] No exhaustive assistive technology audit, physical-device test or browser matrix. Every combination of filters was not exercised.

## 3 · Judge

- [x] Versioned Docker image and configurable trusted registry. A language must report its version and echo 739 through actual stdin/stdout before advertisement. Probes succeeded for the following runtimes.

| Language | Version |
| --- | --- |
| C / C++ | GCC / G++ 14.2.0 |
| Python | 3.12.16 |
| JavaScript | Node.js 22.24.0 |
| Java | OpenJDK 17.0.19 |
| Lua | 5.4.7 |
| Perl | 5.40.4 |
| PHP | 8.4.27 |
| Ruby | 3.4.13 |
| Rust | 1.87.0 |
| Scheme | GNU Guile 3.0.9 |
| Go | 1.24.13, cold compile allowed up to 120 seconds |

- [x] Separate durable worker. Each case receives only source and one input, with a read-only container, no host data or credentials, non-root user, network disabled, resource limits and output cap. Tests checked loopback only, UID 65534, no application directory or Docker socket, 48-task limit and 128 MiB work storage. Observed compilation error, runtime error, timeout, output and memory verdicts. The isolated memory test used 64 MiB to trigger before timeout. At 384 MiB the timeout fired first on this host.
- [x] Versioned boundary, hidden and performance suites, custom peak validator, sample-only diagnostics, infrastructure retry. API tests checked private case omission and alternate peak output.
- [ ] No forced worker crash/restart test during a live job. No exhaustive sandbox audit. Runtimes absent from the registry, including Kotlin, Swift and C#, are unavailable. Full problem grading was tested in Python. Other languages ran probes only. Go cold builds are expensive.

## 4 · Correctness and feedback

- [x] Grading uses expected behavior and resource limits. Set counting, repeated prefix scans and grouped sorted values passed. A reviewer-entered 36/100 remained accepted. A wrong program failed. An acceptance predicate unit check also rejected a wrong answer with a perfect grade.
- [x] Two approach targets per built-in problem, reviewer-selected independent 100-point rubric, four dimensions, rationale, idea-only guidance after credit. Unclassified solutions pass without a fabricated score. See docs/operations-guide.md.
- [ ] Benchmarks are documented algorithmic targets. No empirical best-run database. Classification and point assignment require a reviewer. Free-text reviewer guidance requires editorial oversight.

## 5 · Integrity

- [x] Declaration and explanation enforced on the API. Similarity across accounts, prior flagged code and generation disclosures create private concerns. No hidden keystroke collection, no detector score or automatic accusations. Separate AI and copying outcomes, review history, appeal and restored credit.
- [x] Tested direct API ownership denial, outage file, pending status, recovery, independent credit, explicit AI disclosure, reviewer confirmation, no credit, appeal and clearance. Matching previously confirmed code re-enters review.
- [ ] No reliable identification of undisclosed AI generation or proof of identity. No external model provider. Reviewer decisions require independent supporting evidence. Review history is not a forensic guarantee.

## 6 · Contributions

- [x] Separate problem, test and issue forms with field validation, private receipts, history and in-app decisions. Review supports investigation, changes requested, approval, rejection, merge and resolution. Authors cannot approve themselves.
- [x] Normalized title, synonym/word overlap and example matching across catalog and queue. Tests exercised all three API paths, known duplicate, private pending material, investigation, resolution, incorrect expected output rejection, successful test approval and version bump.
- [x] Built-in test approvals re-evaluate oracle outputs, archive the old version and queue affected submissions. New problems require reviewer-provided approaches and independent verification.
- [ ] Duplicate heuristics miss some paraphrases. Community problem regressions and constraints rely on manual checks. No end-to-end test of publishing a new problem, merging receipts or completing rejudging after a live version change.

## 7 · Verified appearances

- [x] Exam metadata, required evidence and permission, redaction instructions, institution aliases, event keys, reviewer proof and match checks. Five different accounts plus a repeat counted as one appearance and five confirmations. A later term added one and withdrawal removed it.
- [x] Interview allowlist seeded with Meta, Amazon, Apple, Netflix, Google and Facebook alias. Role, period, round, permitted description and proof required. Separate reviewer gates. Unsupported company and missing proof rejected. Verified Facebook appeared under Meta. Revocation corrected the count.
- [x] Private SQLite blobs, file size/type checks, image re-encoding, static PDF restrictions, audit log, authenticated expiring sessions, 30-day expiry and deletion controls. Tested malformed input and cross-account denial with synthetic development images.
- [ ] Files are held privately or rejected. No independent antivirus or dedicated quarantine service. PDF sanitization, scheduled expiry, alias administration and evidence merges have not been exhaustively tested. Reviewers must normalize event keys, confirm real documents and avoid entering private details into public fields.

## 8 · Verification and delivery

- [x] SQLite migration, scrypt credentials, hashed session tokens, protected roles, rate and body limits, example environment, development-only fixtures and setup/operations guides.
- [x] Production esbuild bundle, ESLint and scoped TypeScript check of JavaScript catalog, judge, checks and imported store. No claim of full static typing of browser and server. Test commands and assumptions are in README.md.
- [x] Portfolio screenshot from the running production bundle at docs/code-it-portfolio.png.
- [x] Push dry run targeted main on the supplied GitHub URL. Remote SHA verification is reported separately after commit.
- [ ] Production hosting, HTTPS, live external authentication, a malware scanning provider, large-scale load testing and external security assessment are outside the local verification evidence.

## Current release verification

- [x] Applied both SQLite migrations in temporary databases. Checked direct navigation, email sign-in, operator-issued recovery, token expiry and simultaneous redemption, concurrent registration, preferences, publication and review controls.
- [x] 12 Node tests passed without REAL_JUDGE. Chrome screens passed at 1440 and 390 CSS pixels. Browser test results and worker availability are fixtures for UI checks. The featured screenshot was captured before the worker fixture was added.
- [ ] The runtime table and Docker results above describe prior local checks. WSL access was denied in this session. Rerun the Docker suite, resource tests and queue recovery test on a Docker host before deployment.
- [x] The previous release is published on GitHub main at `99a16b2ef42b40206cf7b2500ef01fbe5cf3c7bd`. New verification candidates require their own hosted results before promotion.
