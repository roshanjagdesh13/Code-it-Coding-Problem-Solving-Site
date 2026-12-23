import { chromium } from "playwright";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, rmSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const outDir = process.env.SHOT_DIR || "tests/.shots";
mkdirSync(outDir, { recursive: true });

const externalBase = process.env.BASE;
let server;
let dataDir;
let base = externalBase || "http://127.0.0.1:3493";

async function waitUp(url) {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(url + "/api/state");
      if (r.ok) return;
    } catch {
      // Wait for boot
    }
    await sleep(250);
  }
  throw Error("Server did not start");
}

let store;
let browser;
try {
if (!externalBase) {
  dataDir = ".test-ui-" + randomUUID();
  process.env.DATA_DIR = dataDir;
  process.env.PORT = "3493";
  store = await import("../backend/database.mjs");
  server = spawn(process.execPath, ["backend/server.mjs"], {
    stdio: "inherit",
    env: { ...process.env, DATA_DIR: dataDir, PORT: "3493" },
  });
  await waitUp(base);
}

  browser = await chromium.launch(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : process.env.BROWSER_CHANNEL ? { channel: process.env.BROWSER_CHANNEL } : {});
  // Seed development-only accounts via API
  const reg = async (name, fullName, email, password) => {
    const r = await fetch(base + "/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Codeit": "1" },
      body: JSON.stringify({ name, fullName, email, password, register: true }),
    });
    assert.equal(r.status, 200, `register ${name}`);
    return r.headers.get("set-cookie").split(";")[0];
  };

  // Generated ephemeral test credentials; neither real accounts nor stored secrets.
  const pass = randomUUID() + "!aA1";
  const studentName = "ui_maya";
  const adminName = "ui_admin";
  let acceptedJobId = 1;
  let reviewJobId = 2;
  let contribTicketId = 1;
  let evidenceTicketId = 2;

  if (store) {
    await reg(adminName, "Dr. Patel", "patel@example.invalid", pass);
    await reg(studentName, "Maya Lin", "maya@example.invalid", pass);
    store.put("user", { ...store.get("user", 1), role: "admin" });
    const capture = await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1.5});
    await capture.goto(base);
    await capture.waitForSelector("h1:has-text('One problem. Your approach.')");
    await capture.screenshot({path:`${outDir}/portfolio-start.png`});
    await capture.close();
    store.put("worker", {
      id: 1,
      time: Date.now() + 600000,
      languages: [
        { name: "Python", version: "Python 3.12.16" },
        { name: "JavaScript", version: "v22.24.0" },
        { name: "C++", version: "14.2.0" },
        { name: "Rust", version: "1.87.0" },
        { name: "Go", version: "go1.24.13" },
      ],
    });
    const j1 = store.put("job", {
      user: 2,
      problem: 104,
      lang: "Python",
      runtime: "Python 3.12.16",
      code: "n = int(input())\na = list(map(int, input().split()))\ntotal = sum(a)\nleft = 0\nans = -1\nfor i, x in enumerate(a):\n    if left == total - left - x:\n        ans = i\n        break\n    left += x\nprint(ans)",
      run: false,
      date: Date.now() - 3600000,
      version: 1,
      verdict: "Passed",
      integrity: "Clear",
      reasoning: "Maintain left running sum and compare against total minus left minus current.",
      grade: {
        index: 0,
        parts: [8, 10, 12, 6],
        reason: "Passing original solution; edge handling and scanning structure can be tightened.",
        tip: "Which values did you compute more than once across the array?",
      },
      history: [["Grade", "Approach rubric recorded.", Date.now() - 1800000, 1]],
    });
    acceptedJobId = j1.id;
    const j2 = store.put("job", {
      user: 2,
      problem: 101,
      lang: "Python",
      runtime: "Python 3.12.16",
      code: "n = int(input())\nvals = list(map(int, input().split()))\nprint(len(set(vals)))",
      run: false,
      date: Date.now() - 1200000,
      version: 1,
      verdict: "Passed",
      integrity: "Review",
      concern: "Prior review of matching code #10",
      externalEditor: true,
      reasoning: "I wrote this locally and tracked unique values with a set.",
      history: [["Clarify", "Explain how duplicate integers affect the set size.", Date.now() - 600000, 1]],
    });
    reviewJobId = j2.id;
    const t1 = store.put("ticket", {
      kind: "Problem",
      user: 2,
      status: "Changes requested",
      data: {
        title: "Balanced Window Parity",
        topic: "Arrays",
        difficulty: "Medium",
        statement: "Count segments where even and odd counts match.",
        constraints: "1 <= n <= 2000",
        format: "n then n integers",
        output: "Single count",
        hint: "Track the difference between even and odd counts.",
        privateApproach: "Use prefix difference map.",
        examples: [{ input: "2\n1 2", expected: "1", why: "The pair matches." }],
        tests: [
          { input: "1\n1", expected: "0" },
          { input: "2\n1 2", expected: "1" },
          { input: "4\n1 2 3 4", expected: "4" },
        ],
      },
      history: [
        ["Pending", "Received", Date.now() - 7200000],
        ["Changes requested", "Clarify whether empty segments are excluded.", Date.now() - 3600000, 1],
      ],
    });
    contribTicketId = t1.id;
    const t2 = store.put("ticket", {
      kind: "Exam",
      user: 2,
      status: "Approved",
      group: "State University",
      event: "Fall 2026 CS201 Q3",
      data: {
        problem: 104,
        institution: "State University",
        course: "CS 201",
        type: "Midterm",
        term: "Fall 2026",
        question: "Q3",
        permission: true,
      },
      fileMeta: { mime: "image/jpeg", size: 24576, uploadedAt: Date.now() - 86400000 },
      history: [
        ["Pending", "Received", Date.now() - 86400000],
        ["Approved", "Verified institution stamp, signature and match.", Date.now() - 40000000, 1],
      ],
    });
    evidenceTicketId = t2.id;
  }

  for (const width of [1440, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: width === 390 ? 844 : 960 },
      deviceScaleFactor: width === 390 ? 1 : 1.5,
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));
    page.on("response", (res) => {
      if (res.status() >= 400) {
        errors.push(`HTTP ${res.status()}: ${res.url()}`);
      }
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        const text = msg.text();
        errors.push("CONSOLE: " + text);
      }
    });
    page.setDefaultTimeout(15000);

    const checkOverflow = async (label) => {
      const ov = await page.evaluate(() => ({
        sw: document.documentElement.scrollWidth,
        iw: window.innerWidth,
      }));
      assert.ok(ov.sw <= ov.iw + 1, `${label} (${width}px) overflow: ${ov.sw} > ${ov.iw}`);
    };

    // 01 Welcome
    await page.goto(base + "/");
    await page.waitForSelector("h1:has-text('One problem. Your approach.')");
    await checkOverflow("welcome");
    if (width === 1440) {
      await page.screenshot({ path: `${outDir}/01-welcome-desktop.png` });
    } else {
      await page.screenshot({ path: `${outDir}/01-welcome-mobile.png` });
    }

    // 02 Register & 04 Recover
    await page.goto(base + "/register");
    await page.waitForSelector("#register-form");
    await checkOverflow("register");
    await page.goto(base + "/recover");
    await page.waitForSelector("#recover-request-form");
    await checkOverflow("recover");

    // 03 Sign in as student
    await page.goto(base + "/signin");
    await page.waitForSelector("#signin-form");
    await page.fill("#signin-form [name=name]", studentName);
    await page.fill("#signin-form [name=password]", pass);
    await page.click("#signin-form button[type=submit]");
    await page.waitForSelector("h1:has-text('Practice home')");
    await checkOverflow("home");
    if (width === 1440) await page.screenshot({ path: `${outDir}/05-home-desktop.png` });
    else await page.screenshot({ path: `${outDir}/05-home-mobile.png` });

    // 06 Problems + search filter
    await page.goto(base + "/problems");
    await page.waitForSelector("#problems-results");
    assert.equal(await page.locator("#problems-count").textContent(), "8 matches · 8 published");
    await checkOverflow("problems");
    if (width === 1440) await page.screenshot({ path: `${outDir}/06-problems-desktop.png` });
    else await page.screenshot({ path: `${outDir}/06-problems-mobile.png` });
    await page.fill("#filter-query", "104");
    assert.equal(await page.locator("#problems-count").textContent(), "1 match · 8 published");
    await page.fill("#filter-query", "");

    // 07 Problem reader
    await page.goto(base + "/problems/104");
    await page.waitForSelector("h1:has-text('Balance Point')");
    await checkOverflow("reader");

    // 08 Workspace + CodeMirror deep pine
    await page.goto(base + "/workspace/104");
    await page.waitForSelector(".cm-content");
    await checkOverflow("workspace");
    if (width === 1440) await page.screenshot({ path: `${outDir}/08-workspace-desktop.png` });
    else await page.screenshot({ path: `${outDir}/08-workspace-mobile.png` });

    // 09 Language switch, 10 Run, 11 Submit
    for (const [route, sel, label] of [
      ["/workspace/104/languages", "h1:has-text('Switch runtime')", "languages"],
      ["/workspace/104/run", "#run-stdin", "run"],
      ["/workspace/104/submit", "#submit-solution-form", "submit"],
    ]) {
      await page.goto(base + route);
      await page.waitForSelector(sel);
      await checkOverflow(label);
    }

    // 13 Accepted & 14 Approach feedback
    await page.goto(base + `/workspace/104/submission/${acceptedJobId}`);
    await page.waitForSelector("h1:has-text('Accepted')");
    await checkOverflow("accepted");
    if (width === 1440) await page.screenshot({ path: `${outDir}/13-accepted-desktop.png` });
    await page.goto(base + `/workspace/104/submission/${acceptedJobId}/feedback`);
    await page.waitForSelector("h1:has-text('36/100')");
    await checkOverflow("feedback");

    // 15 History, 16 Private Review, 17 Appeal, 18 Progress, 19 Notifications, 20 Account
    for (const [route, sel, label] of [
      ["/history", "h1:has-text('Attempt history')", "history"],
      [`/review/submission/${reviewJobId}`, "h1:has-text('Private authorship review')", "private-review"],
      [`/appeal/${reviewJobId}`, "#appeal-form", "appeal"],
      ["/progress", "h1:has-text('1 unique solve')", "progress"],
      ["/notifications", "h1:has-text('Notifications')", "notifications"],
      ["/account", "#prefs-form", "account"],
      ["/contribute", "h1:has-text('Contribution Center')", "contribute"],
      ["/contribute/problem", "#form-problem", "submit-problem"],
      ["/contribute/test-case?problem=104", "#form-test", "add-test"],
      ["/contribute/report?problem=104", "#form-report", "report"],
      ["/contribute/mine", "h1:has-text('My contributions')", "my-contributions"],
      ["/problems/104/appearances", "h1:has-text('Verified appearances')", "appearances"],
      ["/problems/104/exam", "#form-exam", "exam"],
      ["/problems/104/interview", "#form-interview", "interview"],
      [`/evidence/receipt/${evidenceTicketId}`, "h1:has-text('Private evidence metadata')", "receipt"],
    ]) {
      await page.goto(base + route);
      await page.waitForSelector(sel);
      await checkOverflow(label);
    }
    if (width === 1440) {
      await page.goto(base + "/contribute");
      await page.waitForSelector("h1:has-text('Contribution Center')");
      await page.screenshot({ path: `${outDir}/21-contribute-desktop.png` });
    }

    // Switch to Admin & verify Staff screens 30-36
    await page.evaluate(() => fetch("/api/logout", { method: "POST", headers: { "Content-Type": "application/json", "X-Codeit": "1" }, body: "{}" }));
    await page.goto(base + "/signin");
    await page.fill("#signin-form [name=name]", adminName);
    await page.fill("#signin-form [name=password]", pass);
    await page.click("#signin-form button[type=submit]");
    await page.waitForSelector("h1:has-text('Practice home')");

    for (const [route, sel, label] of [
      ["/staff/queue", "h1:has-text('Private review queue')", "staff-queue"],
      [`/staff/contributions/${contribTicketId}`, "h1:has-text('Contribution review')", "staff-contrib"],
      [`/staff/integrity/${reviewJobId}`, "h1:has-text('Authorship')", "staff-integrity"],
      ["/staff/publication", "h1:has-text('Publication')", "staff-pub"],
      ["/staff/admin", "h1:has-text('Approved employers')", "staff-admin"],
      ["/staff/judge", "h1:has-text('Judge')", "staff-judge"],
    ]) {
      await page.goto(base + route);
      await page.waitForSelector(sel);
      await checkOverflow(label);
    }
    if (width === 1440) {
      await page.goto(base + "/staff/queue");
      await page.waitForSelector("h1:has-text('Private review queue')");
      await page.screenshot({ path: `${outDir}/30-staff-queue-desktop.png` });
    }

    assert.deepEqual(errors, [], `Errors at ${width}px: ${errors.join("; ")}`);
    await context.close();
    console.log("Browser QA passed all screens at", width + "px");
  }
} finally {
  await browser?.close();
  if (server && server.exitCode === null && server.signalCode === null) {
    const exited = new Promise(resolve => server.once("exit", resolve));
    server.kill();
    await exited;
  }
  if (dataDir) {
    store?.db?.close();
    rmSync(dataDir, { recursive: true, force: true });
  }
}
