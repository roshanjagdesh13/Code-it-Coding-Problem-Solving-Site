import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { writeFileSync, unlinkSync } from "node:fs";
process.env.DATA_DIR = ".test-" + randomUUID();
process.env.PORT = "3491";
process.env.CHECK_PAUSE_FILE = process.env.DATA_DIR + "/offline";
const { put, get, all, db } = await import("../backend/database.mjs");
const { accepted, integrity } = await import("../backend/submission-checks.mjs");
const { valid } = await import("../backend/problem-catalog.mjs");
const start = () =>
  spawn(process.execPath, ["backend/server.mjs"], { stdio: "inherit" });
let server = start(),
  worker;
const url = "http://127.0.0.1:3491/api/";
async function until(fn, limit = 200) {
  for (let i = 0; i < limit; i++) {
    try {
      const result = await fn();
      if (result) return result;
    } catch (e) {
      if (i === limit - 1) throw e;
    }
    await sleep(500);
  }
  throw Error("Timed out");
}
function client() {
  let cookie = "";
  return async (path, data, status = 200) => {
    const r = await fetch(url + path, {
      method: data ? "POST" : "GET",
      headers: { cookie, "x-codeit": "1", "content-type": "application/json" },
      body: JSON.stringify(data),
    });
    if (r.headers.get("set-cookie"))
      cookie = r.headers.get("set-cookie").split(";")[0];
    const body = await r.text();
    assert.equal(r.status, status, path + " " + body.slice(0, 140));
    return r.headers.get("content-type").includes("json")
      ? JSON.parse(body)
      : body;
  };
}
const fixture = { problem: 101, lang: "Python", code: "print(123)" };
test("Platform integration", async (t) => {
  t.after(() => {
    worker?.kill();
    server.kill();
  });
  await until(() => fetch(url + "state"));
  const users = [];
  for (let i = 0; i < 7; i++) {
    const c = client();
    await c("auth", {
      register: true,
      name: "dev" + i,
      password: randomUUID(),
    });
    users.push(c);
  }
  const [admin, student, other] = users;
  await t.test(
    "Repeated confirmed material returns to review, even on the same account",
    () => {
      const original = put("job", {
        ...fixture,
        user: 2,
        integrity: "AI confirmed",
        verdict: "Passed",
        history: [],
      });
      assert.equal(integrity({ ...fixture, user: 2 }).integrity, "Review");
      assert.equal(accepted(original), false);
    },
  );
  put("user", { ...get("user", 1), role: "admin" });
  await t.test("Permissions, drafts, restart, validators", async () => {
    const s = await student("state");
    assert.ok(s.problems.every((p) => !p.tests && !p.approaches));
    await student("queue", undefined, 403);
    await student("draft", fixture);
    await student("practice", {
      problem: 101,
      lang: "Python",
      query: "101",
      difficulty: "Easy",
      topic: "Sets",
      status: "Unsolved",
    });
    server.kill();
    await new Promise((r) => server.once("exit", r));
    server = start();
    await until(() => fetch(url + "state"));
    assert.equal((await student("draft/101/Python")).code, fixture.code);
    assert.equal(await other("draft/101/Python"), null);
    assert.equal((await student("state")).practice.topic, "Sets");
    assert.ok(valid(get("problem", 107), "3\n2 1 3", "0", "2"));
    await student("job", { ...fixture, run: false }, 400);
    assert.equal(
      accepted({
        verdict: "Wrong answer",
        integrity: "Clear",
        grade: { parts: [25, 25, 25, 25] },
      }),
      false,
    );
  });
  const decision = (id, extra = {}) => ({
    id,
    reason: "Verified independently",
    status: "Approved",
    checked: true,
    ...extra,
  });
  await t.test(
    "Three queues, duplicates, privacy, validation and versioning",
    async () => {
      const p = get("problem", 101);
      const proposal = await student("ticket", {
        kind: "Problem",
        data: { ...p, privateApproach: "private" },
      });
      await student("decision", decision(proposal.id), 403);
      assert.ok(
        (await admin("queue")).tickets[0].matches.includes(
          "#101 Distinct Signals",
        ),
      );
      assert.equal((await other("state")).tickets.length, 0);
      await admin(
        "decision",
        decision(proposal.id, { status: "Changes requested" }),
      );
      const report = await student("ticket", {
        kind: "Report",
        data: {
          problem: 101,
          category: "Other",
          description: "desc",
          steps: "steps",
          expected: "expected",
          actual: "actual",
        },
      });
      await admin("decision", decision(report.id, { status: "Investigating" }));
      await admin("decision", decision(report.id, { status: "Resolved" }));
      for (const expected of ["4", "2"]) {
        const tc = await student("ticket", {
          kind: "Test",
          data: {
            problem: 101,
            input: "3\n3 3 4",
            expected,
            edge: "Repeated value",
          },
        });
        await admin("decision", decision(tc.id), expected === "4" ? 400 : 200);
      }
      assert.equal(get("problem", 101).version, 2);
    },
  );
  await t.test(
    "Proof access, votes, aliases, revocation and interview gates",
    async () => {
      const file = (
        await sharp({
          create: { width: 10, height: 10, channels: 3, background: "white" },
        })
          .png()
          .toBuffer()
      ).toString("base64");
      const data = {
        problem: 101,
        institution: "Example",
        term: "Fall",
        course: "CS",
        type: "Midterm",
        question: "1",
        permission: true,
      };
      const send = (c) => c("ticket", { kind: "Exam", data, file });
      await student("ticket", { kind: "Exam", data, file: "bm8=" }, 400);
      async function verify(id, event) {
        await other("evidence/" + id, undefined, 403);
        const row = db.prepare("select * from sessions where user=1").get();
        assert.ok(row);
        await admin("evidence/" + id, undefined, 200, true);
        await admin(
          "decision",
          decision(id, {
            proof: true,
            match: true,
            event,
            canonical: "Example",
          }),
        );
      }
      for (const u of [...users.slice(1, 6), student])
        await verify((await send(u)).id, "Fall Q1");
      let counts = (await student("state")).counts[0];
      assert.equal(counts.events, 1);
      assert.equal(counts.votes, 5);
      data.term = "Spring";
      const later = await send(student);
      await verify(later.id, "Spring Q1");
      assert.equal((await student("state")).counts[0].events, 2);
      await student("decision", decision(later.id, { status: "Withdrawn" }));
      assert.equal((await student("state")).counts[0].events, 1);
      const interview = {
        problem: 101,
        role: "Engineer",
        period: "2025",
        round: "2",
        description: "Distinct count",
        company: "Unsupported",
        permission: true,
      };
      await student(
        "ticket",
        { kind: "Interview", data: interview, file },
        400,
      );
      interview.company = "Facebook";
      await student("ticket", { kind: "Interview", data: interview }, 400);
      const claim = await student("ticket", {
        kind: "Interview",
        data: interview,
        file,
      });
      await admin("decision", decision(claim.id), 400);
      await verify(claim.id, "Interview 1");
      assert.equal((await student("state")).counts[0].name, "Meta");
      await admin("decision", decision(claim.id, { status: "Revoked" }));
      assert.equal((await student("state")).counts.length, 1);
    },
  );
  if (!process.env.REAL_JUDGE) return;
  await t.test(
    "Docker execution, quality, appeals and outage recovery",
    async () => {
      worker = spawn(process.execPath, ["judge/worker.mjs"], {
        stdio: "inherit",
      });
      await until(
        async () =>
          (await student("state")).languages.some((l) => l.name === "Python"),
        400,
      );
      const send = async (code, reasoning = "I compare the input values") => {
        const j = await student("job", {
          ...fixture,
          run: false,
          code: "input()\na=list(map(int,input().split()))\n" + code,
          own: true,
          reasoning,
        });
        await until(
          () =>
            !["Queued", "Infrastructure failure"].includes(
              get("job", j.id).verdict,
            ),
          480,
        );
        return get("job", j.id);
      };
      writeFileSync(process.env.CHECK_PAUSE_FILE, "offline");
      const j = await send("print(len(set(a)))");
      assert.equal(j.integrity, "Pending");
      unlinkSync(process.env.CHECK_PAUSE_FILE);
      await until(() => accepted(get("job", j.id)));
      const slow = await send(
        "print(sum(x not in a[:i] for i,x in enumerate(a)))",
      );
      assert.ok(accepted(slow), JSON.stringify(slow));
      await admin("review", {
        id: slow.id,
        status: "Grade",
        index: 0,
        parts: [3, 7, 14, 12],
        reason: "Repeated slices and scans grow quadratically.",
      });
      assert.equal((await student("state")).jobs[0].quality.score, 36);
      assert.ok(
        accepted(
          await send(
            'print(sum(1 for _ in __import__("itertools").groupby(sorted(a))))',
          ),
        ),
      );
      assert.equal((await send("print(0)")).verdict, "Wrong answer");
      const ai = await send(
        "print(len(set(a)))",
        "Generated by AI and disclosed",
      );
      assert.equal(ai.integrity, "Review");
      await admin("review", {
        id: ai.id,
        status: "AI confirmed",
        reason: "Confirmed by student testimony",
      });
      assert.ok(!accepted(get("job", ai.id)));
      await student("appeal", { id: ai.id, reason: "I can trace the example" });
      await admin("review", {
        id: ai.id,
        status: "Clear",
        reason: "Independent explanation reviewed",
      });
      assert.ok(accepted(get("job", ai.id)));
      assert.equal(
        new Set(
          all("job")
            .filter(accepted)
            .map((j) => j.problem),
        ).size,
        1,
      );
    },
  );
  await t.test("Real Docker contest submission earns one score despite duplicate passes", async () => {
    const now=Date.now();
    const c=await admin("contests",{title:"Real judge regression",starts:now-1000,ends:now+3600000,problems:[102]});
    await student("contests/"+c.id+"/join",{consent:true});
    const code="input()\na=list(map(int,input().split()))\nprint(max(a.count(x) for x in set(a)))";
    for(let i=0;i<2;i++){
      const j=await student("job",{problem:102,lang:"Python",code,run:false,own:true,reasoning:"Count occurrences and take the largest count",contest:c.id});
      await until(()=>!["Queued","Infrastructure failure"].includes(get("job",j.id).verdict)&&get("job",j.id).integrity!=="Pending",480);
      assert.ok(accepted(get("job",j.id)),JSON.stringify(get("job",j.id)));
      const board=await student("contests/"+c.id);
      assert.equal(board.standings[0].score,100);
      assert.equal(board.standings[0].solved,1);
    }
  });

});
