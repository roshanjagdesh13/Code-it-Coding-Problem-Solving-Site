import { all, get, put, db } from "./database.mjs";
import { similarity } from "./submission-checks.mjs";
import { oracle, valid } from "./problem-catalog.mjs";
import { z } from "zod";
import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
export function ensure(condition, message = "Not permitted", status = 403) {
  if (!condition) throw Object.assign(Error(message), { status });
}
const str = z.string().trim().min(1).max(5000),
  short = str.max(120),
  problem = z.number().int().positive();
const pair = z.object({
  input: z.string().trim().min(1).max(64000),
  expected: str,
});
export const forms = {
  Problem: z.object({
    title: short,
    topic: short,
    difficulty: z.enum(["Easy", "Medium", "Hard"]),
    statement: str,
    constraints: str,
    format: str,
    output: str,
    hint: str,
    privateApproach: str,
    examples: z.array(pair.extend({ why: str })).min(1),
    tests: z.array(pair).min(3),
  }),
  Test: pair.extend({ problem, edge: str }),
  Report: z.object({
    problem,
    category: z.enum([
      "Incorrect tests",
      "Ambiguous wording",
      "Faulty constraints",
      "Broken judging",
      "Duplicate",
      "Other",
    ]),
    description: str,
    steps: str,
    expected: str,
    actual: str,
  }),
  Exam: z.object({
    problem,
    institution: short,
    course: short,
    type: short,
    term: short,
    question: short,
    permission: z.literal(true),
  }),
  Interview: z.object({
    problem,
    company: short,
    role: short,
    period: short,
    round: short,
    description: str,
    permission: z.literal(true),
  }),
};
export async function cleanProof(base64) {
  ensure(typeof base64 === "string" && base64.length > 0, "Evidence required", 400);
  const data = Buffer.from(base64, "base64");
  ensure(data.length <= 3000000, "Maximum 3 MB", 400);
  try {
    if (data.subarray(0, 5).toString() === "%PDF-") {
      const doc = await PDFDocument.load(data, { throwOnInvalidObject: true });
      if (doc.getPageCount() < 1 || doc.getPageCount() > 5) throw Error();
      for (const [, obj] of doc.context.enumerateIndirectObjects()) {
        if (
          /\/(?:JS|JavaScript|Action|AA|OpenAction|EmbeddedFile|Launch|RichMedia|XFA|URI|Filespec|AcroForm|Annots)\b/i.test(
            (obj.dict || obj).toString(),
          )
        )
          throw Error();
      }
      const out = Buffer.from(await doc.save());
      return { data: out, mime: "application/pdf", size: out.length };
    }
    const img = sharp(data, { limitInputPixels: 12000000 });
    const meta = await img.metadata();
    if (!["png", "jpeg"].includes(meta.format)) throw Error();
    const out = await img.rotate().jpeg({ quality: 92 }).toBuffer();
    return { data: out, mime: "image/jpeg", size: out.length };
  } catch {
    ensure(
      false,
      "Blocked file. Supply a clear JPG, PNG or static PDF of up to five pages.",
      400,
    );
  }
}
export const norm = (s) => String(s || "").toLowerCase().replace(/[^\p{L}\d]/gu, "");
export function lookup(kind, name) {
  return all(kind).find((c) =>
    [c.name, ...(c.aliases || [])].some((a) => norm(a) === norm(name)),
  );
}
export function organization(kind, name, aliases) {
  z.enum(["company", "institution"]).parse(kind);
  short.parse(name);
  z.array(short).parse(aliases);
  const old = lookup(kind, name);
  ensure(
    ![name, ...aliases].some(
      (a) =>
        !norm(a) || (lookup(kind, a)?.id && lookup(kind, a).id !== old?.id),
    ),
    "Alias conflict",
    400,
  );
  return put(kind, {
    id: old?.id,
    name: old?.name || name,
    aliases: [...new Set([...(old?.aliases || []), ...aliases])],
  });
}
export function detailedMatches(d, excludeTicketId = null) {
  const results = [];
  const check = (item, kind, label) => {
    const reasons = [];
    let score = 0;
    if (d.title && norm(item.title) === norm(d.title)) {
      reasons.push("Exact normalized title");
      score = 1;
    }
    const sim = d.statement ? similarity(item.statement || "", d.statement) : 0;
    if (sim > 0.42) {
      reasons.push("Statement overlap (" + Math.round(sim * 100) + "%)");
      score = Math.max(score, sim);
    }
    const sharedExamples = (item.examples || []).filter((x) =>
      (d.examples || []).some((y) => x.input === y.input && x.expected === y.expected),
    ).length;
    if (sharedExamples >= 2) {
      reasons.push(sharedExamples + " matching example pairs");
      score = Math.max(score, 0.85);
    }
    if (reasons.length) {
      results.push({ kind, id: item.id, label, reasons, score: Math.round(score * 100) });
    }
  };
  for (const p of all("problem")) check(p, "Published", "#" + p.id + " " + p.title);
  for (const t of all("ticket")) {
    if (t.kind === "Problem" && t.id !== excludeTicketId) {
      check({ ...t.data, id: t.id }, "Pending", "Receipt " + t.id);
    }
  }
  return results.sort((a, b) => b.score - a.score);
}
export function matches(d, excludeTicketId = null) {
  return detailedMatches(d, excludeTicketId).map((x) => x.label);
}
export function checkConstraint(problemId, input, expected = "") {
  const p = get("problem", problemId);
  if (!p) return { ok: false, message: "Unknown problem" };
  const duplicate = [...p.tests, ...p.examples].some(
    (x) => x.input.trim().replace(/\s+/g, " ") === String(input || "").trim().replace(/\s+/g, " "),
  );
  if (duplicate) return { ok: false, duplicate: true, message: "Already covered by an existing sample or test case." };
  if (p.id <= 108) {
    try {
      const refOut = oracle(p.id, String(input || ""));
      if (expected.trim() && !valid(p, String(input || ""), expected, refOut)) {
        return { ok: false, message: "Expected output does not match the verified oracle for this input." };
      }
      return { ok: true, message: "Constraints verified. Input is new and valid for #" + p.id + "." };
    } catch (e) {
      return { ok: false, message: e.message || "Input violates problem constraints." };
    }
  }
  return { ok: true, message: "Community problem — constraints will be manually verified by a reviewer." };
}
export function receive(user, kind, data, file) {
  const d = forms[kind].parse(data);
  if (d.problem) ensure(get("problem", d.problem), "Unknown problem", 400);
  if (kind === "Interview") {
    const c = lookup("company", d.company);
    ensure(c, "Company unavailable", 400);
    d.company = c.name;
  }
  const t = put("ticket", {
    kind,
    user,
    data: d,
    status: "Pending",
    fileMeta: file ? { mime: file.mime, size: file.size, uploadedAt: Date.now() } : undefined,
    history: [["Pending", "Received", Date.now()]],
  });
  if (file)
    db.prepare("INSERT INTO proof VALUES(?,?,?,?)").run(
      t.id,
      file.data,
      file.mime,
      Date.now() + 30 * 86400000,
    );
  return t;
}
function publish(t, b) {
  const d = t.data;
  if (t.kind === "Problem") {
    const { privateApproach, ...p } = d;
    const approaches = z.array(str).min(2).parse(b.approaches);
    ensure(
      new Set([...p.tests, ...p.examples].map((x) => x.input)).size ===
        p.tests.length + p.examples.length,
      "Duplicate tests",
      400,
    );
    t.published = put("problem", {
      ...p,
      approaches,
      version: 1,
      validator: "exact",
    }).id;
  }
  if (t.kind === "Test") {
    const p = get("problem", d.problem);
    ensure(
      ![...p.tests, ...p.examples].some(
        (x) =>
          x.input.trim().replace(/\s+/g, " ") === d.input.replace(/\s+/g, " "),
      ),
      "Already covered",
      400,
    );
    if (p.id <= 108) {
      for (const x of [...p.tests, ...p.examples, d]) {
        let expected;
        try {
          expected = oracle(p.id, x.input);
        } catch {
          ensure(false, "Input violates constraints", 400);
        }
        ensure(
          valid(p, x.input, x.expected, expected),
          "Reference validation failed",
          400,
        );
      }
    } else ensure(b.checked, "Independent manual regression required", 400);
    put("archive", { ...p, id: undefined, problem: p.id, archivedAt: Date.now() });
    p.tests.push({ input: d.input, expected: d.expected });
    p.version++;
    put("problem", p);
    for (const j of all("job").filter((j) => !j.run && j.problem === p.id))
      put("job", {
        ...j,
        previous: j.verdict,
        verdict: "Queued",
        results: [],
        retry: 0,
      });
  }
}
export function decide(t, b, user) {
  const status = z
    .enum([
      "Approved",
      "Rejected",
      "Changes requested",
      "Merged",
      "Investigating",
      "Resolved",
      "Revoked",
      "Withdrawn",
    ])
    .parse(b.status);
  const reason = str.parse(b.reason);
  if (status === "Withdrawn")
    ensure(
      t.user === user.id &&
        (["Exam", "Interview"].includes(t.kind) ||
          (!t.published && t.status !== "Approved")),
    );
  else ensure(user.role !== "student" && user.id !== t.user);
  const evidence = ["Exam", "Interview"].includes(t.kind);
  ensure(
    !["Withdrawn", "Revoked", "Merged"].includes(t.status) &&
      (!["Approved", "Resolved"].includes(t.status) ||
        (evidence && ["Revoked", "Withdrawn", "Merged"].includes(status))),
    "Closed",
    409,
  );
  if (status === "Approved") {
    ensure(
      b.checked === true,
      "Verify all fields and test coverage first",
      400,
    );
    if (evidence) {
      ensure(
        db
          .prepare("SELECT id FROM proof WHERE id=? AND expires>?")
          .get(t.id, Date.now()) &&
          db
            .prepare("SELECT * FROM audit WHERE reviewer=? AND ticket=?")
            .get(user.id, t.id),
        "View valid evidence first",
        400,
      );
      ensure(
        b.match === true && b.proof === true,
        "Proof and match both required",
        400,
      );
      const d = t.data;
      t.group = t.kind === "Exam" ? short.parse(b.canonical) : d.company;
      t.event = short.parse(b.event);
      t.checks = { proof: true, match: true };
    } else publish(t, b);
  }
  if (status === "Merged") {
    const target = get("ticket", z.number().int().parse(b.target));
    ensure(
      target &&
        target.id !== t.id &&
        target.kind === t.kind &&
        target.status === "Approved" &&
        target.data.problem === t.data.problem,
      "Select an approved matching receipt",
      400,
    );
    t.target = target.id;
    if (evidence) {
      ensure(t.status === "Approved");
      t.group = target.group;
      t.event = target.event;
    }
  }
  if (["Revoked", "Withdrawn", "Rejected"].includes(status)) {
    db.prepare("DELETE FROM proof WHERE id=?").run(t.id);
    db.prepare("DELETE FROM evidence_tokens WHERE ticket=?").run(t.id);
  }
  t.status = status;
  t.history.push([status, reason, Date.now(), user.id]);
  put("ticket", t);
}
export function counts() {
  const groups = new Map();
  for (const t of all("ticket")) {
    if (
      !t.event ||
      !["Approved", "Merged"].includes(t.status) ||
      (t.status === "Merged" && get("ticket", t.target)?.status !== "Approved")
    )
      continue;
    const name =
      lookup(t.kind === "Exam" ? "institution" : "company", t.group)?.name ||
      t.group;
    const key = [t.data.problem, t.kind, norm(name)].join("/");
    const g = groups.get(key) || {
      problem: t.data.problem,
      kind: t.kind,
      name,
      events: new Set(),
      votes: new Set(),
    };
    g.events.add(norm(t.event));
    g.votes.add(norm(t.event) + "/" + t.user);
    groups.set(key, g);
  }
  return [...groups.values()].map((g) => ({
    ...g,
    events: g.events.size,
    votes: g.votes.size,
  }));
}
export function buildNotifications(userId) {
  const readSet = new Set(get("notif_read", userId)?.ids || []);
  const items = [];
  for (const t of all("ticket").filter((x) => x.user === userId)) {
    t.history.forEach(([status, reason, date], idx) => {
      if (idx === 0 && status === "Pending") return;
      const nid = `t-${t.id}-${idx}`;
      const pTitle = t.data.title || (t.data.problem ? `#${t.data.problem}` : "");
      items.push({
        id: nid,
        kind: status === "Changes requested" ? "Changes requested" : t.kind + " update",
        tone:
          status === "Approved" || status === "Resolved"
            ? "success"
            : status === "Rejected" || status === "Revoked"
              ? "error"
              : "warning",
        title: `${t.kind} #${t.id} ${pTitle} · ${status}`,
        body: reason,
        date,
        read: readSet.has(nid),
        href:
          ["Exam", "Interview"].includes(t.kind)
            ? `/evidence/receipt/${t.id}`
            : "/contribute/mine",
      });
    });
  }
  for (const j of all("job").filter((x) => !x.run && x.user === userId)) {
    if (j.previous && j.verdict !== "Queued") {
      const nid = `j-rejudge-${j.id}-v${j.version}`;
      items.push({
        id: nid,
        kind: "Rejudging update",
        tone: j.verdict === "Passed" ? "success" : "warning",
        title: `#${j.problem} rejudged (v${j.version})`,
        body: `Attempt #${j.id}: ${j.previous} → ${j.verdict}.`,
        date: j.date,
        read: readSet.has(nid),
        href: `/workspace/${j.problem}/history`,
      });
    }
    (j.history || []).forEach(([status, reason, date], idx) => {
      const nid = `j-${j.id}-${idx}`;
      items.push({
        id: nid,
        kind: status === "Grade" ? "Approach feedback" : status === "Clear" ? "Appeal cleared" : "Authorship update",
        tone:
          status === "Clear" || status === "Grade"
            ? "success"
            : status === "AI confirmed" || status === "Copy confirmed"
              ? "error"
              : "primary",
        title:
          status === "Grade"
            ? `Approach rubric added for #${j.problem}`
            : `Attempt #${j.id} · ${status}`,
        body: reason,
        date,
        read: readSet.has(nid),
        href:
          status === "Grade"
            ? `/workspace/${j.problem}/submission/${j.id}/feedback`
            : status === "Appeal" || status === "Clarify"
              ? `/appeal/${j.id}`
              : `/review/submission/${j.id}`,
      });
    });
  }
  return items.sort((a, b) => (b.date || 0) - (a.date || 0));
}
