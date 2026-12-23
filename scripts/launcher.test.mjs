// npm/cli/bin/moblog.js, with a stand-in for moblog's program: as it runs from Node 22.15 on (the process becomes the
// program), and as before (it waits for it). Windows has the second way; there, `try.sh files` runs the real one.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";

const root = mkdtempSync(join(tmpdir(), "moblog-launcher-"));
after(() => rmSync(root, { recursive: true }));
const launcher = join(root, "node_modules/@moblog/cli/bin/moblog.js");
const beside = join(root, `node_modules/@moblog/cli-${process.platform}-${process.arch}`);
cpSync("npm/cli", join(root, "node_modules/@moblog/cli"), { recursive: true });
mkdirSync(join(beside, "bin"), { recursive: true });
writeFileSync(
  join(beside, "bin/moblog"),
  `#!${process.execPath}
const [what, ...rest] = process.argv.slice(2);
if (what === "args") console.log(JSON.stringify([rest, process.env.GREETING]));
if (what === "exit") process.exit(Number(rest[0]));
if (what === "echo") process.stdin.pipe(process.stdout);
if (what === "die") process.kill(process.pid, "SIGKILL");
if (what === "wait") {
  let times = 0;
  process.on("SIGINT", () => { if (times++ === 0) setTimeout(() => { console.log("SIGINT x" + times); process.exit(0); }, 400); });
  process.on("SIGTERM", () => { console.log("SIGTERM"); process.exit(0); });
  setTimeout(() => process.exit(9), 20_000);
  console.log("ready");
}
`,
  { mode: 0o755 },
);

/** Loaded before the launcher: an older Node, or another system. */
const before = (name, code) => {
  writeFileSync(join(root, name), code);
  return ["--require", join(root, name)];
};
const older = before("older.cjs", "process.execve = undefined;");
const freebsd = before("freebsd.cjs", 'Object.defineProperty(process, "platform", { value: "freebsd" });');

/** What Ctrl-C does in a terminal: presses it once the program is ready, and prints what came of it. */
const terminal = `
import os, pty, sys
pid, fd = pty.fork()
if pid == 0: os.execv(sys.argv[1], sys.argv[1:])
out = b""
pressed = False
while True:
    try: chunk = os.read(fd, 1024)
    except OSError: break
    if not chunk: break
    out += chunk
    if b"ready" in out and not pressed:
        pressed = True
        os.write(fd, b"\\x03")
print(out.decode())
sys.exit(os.waitstatus_to_exitcode(os.waitpid(pid, 0)[1]))
`;

for (const [way, node] of [
  ["becomes the program", []],
  ["waits for the program", older],
]) {
  describe(`the launcher ${way}`, { skip: way.startsWith("becomes") && !process.execve }, () => {
    const run = (args, options) => spawnSync(process.execPath, [...node, launcher, ...args], { encoding: "utf8", ...options });

    it("passes arguments, the environment, input and the exit code", () => {
      const args = run(["args", "a b", "", "--x='y'", "é"], { env: { ...process.env, GREETING: "hello you" } });
      assert.deepEqual([JSON.parse(args.stdout), args.stderr, args.status], [[["a b", "", "--x='y'", "é"], "hello you"], "", 0]);
      assert.equal(run(["exit", "3"]).status, 3);
      assert.equal(run(["echo"], { input: "through a pipe\n" }).stdout, "through a pipe\n");
      assert.equal(run(["die"]).signal, "SIGKILL");
    });

    it("Ctrl-C in a terminal reaches the program once", () => {
      const r = spawnSync("python3", ["-c", terminal, process.execPath, ...node, launcher, "wait"], { encoding: "utf8" });
      assert.match(r.stdout, /SIGINT x1\b/, r.stderr);
      assert.equal(r.status, 0);
    });

    for (const [signal, said] of [["SIGTERM", "SIGTERM"], ["SIGINT", "SIGINT x1"]]) {
      it(`${signal} sent to it, with no terminal, reaches the program`, async () => {
        const child = spawn(process.execPath, [...node, launcher, "wait"], { detached: true, stdio: ["ignore", "pipe", "inherit"] });
        let out = "";
        for await (const chunk of child.stdout) {
          out += chunk;
          if (out === "ready\n") child.kill(signal);
        }
        assert.equal(out, `ready\n${said}\n`);
      });
    }
  });
}

it("says what to do when the system's package isn't there, or doesn't exist", () => {
  const other = spawnSync(process.execPath, [...freebsd, launcher], { encoding: "utf8" });
  assert.deepEqual([other.status, other.stderr.includes("there is no moblog for freebsd-")], [1, true]);
  rmSync(beside, { recursive: true });
  const missing = spawnSync(process.execPath, [launcher], { encoding: "utf8" });
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /^moblog: @moblog\/cli-\S+ isn't installed\..* Install @moblog\/cli again/);
});
