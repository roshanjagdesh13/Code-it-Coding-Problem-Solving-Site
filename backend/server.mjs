import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { randomBytes, createHash, scrypt, timingSafeEqual } from "node:crypto";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { promisify } from "node:util";
import { z } from "zod";
import { db, get, all, put, atomic, purgeExpired } from "./database.mjs";
import {
  ensure,
  forms,
  cleanProof,
  receive,
  matches,
  detailedMatches,
  checkConstraint,
  decide,
  counts,
  organization,
  buildNotifications,
} from "./moderation.mjs";
import { listContests, createContest, joinContest, contestDetail, authorizeContestJob, recordContestJob } from "./contests.mjs";
import { accepted, quality } from "./submission-checks.mjs";
import { configuredLanguages } from "../judge/docker-runner.mjs";
const app = express(),
  port = Number(process.env.PORT || 3030);
const hash = (s) => createHash("sha256").update(s).digest("hex");
const limit = (n) => rateLimit({ windowMs: 60000, limit: n });
purgeExpired();
setInterval(purgeExpired, 3600000).unref();
const active = () => {
  const w = get("worker", 1);
  return w && Date.now() - w.time < 20000 ? w.languages : [];
};
const safeUser = (u) =>
  u && {
    id: u.id,
    name: u.name,
    fullName: u.fullName || u.name,
    email: u.email || "",
    role: u.role,
  };
const defaultPrefs = {
  fontSize: 15,
  theme: "default",
  indent: 4,
  defaultLang: "Python",
  reduceMotion: false,
  privateHistory: true,
};
app.use(
  helmet({
    strictTransportSecurity: process.env.NODE_ENV === "production",
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        fontSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "blob:"],
        connectSrc: ["'self'"],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
        upgradeInsecureRequests: null,
      },
    },
  }),
  express.static("dist"),
);
app.use("/api", limit(300), (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  if (req.method === "POST")
    ensure(req.is("application/json") && req.get("x-codeit") === "1");
  req.token = hash(
    req.headers.cookie?.match(/(?:^|; )sid=([a-f0-9]+)/)?.[1] || "",
  );
  const s = db
    .prepare("select user from sessions where hash=? and expires>?")
    .get(req.token, Date.now());
  req.user = s && get("user", s.user);
  next();
});
app.use(
  ["/api/auth", "/api/auth/recover", "/api/auth/reset", "/api/ticket", "/api/job"],
  limit(30),
);
app.use(express.json({ limit: "4200kb", strict: true }));
app.post("/api/auth", async (req, res) => {
  const parsed = z
    .object({
      name: z.string().trim().min(1).max(120),
      password: z.string().min(10).max(128),
      register: z.boolean(),
      fullName: z.string().trim().min(1).max(80).optional(),
      email: z.string().trim().email().max(120).optional().or(z.literal("")),
    })
    .parse(req.body);
  const { name, password, register, fullName, email } = parsed;
  if (register) {
    ensure(
      /^[a-zA-Z0-9_-]{3,30}$/.test(name),
      "Username must be 3–30 letters, numbers, _ or -",
      400,
    );
  }
  const find = () =>
    all("user").find(
      (u) =>
        u.name.toLowerCase() === name.toLowerCase() ||
        (email && u.email && u.email.toLowerCase() === email.toLowerCase()),
    );
  const findLogin = () =>
    all("user").find(
      (u) =>
        u.name.toLowerCase() === name.toLowerCase() ||
        (u.email && u.email.toLowerCase() === name.toLowerCase()),
    );
  let user = register ? find() : findLogin();
  const salt = user?.salt || randomBytes(16).toString("hex");
  const key = await promisify(scrypt)(password, salt, 64);
  if (register) {
    ensure(!find(), "Name or email already in use", 409);
    user = put("user", {
      name,
      fullName: fullName || name,
      email: email || "",
      salt,
      key: key.toString("hex"),
      role: "student",
      createdAt: Date.now(),
    });
  } else
    ensure(
      user && get("user", user.id)?.key === user.key && timingSafeEqual(key, Buffer.from(user.key, "hex")),
      "Invalid credentials",
      401,
    );
  const token = randomBytes(32).toString("hex"),
    maxAge = 7 * 86400000;
  db.prepare("insert into sessions values (?,?,?)").run(
    hash(token),
    user.id,
    Date.now() + maxAge,
  );
  res
    .cookie("sid", token, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      maxAge,
    })
    .json(true);
});
app.post("/api/auth/recover", (req, res) => {
  const { identifier } = z
    .object({ identifier: z.string().trim().min(1).max(120) })
    .parse(req.body);
  const user = all("user").find(
    (u) =>
      u.name.toLowerCase() === identifier.toLowerCase() ||
      (u.email && u.email.toLowerCase() === identifier.toLowerCase()),
  );
  if (user) put("recovery", { id: user.id, expires: Date.now() + 86400000 });
  res.json({
    ok: true,
    message: "If the account exists, your request is on file for 24 hours. Contact your site operator to verify your identity and receive a single-use token.",
  });
});
app.post("/api/auth/reset", async (req, res) => {
  const { token, password } = z
    .object({
      token: z.string().trim().min(16).max(128),
      password: z.string().min(10).max(128),
    })
    .parse(req.body);
  const row = db
    .prepare("SELECT * FROM recovery_tokens WHERE hash=? AND used=0")
    .get(hash(token));
  ensure(row && row.expires > Date.now(), "Recovery link invalid or expired", 400);
  const user = get("user", row.user);
  ensure(user, "Account unavailable", 404);
  const salt = randomBytes(16).toString("hex");
  const key = await promisify(scrypt)(password, salt, 64);
  atomic(() => {
    const claimed = db.prepare(
      "DELETE FROM recovery_tokens WHERE hash=? AND used=0 AND expires>?"
    ).run(hash(token), Date.now());
    ensure(claimed.changes === 1, "Recovery link invalid or expired", 400);
    put("user", { ...get("user", user.id), salt, key: key.toString("hex") });
    db.prepare("DELETE FROM recovery_tokens WHERE user=?").run(user.id);
    db.prepare("DELETE FROM records WHERE kind='recovery' AND id=?").run(user.id);
    db.prepare("DELETE FROM sessions WHERE user=?").run(user.id);
  });
  res.json(true);
});
app.get("/api/state", (req, res) => {
  const u = req.user;
  const activeLangs = active();
  const problems = all("problem")
    .reverse()
    .map(({ tests, approaches, ...p }) => ({
      ...p,
      testCount: Array.isArray(tests) ? tests.length : 0,
      approaches: u && u.role !== "student" ? approaches : undefined,
    }));
  const jobs = u
    ? all("job")
        .filter((j) => j.user === u.id)
        .map((j) => {
          const { concern, grade, ...safe } = j;
          return {
            ...safe,
            accepted: accepted(j),
            quality: quality(j, get("problem", j.problem)),
            flags:
              j.integrity !== "Clear" && j.integrity !== "Run only"
                ? j.flags
                : undefined,
          };
        })
    : [];
  const notifications = u ? buildNotifications(u.id) : [];
  res.json({
    problems,
    counts: counts(),
    companies: all("company"),
    institutions: all("institution"),
    languages: activeLangs,
    configuredLanguages: configuredLanguages(activeLangs),
    user: safeUser(u),
    practice: u && get("practice", u.id),
    preferences: u ? { ...defaultPrefs, ...(get("prefs", u.id) || {}) } : defaultPrefs,
    jobs,
    contests: u ? listContests(u.id) : [],
    notifications,
    unreadCount: notifications.filter((n) => !n.read).length,
    tickets: u
      ? all("ticket")
          .filter((t) => t.user === u.id)
          .map((t) => ({
            ...t,
            history: t.history.map((row) => row.slice(0, 3)),
          }))
      : [],
  });
});
// Allow expiring signed evidence token read without requiring cookie session match to fail on reviewer-opened tab,
// while still binding strictly to the authorized reviewer account & expiry stored in DB.
app.get("/api/evidence/:id", (req, res, next) => {
  const n = Number(req.params.id);
  const rawToken = typeof req.query.token === "string" ? req.query.token : "";
  if (rawToken) {
    const tok = db
      .prepare("SELECT * FROM evidence_tokens WHERE hash=? AND ticket=? AND expires>?")
      .get(hash(rawToken), n, Date.now());
    if (!tok)
      return res.status(403).json({ error: "Evidence link invalid or expired" });
    const reviewer = get("user", tok.reviewer);
    if (!reviewer || !["admin", "reviewer"].includes(reviewer.role))
      return res.status(403).json({ error: "Not permitted" });
    if (get("ticket", n)?.user === reviewer.id)
      return res.status(403).json({ error: "Not permitted" });
    const file = db
      .prepare("SELECT * FROM proof WHERE id=? AND expires>?")
      .get(n, Date.now());
    if (!file) return res.status(404).json({ error: "Evidence unavailable" });
    db.prepare("insert into audit values(?,?,?)").run(reviewer.id, n, Date.now());
    return res
      .set("Content-Security-Policy", "default-src 'none'; sandbox")
      .set("Content-Disposition", "inline")
      .type(file.mime)
      .send(Buffer.from(file.data));
  }
  return next();
});
app.use("/api", (req, res, next) => {
  ensure(req.user, "Sign in to continue", 401);
  next();
});
app.post("/api/logout", (req, res) => {
  db.prepare("delete from sessions where hash=?").run(req.token);
  res.clearCookie("sid").json(true);
});
const text = z.string().max(120),
  id = z.number().int().positive();
app.post("/api/practice", (req, res) => {
  const p = z
    .object({
      problem: id.optional(),
      lang: text,
      query: text,
      topic: text,
      difficulty: text,
      status: text,
    })
    .parse(req.body);
  res.json(put("practice", { ...p, id: req.user.id }));
});
app.post("/api/preferences", (req, res) => {
  const p = z
    .object({
      fontSize: z.number().int().min(12).max(22),
      theme: z.enum(["default", "high-contrast"]),
      indent: z.enum(["2", "4"]).or(z.number().int().refine((n) => n === 2 || n === 4)),
      defaultLang: text,
      reduceMotion: z.boolean(),
      privateHistory: z.boolean(),
    })
    .parse(req.body);
  res.json(
    put("prefs", {
      ...p,
      indent: Number(p.indent),
      id: req.user.id,
    }),
  );
});
app.get("/api/notifications", (req, res) =>
  res.json(buildNotifications(req.user.id)),
);
app.post("/api/notifications/read", (req, res) => {
  const { ids, allRead } = z
    .object({
      ids: z.array(z.string().max(64)).optional(),
      allRead: z.boolean().optional(),
    })
    .parse(req.body);
  const existing = new Set(get("notif_read", req.user.id)?.ids || []);
  if (allRead) {
    for (const n of buildNotifications(req.user.id)) existing.add(n.id);
  } else {
    for (const nid of ids || []) existing.add(nid);
  }
  put("notif_read", { id: req.user.id, ids: [...existing].slice(-500) });
  res.json(true);
});
const source = z.object({
  problem: id,
  lang: text,
  code: z.string().max(32000),
});
app.post("/api/draft", (req, res) => {
  const d = source.parse(req.body);
  ensure(get("problem", d.problem) && /^[\w +#.-]+$/.test(d.lang));
  res.json(
    put("draft/" + req.user.id + "/" + d.lang, {
      id: d.problem,
      code: d.code,
      updatedAt: Date.now(),
    }),
  );
});
app.get("/api/drafts/:problem", (req, res) => {
  const pid = Number(req.params.problem);
  const out = {};
  for (const entry of configuredLanguages(active())) {
    const d = get("draft/" + req.user.id + "/" + entry.name, pid);
    if (d && d.code) {
      out[entry.name] = {
        lines: d.code.split(/\r?\n/).length,
        updatedAt: d.updatedAt || null,
      };
    }
  }
  res.json(out);
});
app.get("/api/draft/:problem/:lang", (req, res) =>
  res.json(
    get(
      "draft/" + req.user.id + "/" + req.params.lang,
      Number(req.params.problem),
    ),
  ),
);
app.post("/api/contests", (req, res) => res.json(createContest(req.user, req.body)));
app.post("/api/contests/:id/join", (req,res) => {
  z.object({ consent: z.literal(true) }).strict().parse(req.body);
  res.json(joinContest(req.user.id, Number(req.params.id)));
});
app.get("/api/contests/:id", (req,res) => res.json(contestDetail(req.user.id,id.parse(Number(req.params.id)))));
app.post("/api/job", (req, res) => {
  const d = source
    .extend({
      run: z.boolean(),
      input: z.string().max(32000).default(""),
      own: z.boolean().default(false),
      reasoning: z.string().max(3000).default(""),
      externalEditor: z.boolean().default(false),
      editCount: z.number().int().min(0).max(100000).optional(),
      contest: id.optional(),
    })
    .parse(req.body);
  ensure(
    d.code.trim() && get("problem", d.problem),
    "Problem and code required",
    400,
  );
  ensure(
    d.run || (d.own && d.reasoning.trim().length >= 10),
    "Confirm ownership and explain your reasoning",
    400,
  );
  res.json(atomic(() => {
    const now = Date.now();
    const runtime=active().find(l=>l.name===d.lang);
    ensure(runtime,"Judge offline. Your draft is safe.",503);
    const problem = get("problem",d.problem);
    ensure(problem, "Problem not found", 404);
    if (d.contest !== undefined) authorizeContestJob(req.user.id,d.contest,d.problem,d.run,now);
    ensure(
      all("job").filter((j) => j.user === req.user.id && j.verdict === "Queued").length < 4,
      "Wait for queued work", 429,
    );
    const job = put("job", {
      ...d,
      user: req.user.id,
      date: now,
      version: problem.version,
      runtime: runtime.version,
      verdict: "Queued",
      integrity: d.run ? "Run only" : "Pending",
      history: [],
    });
    if (d.contest !== undefined) recordContestJob(d.contest, job);
    return job;
  }));
});
app.post("/api/job/retry", (req, res) => {
  res.json(
    atomic(() => {
      const j = get("job", id.parse(req.body.id));
      ensure(j && j.user === req.user.id, "Not found", 404);
      ensure(
        j.verdict === "Infrastructure failure" || j.integrity === "Pending",
        "Job does not require retry",
        409,
      );
      if (j.verdict === "Infrastructure failure") j.retry = 0;
      if (j.integrity === "Pending") j.nextCheck = 0;
      return put("job", j);
    }),
  );
});
const reason = z.string().trim().min(5).max(2000);
app.post("/api/appeal", (req, res) =>
  res.json(
    atomic(() => {
      const j = get("job", id.parse(req.body.id));
      ensure(
        j?.user === req.user.id &&
          ["Review", "AI confirmed", "Copy confirmed"].includes(j.integrity),
      );
      j.history.push(["Appeal", reason.parse(req.body.reason), Date.now()]);
      j.integrity = "Review";
      return !!put("job", j);
    }),
  ),
);
app.post("/api/check-duplicate", (req, res) => {
  const b = z
    .object({
      title: z.string().max(120).optional(),
      statement: z.string().max(5000).optional(),
      examples: z
        .array(z.object({ input: z.string(), expected: z.string() }))
        .optional(),
    })
    .parse(req.body);
  res.json(detailedMatches(b));
});
app.post("/api/constraint-check", (req, res) => {
  const b = z
    .object({
      problem: id,
      input: z.string().max(64000),
      expected: z.string().max(5000).optional().default(""),
    })
    .parse(req.body);
  res.json(checkConstraint(b.problem, b.input, b.expected));
});
app.post("/api/ticket", async (req, res) => {
  const { kind, data, file } = req.body;
  ensure(Object.hasOwn(forms, kind), "Unknown form", 400);
  const proof = ["Exam", "Interview"].includes(kind)
    ? await cleanProof(file)
    : null;
  res.json(atomic(() => receive(req.user.id, kind, data, proof)));
});
app.post("/api/evidence/:id/replace", async (req, res) => {
  const n = Number(req.params.id);
  const proof = await cleanProof(req.body.file);
  res.json(
    atomic(() => {
      const t = get("ticket", n);
      ensure(
        t &&
          t.user === req.user.id &&
          ["Exam", "Interview"].includes(t.kind) &&
          ["Pending", "Changes requested"].includes(t.status),
        "Cannot replace evidence on this receipt",
        409,
      );
      db.prepare("INSERT OR REPLACE INTO proof VALUES(?,?,?,?)").run(
        t.id,
        proof.data,
        proof.mime,
        Date.now() + 30 * 86400000,
      );
      t.fileMeta = { mime: proof.mime, size: proof.size, uploadedAt: Date.now() };
      t.history.push(["Pending", "Replacement redacted evidence uploaded", Date.now()]);
      return put("ticket", t);
    }),
  );
});
app.post("/api/decision", (req, res) =>
  res.json(
    atomic(() => {
      const t = get("ticket", id.parse(req.body.id));
      ensure(t);
      decide(t, req.body, req.user);
      return true;
    }),
  ),
);
app.use("/api", (req, res, next) => {
  ensure(["admin", "reviewer"].includes(req.user.role));
  next();
});
app.get("/api/queue", (req, res) =>
  res.json({
    tickets: all("ticket")
      .filter((t) => t.user !== req.user.id)
      .map((t) => ({
        ...t,
        matches:
          t.kind === "Problem"
            ? matches(t.data, t.id).filter((x) => x !== "Receipt " + t.id)
            : [],
        detailedMatches:
          t.kind === "Problem" ? detailedMatches(t.data, t.id) : [],
      })),
    selfTickets: all("ticket")
      .filter((t) => t.user === req.user.id && ["Pending", "Investigating"].includes(t.status))
      .map(({ id, kind, status, data }) => ({
        id,
        kind,
        status,
        label: data.title || (data.problem ? "#" + data.problem : ""),
      })),
    jobs: all("job").filter(
      (j) =>
        !j.run &&
        j.user !== req.user.id &&
        (j.integrity === "Review" || (accepted(j) && !j.grade)),
    ),
    events: all("ticket")
      .filter((t) => t.event && t.status === "Approved")
      .map(({ group, event, id, kind, data }) => ({
        group,
        event,
        id,
        kind,
        problem: data.problem,
      })),
    organizations: {
      companies: all("company"),
      institutions: all("institution"),
    },
  }),
);
app.post("/api/review", (req, res) =>
  res.json(
    atomic(() => {
      const b = req.body,
        j = get("job", id.parse(b.id));
      ensure(j && !j.run && j.user !== req.user.id);
      const why = reason.parse(b.reason);
      if (b.status === "Grade") {
        ensure(accepted(j));
        const tip = b.tip ? z.string().trim().max(400).parse(b.tip) : "";
        ensure(!/```/.test(tip), "Do not include code blocks in post-acceptance guidance", 400);
        const index = z
          .number()
          .int()
          .min(0)
          .max(get("problem", j.problem).approaches.length - 1)
          .parse(b.index);
        j.grade = {
          index,
          parts: z
            .array(z.number().int().min(0).max(25))
            .length(4)
            .parse(b.parts),
          reason: why,
          tip: tip || undefined,
        };
      } else if (b.status === "Clarify") {
        ensure(j.integrity === "Review");
        // Keep status in Review while asking student for an explanation or trace
      } else {
        ensure(j.integrity === "Review");
        j.integrity = z
          .enum(["Clear", "AI confirmed", "Copy confirmed"])
          .parse(b.status);
      }
      j.history.push([b.status, why, Date.now(), req.user.id]);
      return !!put("job", j);
    }),
  ),
);
app.post("/api/evidence-token/:id", (req, res) => {
  const n = Number(req.params.id);
  const t = get("ticket", n);
  ensure(t && ["Exam", "Interview"].includes(t.kind), "Unknown evidence receipt", 404);
  ensure(t.user !== req.user.id, "Cannot review your own evidence", 403);
  const row = db
    .prepare("SELECT id, expires FROM proof WHERE id=? AND expires>?")
    .get(n, Date.now());
  ensure(row, "Evidence unavailable or expired", 404);
  const raw = randomBytes(24).toString("hex");
  const expires = Date.now() + 15 * 60 * 1000;
  db.prepare("INSERT INTO evidence_tokens VALUES(?,?,?,?)").run(
    hash(raw),
    n,
    req.user.id,
    expires,
  );
  res.json({ url: `/api/evidence/${n}?token=${raw}`, expires });
});
app.get("/api/evidence/:id", (req, res) => {
  const n = Number(req.params.id);
  ensure(get("ticket", n)?.user !== req.user.id);
  const file = db
    .prepare("SELECT * FROM proof WHERE id=? AND expires>?")
    .get(n, Date.now());
  ensure(file, "Evidence unavailable", 404);
  db.prepare("insert into audit values(?,?,?)").run(req.user.id, n, Date.now());
  res
    .set("Content-Security-Policy", "default-src 'none'; sandbox")
    .type(file.mime)
    .send(Buffer.from(file.data));
});
app.get("/api/publication", (_req, res) => {
  const problems = all("problem")
    .reverse()
    .map((p) => {
      const jobs = all("job").filter((j) => !j.run && j.problem === p.id);
      const archives = all("archive").filter((a) => a.problem === p.id);
      return {
        id: p.id,
        title: p.title,
        version: p.version,
        difficulty: p.difficulty,
        topic: p.topic,
        testCount: p.tests.length,
        exampleCount: p.examples.length,
        archivedCount: archives.length,
        archives: archives.map((a) => ({
          version: a.version,
          testCount: a.tests?.length || 0,
          archivedAt: a.archivedAt || null,
        })),
        attempts: jobs.length,
        queued: jobs.filter((j) => j.verdict === "Queued").length,
        shifted: jobs.filter((j) => j.previous && j.verdict !== "Queued" && j.previous !== j.verdict).length,
        unchanged: jobs.filter((j) => j.previous && j.verdict === j.previous).length,
      };
    });
  res.json({ problems });
});
app.get("/api/admin/overview", (_req, res) => {
  const now = Date.now();
  const activeProofs = Number(
    db.prepare("SELECT COUNT(*) n FROM proof WHERE expires>?").get(now)?.n || 0,
  );
  const expiringSoon = Number(
    db
      .prepare("SELECT COUNT(*) n FROM proof WHERE expires>? AND expires<=?")
      .get(now, now + 7 * 86400000)?.n || 0,
  );
  const audits = db
    .prepare("SELECT reviewer, ticket, accessed FROM audit ORDER BY accessed DESC LIMIT 50")
    .all()
    .map((row) => ({
      reviewer: row.reviewer,
      reviewerName: get("user", row.reviewer)?.name || "User #" + row.reviewer,
      ticket: row.ticket,
      accessed: row.accessed,
    }));
  const w = get("worker", 1);
  const workerOnline = Boolean(w && now - w.time < 20000);
  const activeLangs = workerOnline ? w.languages : [];
  const pauseFile = process.env.CHECK_PAUSE_FILE;
  res.json({
    users: all("user").map(safeUser).sort((a, b) => a.id - b.id),
    companies: all("company"),
    institutions: all("institution"),
    audits,
    retention: {
      retentionDays: 30,
      activeProofs,
      expiringSoon,
    },
    judge: {
      online: workerOnline,
      lastHeartbeat: w?.time || null,
      checkerOnline: !(pauseFile && existsSync(pauseFile)),
      image: process.env.JUDGE_IMAGE || "codeit:1",
      registryPath: process.env.REGISTRY ? "Custom registry configured" : "judge/languages.json",
      secretsMasked: true,
      limits: {
        executionSeconds: 3,
        compileSeconds: 30,
        goCompileSeconds: 120,
        memoryMiB: 384,
        pids: 48,
        workMiB: 128,
        tmpMiB: 96,
        outputKiB: 64,
      },
      runtimes: configuredLanguages(activeLangs),
    },
  });
});
app.post("/api/organization", (req, res) => {
  ensure(req.user.role === "admin");
  const { kind, name, aliases } = req.body;
  res.json(organization(kind, name, aliases));
});
app.post("/api/admin/role", (req, res) => {
  ensure(req.user.role === "admin");
  const { userId, role } = z
    .object({ userId: id, role: z.enum(["student", "reviewer", "admin"]) })
    .parse(req.body);
  const target = get("user", userId);
  ensure(target, "User not found", 404);
  if (target.role === "admin" && role !== "admin") {
    const admins = all("user").filter((u) => u.role === "admin");
    ensure(admins.length > 1, "Cannot demote the last admin", 409);
  }
  res.json(safeUser(put("user", { ...target, role })));
});
app.post("/api/admin/purge", (_req, res) => {
  ensure(_req.user.role === "admin");
  res.json(purgeExpired());
});
app.use((err, req, res, _next) => {
  if (err instanceof z.ZodError)
    return res.status(400).json({
      error: err.issues
        .map((i) => i.path.join(".") + " " + i.message)
        .join(", "),
    });
  res.status(err.status || 500).json({
    error:
      (err.status && err.status < 500) || err.status === 503
        ? err.message
        : "Service unavailable",
  });
});
// SPA fallback for History API routes
app.use((req, res, next) => {
  if (req.method !== "GET" || req.path.startsWith("/api/") || /\.[a-z0-9]+$/i.test(req.path)) {
    return next();
  }
  res.sendFile(resolve("dist/index.html"));
});
app.listen(port, process.env.HOST || "127.0.0.1", () =>
  console.log("Code it listening on " + port),
);
