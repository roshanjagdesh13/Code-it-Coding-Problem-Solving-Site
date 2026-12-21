# Code it operations

## Practice and adjudication

Register with a unique username and a password of at least ten characters. Practice filters, open problem, language, drafts and attempts follow the account. Ctrl+Enter runs samples or custom stdin. The language list is empty until the judge completes probes. Write a complete program reading standard input and printing the answer. Java uses Main. Run does not earn credit. Submit requires an original-work declaration and reasoning. The server ignores custom input when grading. Sample outputs and diagnostics are returned. Only a verdict is returned for private cases.

The suite stops at the first failing case. Every test starts in a fresh container. Limits per case are 3 seconds execution, 30 seconds compile (120 seconds for Go), 384 MiB memory including compiler, one CPU, 48 tasks, 128 MiB work plus 96 MiB temporary storage, 64 KiB combined output. The root filesystem is read-only. No application environment, host directories, Docker socket, tests or reference answers are passed. Network is disabled. A host safety timeout protects against worker failures. Container isolation shares a kernel. Use a dedicated disposable Linux host for untrusted public workloads. No external security assessment has been performed.

The worker repeatedly reads durable queued jobs. An infrastructure failure is retried after 15 seconds. Restarting the worker resumes outstanding work. Only a current, passing, integrity-cleared submission contributes to the set of solved problem IDs. Resubmission creates a new attempt. New test versions requeue existing submissions. A worker heartbeat expires after 20 seconds. Operate a single worker per database.

## Reviewer rubric

Reviewers select a documented approach only when it fits the submitted code. Each approach has a separate 100-point scale relative to its own time and space targets. These are algorithmic bounds, not measured timing records. Read the code, the explanation and edge-case results. Compare growth at the stated constraints. Account for interpreter startup, garbage collection, integer widths and standard library overhead. Never infer quality from one wall-clock observation. Leave uncertain approaches unclassified until a defensible benchmark is available.

Award 0–25 integer points in each dimension. Add the four values with a floor of one. For each of the five criteria in a row, give 0 for absent, 1 for minimal, 2 for partial, 3 for adequate, 4 for strong and 5 for meeting the full approach target.

| Dimension | Five criteria |
|---|---|
| Time | Growth relative to approach, repeated scans, avoidable conversions, termination, worst-case behavior |
| Memory | Space bound, lifetime, copy avoidance, stack safety, appropriate representation |
| Clarity | Names, organization, visible invariants, consistent control flow, explanation |
| Edges | Smallest input, largest input, ties, extreme values, problem-specific adversarial shape |

Record the rationale and a short suggestion with no code or solution recipe. Quality never changes correctness or authorship. Before acceptance, restrict communications to diagnostics, approved hints and integrity questions. After acceptance, the student's history shows feedback and any completed grade.

## Authorship

The built-in check needs no API key. It compares normalized token sets of substantive programs across different accounts on the same problem and language. There is no shared starter code. The disclosure check looks for explicit indications of generated work in the program or explanation. There is no paste tracking, keystroke recording or line-percentage estimate. Short programs, paraphrases and undisclosed generation can evade these checks. Common solutions and quotations can trigger review. Similarity is a copying concern only. No automatic flag constitutes proof of AI generation.

Review the evidence privately. Ask the student for an independent explanation or trace using the appeal workflow. Record reasons for clearance or confirmed AI/copying. Require corroboration for an adverse decision, regardless of provider. Appeal reopens review. Clearance restores credit on a passing result. A failed checker leaves integrity pending and retries. Set CHECK_PAUSE_FILE to a file path for drills. Creating the file pauses new checks and removing it allows recovery. Run this drill only on a test database.

## Moderation

Contribution Center receipts serve as in-app notifications. The three contribution forms enter the same restricted queue. Authors cannot adjudicate their own work. Investigate reports and record a resolution. For changes requested, submit a revised receipt referring to the old number. Review duplicates against the catalog and pending items. Matching uses normalized titles, synonym and word overlap and common sample pairs. It cannot detect every semantic rewrite. Reviewers are responsible for final comparison. Merge into the approved receipt number. Never include private evidence, identities, private solution details or hidden cases in a public field or reviewer message.

Problem submissions use JSON arrays. Each example has string fields input, expected and why. Each test has input and expected. Include boundary, hidden and large cases. Reviewers must independently verify constraints, statement, outputs, coverage and approaches before approving. Built-in test additions are checked against the server oracle and existing suite. Community problem validation is manual. Version changes archive the previous problem and start rejudging.

For exams check institution, course, type, term, question, instructor signature, stamp and match. Use the same canonical institution and event key for every confirmation of the same paper and question. Include term in that key. For interviews independently check redacted first-round proof and permitted question description. Reuse the event key only for the same interview. Administrators can add approved companies and aliases and normalize institutions. Counts are unique events and distinct account/event pairs, not verified real-world identities. Use revocation or withdrawal to correct records.

Inspect uploads only in a protected environment. Evidence is limited to 3 MB JPEG, PNG or static PDF up to five pages. Images are decoded and re-encoded. Invalid files and PDFs with detected active elements are rejected before storage. This is not comprehensive malware scanning. Reviewer sessions expire after seven days. Authenticated evidence reads are audited. Evidence expires after 30 days and is purged hourly or on startup, with early deletion on withdrawal, rejection or revocation. Keep database, WAL, logs and backups on private encrypted storage outside sync folders. Apply the same retention policy to backups.
