// The formula, the Scoop manifest and the npm packages of a made-up release, and what is refused.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, it } from "node:test";
import { archiveOf, systems, versionOf } from "./names.mjs";

const tmp = mkdtempSync(join(tmpdir(), "moblog-release-"));
after(() => rmSync(tmp, { recursive: true }));

/** A release's files in a folder of their own. */
function release(name, version, { licence = "MIT License\n\nCopyright" } = {}) {
  const dir = join(tmp, name);
  const work = join(tmp, `${name}-work`);
  mkdirSync(dir);
  mkdirSync(join(work, "completions"), { recursive: true });
  let sums = "";
  for (const system of systems) {
    const zip = system.archive.startsWith("windows");
    const program = zip ? "moblog.exe" : "moblog";
    writeFileSync(join(work, program), `the program for ${system.archive}`, { mode: 0o755 });
    writeFileSync(join(work, "LICENSE"), licence);
    writeFileSync(join(work, "THIRD_PARTY_LICENSES"), "theirs");
    const file = archiveOf(version, system);
    const [command, args] = zip ? ["zip", ["-q"]] : ["tar", ["-czf"]];
    execFileSync(command, [...args, join(dir, file), program, "LICENSE", "THIRD_PARTY_LICENSES"], { cwd: work });
    sums += `${createHash("sha256").update(readFileSync(join(dir, file))).digest("hex")}  ${file}\n`;
  }
  writeFileSync(join(dir, "checksums.txt"), sums);
  return dir;
}
const script = (name, ...args) => spawnSync(process.execPath, [`scripts/${name}`, ...args], { encoding: "utf8" });

it("the formula has each system's archive and its checksum", () => {
  const dir = release("good", "1.2.3");
  const { stdout, status } = script("formula.mjs", "v1.2.3", dir);
  assert.equal(status, 0);
  assert.match(stdout, /^ {2}version "1\.2\.3"\n {2}license "MIT"$/m);
  const sums = Object.fromEntries(
    readFileSync(join(dir, "checksums.txt"), "utf8").trim().split("\n").map((l) => l.split("  ").reverse()),
  );
  const found = [...stdout.matchAll(/url "(.*)"\n\s+sha256 "(.*)"/g)].map((m) => [m[1], m[2]]);
  const at = "https://github.com/moblogdev/homebrew-tap/releases/download/v1.2.3/moblog_1.2.3_";
  assert.deepEqual(
    found,
    ["darwin_arm64", "darwin_amd64", "linux_arm64", "linux_amd64"].map((s) => [`${at}${s}.tar.gz`, sums[`moblog_1.2.3_${s}.tar.gz`]]),
  );
});

it("the Scoop manifest has both Windows archives and their checksums", () => {
  const dir = release("scoop", "1.2.3");
  const { stdout, status, stderr } = script("manifest.mjs", "v1.2.3", dir);
  assert.equal(status, 0, stderr);
  const sums = readFileSync(join(dir, "checksums.txt"), "utf8");
  const { version, license, bin, architecture } = JSON.parse(stdout);
  assert.deepEqual([version, license, bin, Object.keys(architecture)], ["1.2.3", "MIT", "moblog.exe", ["64bit", "arm64"]]);
  for (const [name, system] of [["64bit", "windows_amd64"], ["arm64", "windows_arm64"]]) {
    const { url, hash } = architecture[name];
    assert.equal(url, `https://github.com/moblogdev/homebrew-tap/releases/download/v1.2.3/moblog_1.2.3_${system}.zip`);
    assert.match(sums, new RegExp(`^${hash}  moblog_1\\.2\\.3_${system}\\.zip$`, "m"));
  }
});

it("the npm packages: the program for each system, and @moblog/cli that asks for exactly them", () => {
  const out = join(tmp, "packages");
  const { status, stderr } = script("npm.mjs", "v1.2.3", release("npm", "1.2.3"), out);
  assert.equal(status, 0, stderr);
  assert.deepEqual(readdirSync(out).sort(), ["", ...systems.map((s) => `-${s.npm}`)].map((s) => `moblog-cli${s}-1.2.3.tgz`).sort());
  const read = (tgz, file) => execFileSync("tar", ["-xzOf", join(out, tgz), `package/${file}`], { encoding: "utf8" });
  const cli = JSON.parse(read("moblog-cli-1.2.3.tgz", "package.json"));
  assert.deepEqual(cli.optionalDependencies, Object.fromEntries(systems.map((s) => [`@moblog/cli-${s.npm}`, "1.2.3"])));
  assert.equal(cli.scripts, undefined);
  for (const s of systems) {
    const tgz = `moblog-cli-${s.npm}-1.2.3.tgz`;
    const { name, version, os, cpu, license, scripts } = JSON.parse(read(tgz, "package.json"));
    assert.deepEqual([name, version, `${os}-${cpu}`, license, scripts], [`@moblog/cli-${s.npm}`, "1.2.3", s.npm, "MIT", undefined]);
    assert.equal(read(tgz, `bin/moblog${os[0] === "win32" ? ".exe" : ""}`), `the program for ${s.archive}`);
    assert.match(execFileSync("tar", ["-tvzf", join(out, tgz)], { encoding: "utf8" }), /^-rwxr-xr-x .*bin\/moblog/m);
    assert.equal(read(tgz, "LICENSE").startsWith("MIT License"), true);
  }
});

it("refuses files that aren't what checksums.txt says, or not all there", () => {
  const changed = release("changed", "1.2.3");
  appendFileSync(join(changed, "moblog_1.2.3_linux_amd64.tar.gz"), "x");
  assert.match(script("formula.mjs", "v1.2.3", changed).stderr, /moblog_1\.2\.3_linux_amd64\.tar\.gz doesn't match checksums\.txt/);
  const missing = release("missing", "1.2.3");
  rmSync(join(missing, "moblog_1.2.3_windows_arm64.zip"));
  for (const name of ["formula.mjs", "manifest.mjs"]) assert.match(script(name, "v1.2.3", missing).stderr, /the release has .*want/);
  const extra = release("extra", "1.2.3");
  writeFileSync(join(extra, "notes.txt"), "");
  assert.match(script("npm.mjs", "v1.2.3", extra, join(tmp, "none")).stderr, /the release has .*notes\.txt/);
  assert.match(script("formula.mjs", "v1.2.4", release("other", "1.2.3")).stderr, /checksums\.txt lists .*want moblog_1\.2\.4/);
});

it("refuses a licence it doesn't know, and a tag that isn't a version's", () => {
  assert.match(script("formula.mjs", "v1.2.3", release("theirs", "1.2.3", { licence: "All rights reserved\n" })).stderr, /starts with "All rights reserved"/);
  for (const tag of ["1.2.3", "v1.2", "v1.2.3; echo", "../v1.2.3", "v1.2.3-", undefined]) assert.throws(() => versionOf(tag));
  assert.deepEqual(["v0.2.0", "v0.2.0-rc.1"].map(versionOf), ["0.2.0", "0.2.0-rc.1"]);
});
