import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { randomUUID, createHash } from "node:crypto";
import { rmSync } from "node:fs";
import sharp from "sharp";

const dataDir = ".test-ext-" + randomUUID();
process.env.DATA_DIR = dataDir;
process.env.PORT = "3492";
const { db, put, get } = await import("../backend/database.mjs");

const start = () =>
  spawn(process.execPath, ["backend/server.mjs"], {
    stdio: "inherit",
    env: { ...process.env, DATA_DIR: dataDir, PORT: "3492" },
  });

const url = "http://127.0.0.1:3492/api/";
async function until(fn, limit = 120) {
  for (let i = 0; i < limit; i++) {
    try {
      const r = await fn();
      if (r) return r;
    } catch {
      // Waiting for startup
    }
    await sleep(250);
  }
  throw Error("Timed out");
}

function client() {
  let cookie = "";
  return async (path, data, expectedStatus = 200) => {
    const r = await fetch(url + path, {
      method: data === undefined ? "GET" : "POST",
      headers: { cookie, "x-codeit": "1", "content-type": "application/json" },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
    const set = r.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const text = await r.text();
    assert.equal(r.status, expectedStatus, `${path} -> ${r.status}: ${text.slice(0, 180)}`);
    return r.headers.get("content-type")?.includes("json")
      ? JSON.parse(text)
      : text;
  };
}

test("Extended Stitch & platform APIs", async (t) => {
  const server = start();
  t.after(() => {
    server.kill();
    setTimeout(() => {
      try {
        rmSync(dataDir, { recursive: true, force: true });
      } catch {
        // Ignore cleanup lock
      }
    }, 500).unref();
  });

  await until(() => fetch(url + "state"));

  // Register admin + student + other
  const admin = client();
  const student = client();
  const other = client();
  await admin("auth", {
    register: true,
    name: "extadmin",
    fullName: "Admin Lead",
    email: "admin@example.edu",
    password: "StrongPassword123!",
  });
  await student("auth", {
    register: true,
    name: "extstudent",
    fullName: "Maya Student",
    email: "maya@example.edu",
    password: "StrongPassword123!",
  });
  await other("auth", {
    register: true,
    name: "extother",
    password: "StrongPassword123!",
  });
  put("user", { ...get("user", 1), role: "admin" });

  await t.test("Concurrent registration reserves one username", async () => {
    const submit = () => fetch(url + "auth", {
      method: "POST", headers: { "x-codeit": "1", "content-type": "application/json" },
      body: JSON.stringify({ register: true, name: "concurrent", password: "StrongPassword123!" }),
    }).then(r => r.status);
    assert.deepEqual((await Promise.all([submit(), submit()])).sort(), [200, 409]);
  });

  await t.test("SPA route fallback returns HTML on deep links", async () => {
    for (const route of ["/problems", "/workspace/104", "/contribute/problem", "/staff/queue"]) {
      const r = await fetch("http://127.0.0.1:3492" + route);
      assert.equal(r.status, 200, route);
      assert.match(r.headers.get("content-type") || "", /text\/html/);
    }
  });

  await t.test("Email login and password recovery token lifecycle", async () => {
    const mailLogin = client();
    await mailLogin("auth", {
      register: false,
      name: "maya@example.edu",
      password: "StrongPassword123!",
    });
    const rec = await mailLogin("auth/recover", { identifier: "maya@example.edu" });
    assert.equal(rec.ok, true);
    const operator = (...args) => execFileSync(process.execPath, ["backend/account-recovery.mjs", ...args], { encoding: "utf8" }).trim();
    assert.match(operator(), /extstudent/);
    const rawOk = operator("extstudent");
    assert.match(rawOk, /^[a-f0-9]{48}$/);
    assert.equal(operator(), "");
    const rawExpired = "b".repeat(48);
    const hash = (s) => createHash("sha256").update(s).digest("hex");
    db.prepare("INSERT INTO recovery_tokens VALUES(?,?,?,0)").run(
      hash(rawExpired),
      2,
      Date.now() - 1000,
    );
    await mailLogin("auth/reset", { token: rawExpired, password: "NewPassword123!" }, 400);
    const attempt = () => fetch(url + "auth/reset", {
      method: "POST", headers: { "x-codeit": "1", "content-type": "application/json" },
      body: JSON.stringify({ token: rawOk, password: "NewPassword123!" }),
    }).then(r => r.status);
    assert.deepEqual((await Promise.all([attempt(), attempt()])).sort(), [200, 400]);
    await mailLogin("auth/reset", { token: rawOk, password: "AnotherPassword123!" }, 400);
    await student("auth", {
      register: false,
      name: "extstudent",
      password: "NewPassword123!",
    });
  });

  await t.test("Preferences, duplicate check, and constraint check", async () => {
    await student("preferences", {
      fontSize: 16,
      theme: "high-contrast",
      indent: 2,
      defaultLang: "Python",
      reduceMotion: true,
      privateHistory: true,
    });
    const s = await student("state");
    assert.equal(s.preferences.fontSize, 16);
    assert.equal(s.preferences.theme, "high-contrast");
    assert.equal(s.preferences.indent, 2);
    assert.ok(s.configuredLanguages.length >= 12);

    const dups = await student("check-duplicate", {
      title: "Distinct Signals",
      statement: "Count unique integers in a signal array.",
    });
    assert.ok(dups.some((d) => d.label.includes("#101")));

    const cBad = await student("constraint-check", {
      problem: 101,
      input: "3\n3 3 4",
      expected: "99",
    });
    assert.equal(cBad.ok, false);
    const cOk = await student("constraint-check", {
      problem: 101,
      input: "3\n3 3 4",
      expected: "2",
    });
    assert.equal(cOk.ok, true);
  });

  await t.test("Expiring evidence token, invalid token rejection, replacement, and audit log", async () => {
    const img = (
      await sharp({ create: { width: 12, height: 12, channels: 3, background: "white" } })
        .png()
        .toBuffer()
    ).toString("base64");
    const tkt = await student("ticket", {
      kind: "Exam",
      data: {
        problem: 104,
        institution: "State University",
        course: "CS 201",
        type: "Midterm",
        term: "Fall 2026",
        question: "Q3",
        permission: true,
      },
      file: img,
    });
    await student("evidence/" + tkt.id + "/replace", { file: img });
    await other("evidence-token/" + tkt.id, {}, 403);
    await student("evidence-token/" + tkt.id, {}, 403);
    const tok = await admin("evidence-token/" + tkt.id, {});
    assert.ok(tok.url.includes("token="));

    const badRes = await fetch("http://127.0.0.1:3492/api/evidence/" + tkt.id + "?token=badtoken");
    assert.equal(badRes.status, 403);

    const goodRes = await fetch("http://127.0.0.1:3492" + tok.url);
    assert.equal(goodRes.status, 200);
    assert.equal(goodRes.headers.get("content-security-policy"), "default-src 'none'; sandbox");

    const ov = await admin("admin/overview");
    assert.ok(ov.audits.some((a) => a.ticket === tkt.id && a.reviewerName === "extadmin"));
    assert.equal(ov.users.every((u) => !u.key && !u.salt), true);
  });

  await t.test("Admin role guard, purge, publication overview, notifications, and Clarify/tip validation", async () => {
    await admin("admin/role", { userId: 1, role: "student" }, 409);
    await admin("admin/role", { userId: 3, role: "reviewer" }, 200);
    assert.equal(get("user", 3).role, "reviewer");
    const purged = await admin("admin/purge", {});
    assert.equal(typeof purged.proofs, "number");

    const pub = await admin("publication");
    assert.equal(pub.problems.length, 8);

    const subJob = put("job", {
      user: 2,
      problem: 101,
      lang: "Python",
      code: "print(len(set(a)))",
      run: false,
      version: 1,
      verdict: "Passed",
      integrity: "Review",
      reasoning: "Used a set",
      history: [],
    });
    await admin("review", {
      id: subJob.id,
      status: "Clarify",
      reason: "Please explain how duplicate values behave in your set.",
    });
    assert.equal(get("job", subJob.id).integrity, "Review");

    const notifs = await student("notifications");
    assert.ok(notifs.some((n) => n.body.includes("duplicate values")));
    await student("notifications/read", { allRead: true });
    assert.equal((await student("state")).unreadCount, 0);

    const passedJob = put("job", {
      user: 2,
      problem: 101,
      lang: "Python",
      code: "print(len(set(a)))",
      run: false,
      version: 1,
      verdict: "Passed",
      integrity: "Clear",
      reasoning: "Used a set",
      history: [],
    });
    await admin(
      "review",
      {
        id: passedJob.id,
        status: "Grade",
        index: 0,
        parts: [20, 20, 20, 20],
        reason: "Clean approach",
        tip: "Try ```print(1)```",
      },
      400,
    );
    await admin("review", {
      id: passedJob.id,
      status: "Grade",
      index: 0,
      parts: [20, 20, 20, 20],
      reason: "Clean approach",
      tip: "What changes if values arrive as a stream?",
    });
    assert.equal(get("job", passedJob.id).grade.tip.includes("stream"), true);
  });
});
