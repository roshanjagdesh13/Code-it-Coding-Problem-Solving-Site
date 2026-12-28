import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db, get, atomic } from "./database.mjs";
/** @param {unknown} condition @param {string} message @param {number} status @returns {asserts condition} */
function ensure(condition,message,status) {
  if (!condition) throw Object.assign(new Error(message),{status});
}


const positiveId = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const day = 86_400_000;
export const maximumEntries = 200;
const maximumAttempts = 100;
const maximumOpenMemberships = 20;
const createSchema = z.object({
  title: z.string().trim().min(3).max(80),
  starts: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  ends: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  problems: z.array(positiveId).min(1).max(8),
}).strict();

/** @typedef {{id:number,title:string,starts:number,ends:number}} Contest */
const contestRow = row => ({id:Number(row.id),title:String(row.title),starts:Number(row.starts),ends:Number(row.ends)});
/** @param {number} id @returns {Contest|undefined} */
function contest(id) {
  const row=db.prepare("SELECT id,title,starts,ends FROM contests WHERE id=?").get(id);
  return row ? contestRow(row) : undefined;
}
const membership = (id, user) => {
  const row=db.prepare("SELECT alias,joined FROM contest_entries WHERE contest=? AND user=?").get(id,user);
  return row ? {alias:String(row.alias),joined:Number(row.joined)} : undefined;
};
const count = (sql,...args) => Number(db.prepare(sql).get(...args)?.n ?? 0);
const problems = id => db.prepare(
  `SELECT cp.problem AS id, cp.version, cp.title,
    coalesce(json_extract(r.body,'$.version') = cp.version, 0) AS available
   FROM contest_problems cp LEFT JOIN records r ON r.kind='problem' AND r.id=cp.problem
   WHERE cp.contest=? ORDER BY cp.problem`
).all(id).map(row => ({id:Number(row.id),version:Number(row.version),title:String(row.title),available:Boolean(row.available)}));
function describe(row, user, now) {
  const list = problems(row.id);
  const entry = membership(row.id, user);
  const entries = count("SELECT count(*) AS n FROM contest_entries WHERE contest=?",row.id);
  return {
    ...row, problems: list, phase: now < row.starts ? "Upcoming" : now < row.ends ? "Open" : "Closed",
    alias: entry?.alias ?? null, entries, maximumEntries,
  };
}
export function listContests(user, now = Date.now()) {
  return db.prepare(`SELECT c.id,c.title,c.starts,c.ends FROM contests c
    LEFT JOIN contest_entries e ON e.contest=c.id AND e.user=?
    ORDER BY CASE WHEN c.starts<=? AND c.ends>? AND e.user IS NOT NULL THEN 0
      WHEN c.starts<=? AND c.ends>? THEN 1 WHEN c.starts>? THEN 2 ELSE 3 END,
      c.ends DESC,c.id DESC LIMIT 100`)
    .all(user,now,now,now,now,now).map(row => describe(contestRow(row), user, now));
}
export function createContest(actor, input) {
  ensure(actor.role === "admin", "Admin access required", 403);
  const d = createSchema.parse(input);
  ensure(new Set(d.problems).size === d.problems.length, "Choose distinct problems", 400);
  return atomic(() => {
    const now=Date.now(); // after acquiring the write transaction
    ensure(d.starts >= now - 60_000 && d.starts <= now + 365 * day &&
      d.ends > now && d.ends > d.starts && d.ends - d.starts <= 30 * day,
      "Start must be within one year and duration must be positive and at most 30 days", 400);
    const entries = d.problems.map(id => {
      const p = get("problem", id);
      ensure(p && Number.isSafeInteger(p.version), "Unknown problem", 404);
      return p;
    });
    const id = Number(db.prepare("INSERT INTO contests(title,starts,ends,creator) VALUES(?,?,?,?)")
      .run(d.title,d.starts,d.ends,actor.id).lastInsertRowid);
    for (const p of entries) db.prepare("INSERT INTO contest_problems VALUES(?,?,?,?)")
      .run(id,p.id,p.version,p.title);
    return describe({id,title:d.title,starts:d.starts,ends:d.ends},actor.id,now);
  });
}
export function joinContest(user, id) {
  id = positiveId.parse(id);
  return atomic(() => {
    const now=Date.now(); // do not use a pre-lock timestamp at the contest deadline
    const row = contest(id);
    ensure(row, "Contest not found", 404);
    const existing = membership(id,user);
    if (existing) return describe(row,user,now);
    ensure(now >= row.starts && now < row.ends, "Contest is not open", 409);
    ensure(count(`SELECT count(*) AS n FROM contest_entries e JOIN contests c ON c.id=e.contest
      WHERE e.user=? AND c.starts<=? AND c.ends>?`,user,now,now) < maximumOpenMemberships,
      "You have reached the active contest membership limit", 409);
    ensure(count("SELECT count(*) AS n FROM contest_entries WHERE contest=?",id) < maximumEntries, "Contest is full", 409);
    // Random per-contest public alias; does not expose account identifier or name.
    const alias = "Coder-" + randomBytes(8).toString("hex");
    db.prepare("INSERT INTO contest_entries VALUES(?,?,?,?)").run(id,user,alias,now);
    return describe(row,user,now);
  });
}
// Called only inside the same write transaction that creates the job and attempt.
export function authorizeContestJob(user, id, problem, run, now) {
  const row = contest(id);
  ensure(row, "Contest not found", 404);
  ensure(!run, "Only full submissions count in contests", 400);
  ensure(now >= row.starts && now < row.ends, "Contest is not open", 409);
  ensure(membership(id,user), "Join the contest before submitting", 403);
  const p = problems(id).find(x => x.id === problem);
  ensure(p, "Problem is not in this contest", 400);
  ensure(p.available, "Problem version changed; contest credit is unavailable", 409);
  ensure(count("SELECT count(*) AS n FROM contest_attempts WHERE contest=? AND user=?",id,user) < maximumAttempts, "Contest attempt limit reached", 429);
}
export function recordContestJob(contestId, job) {
  db.prepare("INSERT INTO contest_attempts VALUES(?,?,?,?,?)")
    .run(contestId,job.user,job.problem,job.id,job.date);
}
export function contestDetail(user, id, at = undefined) {
  return atomic(() => {
    const now=at ?? Date.now();
    const row = contest(id);
    ensure(row, "Contest not found", 404);
    const detail = describe(row,user,now);
    // Only current official judge verdict + Clear integrity, pinned version, and in-window
    // submissions count. COUNT DISTINCT prevents retries from inflating score.
    const rows = db.prepare(`
      SELECT e.alias, count(DISTINCT CASE WHEN
        json_extract(j.body,'$.verdict')='Passed'
        AND json_extract(j.body,'$.integrity')='Clear'
        AND json_extract(j.body,'$.run')=0
        AND json_extract(j.body,'$.user')=a.user
        AND json_extract(j.body,'$.problem')=a.problem
        AND json_extract(j.body,'$.version')=cp.version
        AND json_extract(p.body,'$.version')=cp.version
        AND a.submitted>=c.starts AND a.submitted<c.ends
        THEN a.problem END) AS solved
      FROM contest_entries e JOIN contests c ON c.id=e.contest
      LEFT JOIN contest_attempts a ON a.contest=e.contest AND a.user=e.user
      LEFT JOIN contest_problems cp ON cp.contest=a.contest AND cp.problem=a.problem
      LEFT JOIN records j ON j.kind='job' AND j.id=a.job
      LEFT JOIN records p ON p.kind='problem' AND p.id=cp.problem
      WHERE e.contest=? GROUP BY e.alias ORDER BY solved DESC,e.alias ASC
    `).all(id);
    let rank = 0, prior = -1;
    const standings = rows.map((r,i) => {
      const solved=Number(r.solved), alias=String(r.alias);
      if (solved !== prior) rank = i+1;
      prior = solved;
      return {alias,solved,rank,score:solved*100,mine:alias===detail.alias};
    });
    return {...detail,standings, scoreRule:"100 points per distinct accepted pinned-version problem; equal scores share rank."};
  });
}
