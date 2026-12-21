import { discover, registry, execute } from "./docker-runner.mjs";
import { all, get, put, atomic } from "../backend/database.mjs";
import { valid } from "../backend/problem-catalog.mjs";
import { integrity } from "../backend/submission-checks.mjs";
import { setTimeout as sleep } from "node:timers/promises";
let languages = [];
const heartbeat = () => put("worker", { id: 1, languages, time: Date.now() });
async function refresh() {
  languages = await discover();
  heartbeat();
  console.log(languages);
}
await refresh();
setInterval(heartbeat, 5000);
setInterval(() => {
  if (!languages.length) refresh();
}, 120000);
async function judge(j) {
  const p = get("problem", j.problem),
    lang = registry.find((l) => l[0] === j.lang);
  if (!languages.some((l) => l.name === j.lang)) throw Error("Offline");
  const cases = j.run
    ? j.input
      ? [{ input: j.input }]
      : p.examples
    : [...p.examples, ...p.tests];
  let results = [],
    verdict = "Passed";
  for (const t of cases) {
    const r = await execute(lang, j.code, t.input + "\n");
    if (r.verdict === "Infrastructure failure") throw Error("Offline");
    verdict = r.verdict;
    if (
      verdict === "Passed" &&
      t.expected !== undefined &&
      !valid(p, t.input, r.out, t.expected)
    )
      verdict = "Wrong answer";
    if (j.run || p.examples.includes(t)) results.push({ ...r, verdict });
    if (!j.run && verdict !== "Passed") break;
  }
  atomic(() => {
    const current = get("job", j.id);
    if (get("problem", j.problem).version !== p.version) return;
    put("job", { ...current, results, verdict, version: p.version, retry: 0 });
  });
}
for (;;) {
  const jobs = all("job").reverse();
  for (const j of jobs.filter(
    (j) => j.integrity === "Pending" && !(j.nextCheck > Date.now()),
  )) {
    atomic(() => {
      const current = get("job", j.id);
      if (current.integrity !== "Pending") return;
      try {
        Object.assign(current, integrity(current));
      } catch {
        current.nextCheck = Date.now() + 5000;
      }
      put("job", current);
    });
  }
  const next = jobs.find(
    (j) =>
      ["Queued", "Infrastructure failure"].includes(j.verdict) &&
      !(j.retry > Date.now()),
  );
  if (!next) {
    await sleep(450);
    continue;
  }
  try {
    await judge(next);
  } catch {
    atomic(() =>
      put("job", {
        ...get("job", next.id),
        verdict: "Infrastructure failure",
        retry: Date.now() + 15000,
      }),
    );
  }
}
