// Crisp inline SVG icons (zero external font-icon dependency, works offline/sandboxed)
const PATHS = {
  play: '<polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none"/>',
  arrow_back: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
  arrow_forward: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  search_off: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/><path d="M8 8l6 6M14 8l-6 6"/>',
  bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  check_circle: '<circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/>',
  error: '<circle cx="12" cy="12" r="9"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
  science: '<path d="M9 3h6"/><path d="M10 3v6L5 19a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-10V3"/><path d="M7.5 14h9"/>',
  terminal: '<polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/>',
  fullscreen: '<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>',
  tune: '<line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/><circle cx="9" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="18" r="2" fill="currentColor"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
  chevron_down: '<path d="m6 9 6 6 6-6"/>',
  code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
  hourglass: '<path d="M5 2h14"/><path d="M5 22h14"/><path d="M17 2v5a5 5 0 0 1-10 0V2"/><path d="M7 22v-5a5 5 0 0 1 10 0v5"/>',
  fact_check: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 1.5 1.5L11 8"/><path d="M14 9h3"/><path d="M7 15h10"/>',
  post_add: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/>',
  playlist_add: '<line x1="3" y1="7" x2="15" y2="7"/><line x1="3" y1="12" x2="11" y2="12"/><line x1="3" y1="17" x2="11" y2="17"/><path d="m14 16 2 2 4-4"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
  edit_note: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  list_alt: '<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="7" y1="9" x2="17" y2="9"/><line x1="7" y1="13" x2="17" y2="13"/><line x1="7" y1="17" x2="12" y2="17"/>',
  insights: '<polyline points="4 17 9 12 13 15 20 7"/><polyline points="16 7 20 7 20 11"/>',
  add_circle: '<circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>',
  mail_check: '<path d="M22 13V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v12c0 1.1.9 2 2 2h8"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/><path d="m16 19 2 2 4-4"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
};

export function icon(name, cls = "") {
  const p = PATHS[name] || "";
  return `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}

// Minimal I/O starter skeletons (strictly input/output stubs, never solution code)
export const STARTERS = {
  Python: "import sys\n\ndef main():\n    data = sys.stdin.read().split()\n    if not data:\n        return\n    n = int(data[0])\n    nums = list(map(int, data[1:1 + n]))\n    # Write your approach here\n    print(0)\n\nif __name__ == '__main__':\n    main()\n",
  JavaScript: "'use strict';\nconst fs = require('fs');\nconst tokens = fs.readFileSync(0, 'utf8').trim().split(/\\s+/);\nconst n = Number(tokens[0]);\nconst nums = tokens.slice(1, 1 + n).map(Number);\n// Write your approach here\nconsole.log(0);\n",
  C: "#include <stdio.h>\n\nint main(void) {\n    int n;\n    if (scanf(\"%d\", &n) != 1) return 0;\n    // Read n values and write your approach here\n    printf(\"0\\n\");\n    return 0;\n}\n",
  "C++": "#include <iostream>\n#include <vector>\n\nint main() {\n    std::ios::sync_with_stdio(false);\n    std::cin.tie(nullptr);\n    int n;\n    if (!(std::cin >> n)) return 0;\n    std::vector<int> nums(n);\n    for (int i = 0; i < n; ++i) std::cin >> nums[i];\n    // Write your approach here\n    std::cout << 0 << '\\n';\n    return 0;\n}\n",
  Java: "import java.io.*;\nimport java.util.*;\n\nclass Main {\n    public static void main(String[] args) throws Exception {\n        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));\n        String first = br.readLine();\n        if (first == null) return;\n        int n = Integer.parseInt(first.trim());\n        // Read n values and write your approach here\n        System.out.println(0);\n    }\n}\n",
  Go: "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n)\n\nfunc main() {\n\tin := bufio.NewReader(os.Stdin)\n\tvar n int\n\tfmt.Fscan(in, &n)\n\tnums := make([]int, n)\n\tfor i := 0; i < n; i++ {\n\t\tfmt.Fscan(in, &nums[i])\n\t}\n\t// Write your approach here\n\tfmt.Println(0)\n}\n",
  Rust: "use std::io::{self, Read};\n\nfn main() {\n    let mut buf = String::new();\n    io::stdin().read_to_string(&mut buf).unwrap();\n    let mut it = buf.split_whitespace();\n    let n: usize = it.next().unwrap_or(\"0\").parse().unwrap_or(0);\n    let _nums: Vec<i64> = it.take(n).filter_map(|s| s.parse().ok()).collect();\n    // Write your approach here\n    println!(\"0\");\n}\n",
  Lua: "local n = io.read('*n')\nif not n then return end\n-- Read values and write your approach here\nprint(0)\n",
  Ruby: "tokens = STDIN.read.split.map(&:to_i)\nexit if tokens.empty?\nn = tokens[0]\nnums = tokens[1, n]\n# Write your approach here\nputs 0\n",
  Perl: "use strict;\nuse warnings;\nmy $all = do { local $/; <STDIN> };\nmy @t = grep { length } split /\\s+/, ($all // '');\nexit unless @t;\n# Write your approach here\nprint \"0\\n\";\n",
  PHP: "<?php\n$tokens = preg_split('/\\s+/', trim(stream_get_contents(STDIN)));\nif (!$tokens || $tokens[0] === '') exit;\n$n = (int)$tokens[0];\n// Write your approach here\necho \"0\\n\";\n",
  Scheme: "(let ((n (read)))\n  (when (number? n)\n    ;; Write your approach here\n    (display 0)\n    (newline)))\n",
};
