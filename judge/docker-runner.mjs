import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
export const registry = JSON.parse(
  readFileSync(process.env.REGISTRY || "judge/languages.json", "utf8"),
);
const CATEGORIES = {
  C: "Compiled",
  "C++": "Compiled",
  Go: "Compiled",
  Java: "Compiled",
  Rust: "Compiled",
  Python: "Interpreted",
  JavaScript: "Interpreted",
  Lua: "Interpreted",
  Ruby: "Interpreted",
  Perl: "Interpreted",
  PHP: "Interpreted",
  Scheme: "Functional",
  OCaml: "Functional",
  Haskell: "Functional",
};
export function configuredLanguages(activeList = []) {
  const byName = new Map(activeList.map((l) => [l.name, l.version]));
  return registry.map((entry) => {
    const name = entry[0];
    const active = byName.has(name);
    return {
      name,
      category: CATEGORIES[name] || "General",
      compileSeconds: entry[5] || 30,
      compiled: Boolean(entry[2]),
      active,
      version: active ? byName.get(name) : null,
      statusReason: active ? "Probed and active" : "Unavailable — worker offline or probe not passed",
    };
  });
}
function docker(...args) {
  return process.platform === "win32"
    ? spawn("wsl.exe", ["-d", "Ubuntu", "--exec", "docker", ...args], {
        windowsHide: true,
      })
    : spawn("docker", args);
}
const encode = (s) => Buffer.from(s).toString("base64");
export async function execute(
  lang,
  source,
  input,
  probe = false,
  memoryMiB = 384,
) {
  const compileSeconds = lang[5] || 30;
  const [, version, compile, run] = lang,
    name = "codeit-" + randomUUID();
  const script = `read -r src; printf %s "$src" | base64 -d > main || exit 120
read -r data; printf %s "$data" | base64 -d > input || exit 120
${probe ? "(" + version + ") 2>&1 | head -1; echo" : ""}
${compile ? "timeout -s KILL " + compileSeconds + ' sh -c "' + compile + '" </dev/null || exit 121' : ""}
echo READY >&2
timeout -s KILL 3 ${run} < input; result=$?; if grep -q "^oom_kill [1-9]" /sys/fs/cgroup/memory.events; then exit 122; fi; exit $result`;
  const started = Date.now();
  const child = docker(
    "run",
    "--pull=never",
    "--name",
    name,
    "--network=none",
    "--read-only",
    "--cap-drop=ALL",
    "--security-opt=no-new-privileges",
    "--pids-limit=48",
    "--memory=" + memoryMiB + "m",
    "--memory-swap=" + memoryMiB + "m",
    "--cpus=1",
    "--ulimit",
    "nofile=128:128",
    "--tmpfs",
    "/work:rw,exec,nosuid,size=128m,mode=1777",
    "--tmpfs",
    "/tmp:rw,noexec,nosuid,size=96m,mode=1777",
    "--workdir",
    "/work",
    "--user",
    "65534:65534",
    "--log-driver=none",
    "-i",
    process.env.JUDGE_IMAGE || "codeit:1",
    "sh",
    "-c",
    script,
  );
  let out = "",
    err = "",
    failure = "",
    bytes = 0;
  function stop(reason) {
    if (!failure) {
      failure = reason;
      docker("rm", "-f", name).on("error", () => child.kill());
    }
  }
  const timer = setTimeout(
    () => stop("Infrastructure failure"),
    (compileSeconds + 20) * 1000,
  );
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (b) => {
      if ((bytes += b.length) > 65536) return stop("Output limit");
      if (stream === child.stdout) out += b;
      else err += b;
    });
  child.stdin.on("error", () => {});
  child.stdin.end(encode(source) + "\n" + encode(input) + "\n");
  const rc = await new Promise((resolve) => {
    child.on("error", () => resolve(125));
    child.on("close", resolve);
  });
  const elapsedMs = Date.now() - started;
  clearTimeout(timer);
  let oom = "";
  if (rc === 137) {
    const inspect = docker("inspect", "-f", "{{.State.OOMKilled}}", name);
    inspect.stdout.on("data", (b) => (oom += b));
    await new Promise((resolve) => {
      inspect.on("error", resolve);
      inspect.on("close", resolve);
    });
  }
  docker("rm", "-f", name).on("error", () => {});
  const verdict =
    failure ||
    (!err.includes("READY") && rc !== 121 ? "Infrastructure failure" : null) ||
    ([125, 126, 127, 120, null].includes(rc)
      ? "Infrastructure failure"
      : rc === 122
        ? "Memory limit"
        : rc === 121
          ? "Compilation error"
          : rc === 137
            ? oom.trim() === "true"
              ? "Memory limit"
              : "Time limit"
            : rc
              ? /SyntaxError|syntax error/i.test(err)
                ? "Compilation error"
                : "Runtime error"
              : "Passed");
  return { verdict, out, err: err.replace("READY", "").trim(), elapsedMs };
}
export async function discover() {
  const enabled = [];
  const todo = [...registry];
  await Promise.all(
    [1, 2].map(async () => {
      while (todo.length) {
        const l = todo.shift(),
          r = await execute(l, l[4], "739\n", true);
        const lines = r.out.trim().split(/\r?\n/).filter(Boolean);
        if (
          r.verdict === "Passed" &&
          lines.length === 2 &&
          lines[1].trim() === "739"
        )
          enabled.push({ name: l[0], version: lines[0] });
        else console.error(l[0], r);
      }
    }),
  );
  return enabled.sort((a, b) => a.name.localeCompare(b.name));
}
