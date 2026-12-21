/** @type {Array<[string,string,string,string,string,(a:number[])=>number,string,string,string]>} */
const specs = [
  [
    "Distinct Signals",
    "Sets",
    "Easy",
    "Count how many different integers appear in the signal.",
    "Print the distinct count.",
    (a) => new Set(a).size,
    "Compare how membership changes as values repeat.",
    "A set with at most n entries • expected O(n) time, O(n) space",
    "Sort and count transitions • O(n log n) time, O(log n) stack",
  ],
  [
    "Peak Frequency",
    "Maps",
    "Easy",
    "Find the largest number of occurrences of any single value.",
    "Print the maximum frequency.",
    (a) => Math.max(...a.map((x) => a.filter((y) => y === x).length)),
    "Which summary needs updating when a value arrives?",
    "Frequency map • expected O(n) time, O(n) space",
    "Sorted runs • O(n log n) time, O(log n) stack",
  ],
  [
    "Longest Rising Run",
    "Arrays",
    "Easy",
    "Find the length of the longest contiguous strictly increasing segment.",
    "Print its length.",
    (a) => {
      let k = 0;
      return Math.max(...a.map((x, i) => (k = x > a[i - 1] ? k + 1 : 1)));
    },
    "Think about what ends a run.",
    "Rolling length • O(n) time, O(1) space",
    "Run lengths table • O(n) time, O(n) space",
  ],
  [
    "Balance Point",
    "Prefix sums",
    "Medium",
    "Find a position where the sum strictly to its left equals the sum strictly to its right. Empty sides sum to zero.",
    "Print the first such zero-based index, or -1.",
    (a) => a.findIndex((x, i) => 2 * sum(a.slice(0, i)) + x === sum(a)),
    "What can the total tell you about one side?",
    "Running sums • O(n) time, O(1) space",
    "Prefix table • O(n) time, O(n) space",
  ],
  [
    "Zero Sum Windows",
    "Prefix sums",
    "Medium",
    "Count contiguous nonempty segments whose sum is zero.",
    "Print the number of segments.",
    (a) => {
      let n = 0;
      for (let i = 0; i < a.length; i++) {
        let s = 0;
        for (let x of a.slice(i)) if (!(s += x)) n++;
      }
      return n;
    },
    "Compare cumulative totals at two boundaries.",
    "Prefix frequencies • expected O(n) time, O(n) space",
    "Enumerate starts with rolling totals • O(n²) time, O(1) space",
  ],
  [
    "Inversion Count",
    "Sorting",
    "Hard",
    "Count pairs of indices i < j where the earlier value is strictly larger.",
    "Print the number of pairs.",
    (a) => sum(a.map((x, i) => a.slice(i + 1).filter((y) => x > y).length)),
    "How could ordered halves help count crossing pairs?",
    "Merge counting • O(n log n) time, O(n) space",
    "Pair scan • O(n²) time, O(1) space",
  ],
  [
    "Any Peak",
    "Arrays",
    "Medium",
    "Return any index whose value is at least as large as each existing immediate neighbor.",
    "Print one zero-based peak index.",
    (a) => a.indexOf(Math.max(...a)),
    "Consider the direction of a slope.",
    "Binary search • O(log n) comparisons after reading, O(1) extra space",
    "Maximum scan • O(n) time, O(1) extra space",
  ],
  [
    "Best Stretch",
    "Dynamic programming",
    "Medium",
    "Find the largest possible sum of a contiguous nonempty segment.",
    "Print the maximum sum.",
    (a) => {
      let s = 0;
      return Math.max(...a.map((x) => (s = x + Math.max(0, s))));
    },
    "Can a negative prefix improve a future sum?",
    "Rolling optimum • O(n) time, O(1) space",
    "Divide and conquer • O(n log n) time, O(log n) stack",
  ],
];
const sum = (a) => a.reduce((x, y) => x + y, 0);
export const parse = (s) => s.trim().split(/\s+/).slice(1).map(Number);
export function oracle(id, input) {
  const a = parse(input);
  if (
    !/^\d+\n-?\d+( -?\d+)*$/.test(input.trim()) ||
    a.length !== Number(input.split("\n")[0]) ||
    a.length > 2000 ||
    a.some((x) => Math.abs(x) > 10000)
  )
    throw Error("Input outside constraints");
  return String(specs[id - 101][5](a));
}
export function valid(p, input, output, expected) {
  if (p.validator === "peak") {
    const a = parse(input),
      i = Number(output);
    return (
      /^\d+$/.test(output.trim()) &&
      i < a.length &&
      [a[i - 1], a[i + 1]].every((x) => x === undefined || x <= a[i])
    );
  }
  return output.trim() === expected.trim();
}
export function catalog() {
  return specs.map(
    (
      [title, topic, difficulty, statement, output, solve, hint, ...approaches],
      i,
    ) => {
      const sample = [2, 1, 2, 3, -1, 1],
        make = (a) => ({
          input: a.length + "\n" + a.join(" "),
          expected: String(solve(a)),
        });
      const notes = [
        "The different values are 1, 2, 3 and −1.",
        "Both 1 and 2 occur twice.",
        "The run 1, 2, 3 has length three.",
        "At index 2 (value 2), left sum 2 + 1 = 3 equals right sum 3 − 1 + 1 = 3.",
        "Only the final pair sums to zero.",
        "Each smaller value contributes once per larger predecessor.",
        "The value 3 exceeds both neighbors.",
        "The first four values sum to eight.",
      ];
      return {
        id: i + 101,
        title,
        topic,
        difficulty,
        statement,
        output,
        hint,
        approaches,
        version: 1,
        validator: i === 6 ? "peak" : "exact",
        constraints: "1 ≤ n ≤ 2000, −10000 ≤ each value ≤ 10000",
        format:
          "n on the first line, then n space-separated integers on the second.",
        examples: [
          { ...make(sample), why: notes[i] },
          { ...make([7]), why: "A single element has no neighbors or pairs." },
        ],
        tests: [
          [0],
          [-10000, 10000],
          [-5, -5, -1],
          [3, 3, 3, 3],
          [1, -1, 1, -1, 0],
          Array.from({ length: 2000 }, (_, j) => ((j * 3571) % 199) - 99),
        ].map(make),
      };
    },
  );
}
