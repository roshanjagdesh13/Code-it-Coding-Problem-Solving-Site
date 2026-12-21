import assert from "node:assert/strict";
import { execute, registry } from "../judge/docker-runner.mjs";
const python = registry.find((l) => l[0] === "Python");
for (const [code, expected] of [
  ["print(input())", "Passed"],
  ["while True: pass", "Time limit"],
  ['print("A"*100000)', "Output limit"],
  ["x=bytearray(110000000)", "Memory limit"],
  ["raise ValueError()", "Runtime error"],
  ["if )", "Compilation error"],
  [
    'import os; print(os.listdir("/sys/class/net"),os.getuid(),os.path.exists("/app"),os.path.exists("/var/run/docker.sock"))',
    "Passed",
  ],
  [
    'import os; print(open("/sys/fs/cgroup/pids.max").read(),os.statvfs("/work").f_blocks*os.statvfs("/work").f_bsize)',
    "Passed",
  ],
]) {
  const r = await execute(
    python,
    code,
    "123\n",
    false,
    expected === "Memory limit" ? 64 : 384,
  );
  console.log(expected, r.verdict, r.out.slice(0, 120), r.err.slice(0, 150));
  assert.equal(r.verdict, expected);
  if (code.startsWith("print(input")) assert.equal(r.out.trim(), "123");
  if (code.includes("listdir"))
    assert.equal(r.out.trim(), "['lo'] 65534 False False");
  if (code.includes("pids")) assert.match(r.out, /48\s+134217728/);
}
