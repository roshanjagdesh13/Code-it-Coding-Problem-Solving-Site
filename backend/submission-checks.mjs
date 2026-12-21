import { all } from "./database.mjs";
import { existsSync } from "node:fs";
export function stripStarter(code) {
  return String(code || "")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\/\/[^\n]*/g, " ")
    .replace(/#[^\n]*/g, " ")
    .replace(/\b(import|from|include|using|namespace|package|public|static|void|class|Main|int|main|std|sys|stdin|stdout)\b/gi, " ");
}
export function similarity(a, b, excludeBoilerplate = false) {
  const prep = (s) => (excludeBoilerplate ? stripStarter(s) : String(s || ""));
  const tokens = (s) =>
    new Set(
      prep(s)
        .toLowerCase()
        .replace(/\b(sum|total|add)\b/g, "sum")
        .replace(/\b(unique|distinct|different)\b/g, "distinct")
        .replace(/\b(largest|biggest|maximum)\b/g, "maximum")
        .replace(/\b(contiguous|subarray|segment|window)\b/g, "segment")
        .replace(/\b(equal|balanced|same)\b/g, "balanced")
        .match(/[\p{L}\d]+/gu) || [],
    );
  const x = tokens(a),
    y = tokens(b);
  return (2 * [...x].filter((t) => y.has(t)).length) / (x.size + y.size || 1);
}
export function integrity(s) {
  if (process.env.CHECK_PAUSE_FILE && existsSync(process.env.CHECK_PAUSE_FILE))
    throw Error("Checker offline");
  const previous = all("job").filter(
    (j) =>
      !j.run && j.id !== s.id && j.problem === s.problem && j.lang === s.lang,
  );
  const priorFlag = previous.find(
    (j) =>
      ["AI confirmed", "Copy confirmed", "Review"].includes(j.integrity) &&
      j.code.trim() === s.code.trim(),
  );
  const other = previous.find(
    (j) =>
      j.user !== s.user &&
      s.code.length > 150 &&
      similarity(j.code, s.code, true) > 0.94,
  );
  const otherScore = other ? Math.round(similarity(other.code, s.code, true) * 100) : 0;
  const disclosure =
    /\b(?:generated|written|produced) by (?:an? )?(?:AI|chatgpt|claude|gemini|copilot)\b|\bi (?:used|asked) .{0,25}(?:to generate|to write) (?:this|my) (?:code|solution)/i.test(
      (s.reasoning || "") + " " + (s.code || ""),
    );
  return {
    integrity: disclosure || other || priorFlag ? "Review" : "Clear",
    flags: {
      aiDisclosure: disclosure,
      copyMatchId: other ? other.id : null,
      copySimilarity: otherScore,
      priorFlagId: priorFlag ? priorFlag.id : null,
      externalEditor: !!s.externalEditor,
      editCount: typeof s.editCount === "number" ? s.editCount : null,
    },
    concern: [
      disclosure ? "Possible AI disclosure" : "",
      other ? "Similarity to submission #" + other.id + " (" + otherScore + "%)" : "",
      priorFlag ? "Prior review of matching code #" + priorFlag.id : "",
    ]
      .filter(Boolean)
      .join(" • "),
  };
}
export function accepted(j) {
  return !j.run && j.verdict === "Passed" && j.integrity === "Clear";
}
export function quality(j, p) {
  if (!accepted(j) || !p) return null;
  const grade = j.grade;
  if (!grade)
    return {
      tip:
        "Your " +
        p.topic.toLowerCase() +
        " solution passed. " +
        p.hint +
        " What would change if the input doubled?",
      status: "Awaiting approach review",
    };
  const parts = grade.parts;
  const labels = [
    "time complexity",
    "extra storage",
    "readability",
    "boundary handling",
  ];
  const i = parts.indexOf(Math.min(...parts));
  const defaultTip =
    "Focus on " +
    labels[i] +
    ". " +
    [
      "Which repeated operation grows fastest as the input doubles?",
      "Which stored values do you need to remember from an earlier pass?",
      "Which variable name would make your invariant easier to explain?",
      "What assumption changes on the smallest or largest valid input?",
    ][i];
  return {
    approach: p.approaches[grade.index] || "Documented approach",
    parts,
    score: Math.max(
      1,
      parts.reduce((a, b) => a + b, 0),
    ),
    reason: grade.reason,
    tip: grade.tip || defaultTip,
  };
}
