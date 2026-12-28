import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync } from "node:fs";
import { catalog } from "./problem-catalog.mjs";
const dir = process.env.DATA_DIR || ".private";
mkdirSync(dir, { recursive: true, mode: 0o700 });
export const db = new DatabaseSync(dir + "/codeit.sqlite");
db.exec(
  "PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA secure_delete=ON; PRAGMA foreign_keys=ON",
);
export function atomic(fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
export const all = (k) =>
  db
    .prepare("SELECT body FROM records WHERE kind=? ORDER BY id DESC")
    .all(k)
    .map((x) => JSON.parse(String(x.body)));
export const get = (k, id) =>
  JSON.parse(
    String(
      db.prepare("SELECT body FROM records WHERE kind=? AND id=?").get(k, id)
        ?.body || "null",
    ),
  );
export function put(k, v) {
  v.id ??= db
    .prepare("SELECT coalesce(max(id),0)+1 n FROM records WHERE kind=?")
    .get(k)?.n;
  db.prepare("INSERT OR REPLACE INTO records VALUES(?,?,?)").run(
    k,
    v.id,
    JSON.stringify(v),
  );
  return v;
}
export function purgeExpired() {
  const now = Date.now();
  const proofs = db.prepare("DELETE FROM proof WHERE expires<=?").run(now);
  const sessions = db.prepare("DELETE FROM sessions WHERE expires<=?").run(now);
  const recovery = db
    .prepare("DELETE FROM recovery_tokens WHERE expires<=? OR used=1")
    .run(now);
  const evidence = db
    .prepare("DELETE FROM evidence_tokens WHERE expires<=?")
    .run(now);
  return {
    proofs: Number(proofs.changes || 0),
    sessions: Number(sessions.changes || 0),
    recovery: Number(recovery.changes || 0),
    evidenceTokens: Number(evidence.changes || 0),
  };
}
atomic(() => {
  const ver = Number(db.prepare("PRAGMA user_version").get()?.user_version || 0);
  if (ver < 1) {
    db.exec(readFileSync("database/001_initial_schema.sql", "utf8"));
    for (const p of catalog()) put("problem", p);
    for (const name of ["Meta", "Amazon", "Apple", "Netflix", "Google"])
      put("company", { name, aliases: name === "Meta" ? ["Facebook"] : [] });
  }
  if (ver < 2) {
    db.exec(readFileSync("database/002_recovery_and_evidence_tokens.sql", "utf8"));
  }
  if (ver < 3) {
    db.exec(readFileSync("database/003_practice_contests.sql", "utf8"));
  }
});
