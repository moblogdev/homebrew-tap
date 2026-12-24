// The scripts that change releases and npm, with stand-ins for gh and npm that keep GitHub's and npm's side in a file.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { archiveOf, systems } from "./names.mjs";

const tmp = mkdtempSync(join(tmpdir(), "moblog-publish-"));
after(() => rmSync(tmp, { recursive: true }));
const sha = (data) => createHash("sha256").update(data).digest("hex");

/** A folder with a stand-in command, and the state it keeps. */
function standIn(name, command, code, state) {
  const dir = join(tmp, name);
  mkdirSync(dir);
  const file = join(dir, "state.json");
  writeFileSync(file, JSON.stringify(state));
  writeFileSync(
    join(dir, command),
    `#!${process.execPath}
const fs = require("node:fs"), { spawnSync } = require("node:child_process"), { createHash } = require("node:crypto");
const args = process.argv.slice(2), file = ${JSON.stringify(file)}, state = JSON.parse(fs.readFileSync(file, "utf8"));
const save = () => fs.writeFileSync(file, JSON.stringify(state)), stop = (code, text) => { console.error(text); process.exit(code); };
${code}`,
    { mode: 0o755 },
  );
  // Nobody waits: sleep only moves the clock.
  writeFileSync(join(dir, "clock"), "0");
  writeFileSync(join(dir, "sleep"), `#!/bin/sh\necho $(($(cat '${dir}/clock') + $1)) >'${dir}/clock'\n`, { mode: 0o755 });
  const env = { ...process.env, PATH: `${dir}:${process.env.PATH}`, GITHUB_REPOSITORY: "o/r", GITHUB_STEP_SUMMARY: join(dir, "summary") };
  return {
    run: (script, ...a) => spawnSync(`scripts/${script}`, a, { encoding: "utf8", env }),
    state: () => JSON.parse(readFileSync(file, "utf8")),
  };
}

const gh = `
if (args.shift() !== "api") stop(2, "only gh api");
const has = (flag) => { const i = args.indexOf(flag); return i < 0 ? undefined : args.splice(i, 2)[1]; };
const jq = has("--jq"), input = has("--input"), method = has("--method") ?? (input ? "POST" : "GET");
has("-H"); if (args[0] === "--paginate") args.shift();
const url = args[0], id = Number(url.match(/releases\\/(\\d+)/)?.[1]), release = state.releases.find((r) => r.id === id);
const answer = (o) => {
  if (!jq) return console.log(JSON.stringify(o));
  const r = spawnSync("jq", ["-r", jq], { input: JSON.stringify(o), encoding: "utf8" });
  process.stdout.write(r.stdout); process.exit(r.status);
};
if (method === "DELETE") { state.releases = state.releases.filter((r) => r.id !== id); save(); }
else if (method === "POST" && url.startsWith("https://uploads.github.com/repos/o/r/releases/")) {
  const data = fs.readFileSync(input), name = new URL(url).searchParams.get("name");
  const digest = state.spoil === name ? "0".repeat(64) : createHash("sha256").update(data).digest("hex");
  release.assets.push({ name, digest: "sha256:" + digest }); save(); answer({});
} else if (method === "POST" && url === "repos/o/r/releases") {
  const id = (state.next ??= 1000 + state.releases.length);
  state.next += 1;
  const made = { id, author: { login: "github-actions[bot]" }, html_url: "https://github.com/o/r/releases/" + id,
    upload_url: "https://uploads.github.com/repos/o/r/releases/" + id + "/assets{?name,label}", assets: [], ...JSON.parse(fs.readFileSync(0, "utf8")) };
  state.releases.push(made); save(); answer(made);
} else if (url === "repos/o/r/releases?per_page=100") answer(state.releases);
else if (release) answer(release);
else stop(1, "404 " + url);
`;

describe("ready.sh", () => {
  const files = join(tmp, "files");
  mkdirSync(files);
  let sums = "";
  for (const s of systems) {
    const name = archiveOf("1.2.3", s);
    writeFileSync(join(files, name), name);
    sums += `${sha(name)}  ${name}\n`;
  }
  writeFileSync(join(files, "checksums.txt"), sums);
  const notes = "Notes with `code`, \"quotes\"\n\nand a last line";
  const releases = [
    { id: 1, tag_name: "v1.2.2", draft: false, name: "moblog 1.2.2" },
    { id: 7, tag_name: "v1.2.3", draft: true, name: "moblog 1.2.3 (not tested yet)", body: notes, prerelease: false },
    { id: 5, tag_name: "v1.2.3", draft: true, name: "moblog 1.2.3", body: "of an earlier build", prerelease: false },
    { id: 6, tag_name: "v1.3.0", draft: true, name: "moblog 1.3.0 (not tested yet)" },
  ];

  it("leaves one draft for the tag, with the same notes and files, and touches no other release", () => {
    const github = standIn("ready", "gh", gh, { releases });
    const r = github.run("ready.sh", "v1.2.3", "7", files);
    assert.equal(r.status, 0, r.stderr);
    const left = github.state().releases;
    assert.deepEqual(left.map((x) => [x.id, x.name]), [[1, "moblog 1.2.2"], [6, "moblog 1.3.0 (not tested yet)"], [1004, "moblog 1.2.3"]]);
    const { body, draft, prerelease, target_commitish, assets } = left[2];
    assert.deepEqual([body, draft, prerelease, target_commitish], [notes, true, false, "main"]);
    assert.equal(assets.length, 7);
    assert.equal(r.stdout.trim(), "https://github.com/o/r/releases/1004");
  });

  it("a rehearsal stays one, and its notes say so once, however often it is tried", () => {
    const github = standIn("rehearsal", "gh", gh, { releases: [{ ...releases[1], prerelease: true }] });
    assert.equal(github.run("ready.sh", "v1.2.3", "7", files).status, 0);
    const said = [[1001, true, `> This is a rehearsal of 1.2.3, not a version to use. The commands below install finished versions only.\n\n${notes}`]];
    const left = () => github.state().releases.map((x) => [x.id, x.prerelease, x.body]);
    assert.deepEqual(left(), said);
    assert.equal(github.run("ready.sh", "v1.2.3", "1001", files).status, 0);
    assert.deepEqual(left(), said.map(([, ...rest]) => [1002, ...rest]));
  });

  it("keeps the tested draft, and only it, when a file changed on the way", () => {
    const github = standIn("spoiled", "gh", gh, { releases, spoil: "moblog_1.2.3_linux_arm64.tar.gz" });
    const r = github.run("ready.sh", "v1.2.3", "7", files);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /the files changed on the way/);
    assert.deepEqual(github.state().releases.map((x) => x.id), [1, 7, 5, 6]);
  });
});

const npm = `
state.calls.push(args.join(" ").replace(/\\S*\\/(?=[^/]*\\.tgz)/, "")); save();
const [what] = args, spec = args.find((a) => a.includes("@moblog/") || a.endsWith(".tgz")) ?? "";
// To npm, packages/x.tgz is a repository on GitHub, not a file.
if (spec.endsWith(".tgz") && !/^[./]/.test(spec)) stop(128, "npm error command git ls-remote ssh://git@github.com/" + spec + ".git");
const name = spec.endsWith(".tgz") ? spec.replace(/.*\\/moblog-cli/, "@moblog/cli").replace(/-(\\d+\\.\\d+\\.\\d+.*)\\.tgz$/, "@$1") : spec;
// npm serves a version once it has scanned it: \`from\` has the second it does, for those published here.
const clock = Number(fs.readFileSync(__dirname + "/clock", "utf8")), from = (state.from ??= {});
if (what === "view") { if (state.on.includes(name) || from[name] <= clock) console.log(name.split("@").pop()); else stop(1, "E404"); }
else if (what === "publish") {
  if (state.on.includes(name) || name in from) stop(1, "npm error it was published before");
  from[name] = clock + (state.scan ?? 0); save();
}
else if (what === "stage") { if (state.staged) stop(1, "npm error code E409\\nalready staged"); if (state.refuse) stop(1, "npm error code E401"); state.staged = name; save(); console.log("staged with id 1"); }
else stop(2, "npm " + args.join(" "));
`;

describe("npm-publish.sh", () => {
  const names = systems.map((s) => `@moblog/cli-${s.npm}`);
  const did = (n) => n.state().calls.filter((c) => !c.startsWith("view"));

  it("publishes the systems' packages, then stages @moblog/cli", () => {
    const n = standIn("npm", "npm", npm, { calls: [], on: [] });
    const r = n.run("npm-publish.sh", "v1.2.3", "packages");
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(did(n), [
      ...systems.map((s) => `publish moblog-cli-${s.npm}-1.2.3.tgz --access public --tag latest`),
      "stage publish moblog-cli-1.2.3.tgz --access public --tag latest",
    ]);
    assert.match(readFileSync(join(tmp, "npm/summary"), "utf8"), /Approve @moblog\/cli 1\.2\.3 on npm/);
  });

  it("a rehearsal doesn't become npm's latest", () => {
    const n = standIn("next", "npm", npm, { calls: [], on: [] });
    assert.equal(n.run("npm-publish.sh", "v1.2.3-rc.1", "packages").status, 0);
    assert.equal(did(n).length, 7);
    assert.ok(did(n).every((c) => c.endsWith("--tag next")), did(n).join("\n"));
  });

  it("run again, goes on where it stopped", () => {
    const some = names.slice(0, 4).map((x) => `${x}@1.2.3`);
    const n = standIn("again", "npm", npm, { calls: [], on: some });
    assert.equal(n.run("npm-publish.sh", "v1.2.3", "packages").status, 0);
    assert.deepEqual(did(n).map((c) => c.split(" ")[0]), ["publish", "publish", "stage"]);
    assert.equal(n.run("npm-publish.sh", "v1.2.3", "packages").status, 0, "while it waits for its approval");
    const all = standIn("done", "npm", npm, { calls: [], on: ["@moblog/cli", ...names].map((x) => `${x}@1.2.3`) });
    assert.equal(all.run("npm-publish.sh", "v1.2.3", "packages").status, 0);
    assert.deepEqual(did(all), []);
  });

  it("waits while npm scans what it published, and only then stages @moblog/cli", () => {
    const n = standIn("scan", "npm", npm, { calls: [], on: [], scan: 16 * 60 });
    const r = n.run("npm-publish.sh", "v1.2.3", "packages");
    assert.equal(r.status, 0, r.stderr);
    const calls = n.state().calls;
    assert.ok(calls.indexOf("stage publish moblog-cli-1.2.3.tgz --access public --tag latest") > calls.lastIndexOf(`view ${names[5]}@1.2.3 version`));
    assert.equal(did(n).length, 7);
  });

  it("gives up on a version npm keeps, says which, and stages nothing", () => {
    const n = standIn("held", "npm", npm, { calls: [], on: names.slice(1).map((x) => `${x}@1.2.3`), scan: 1e9 });
    const r = n.run("npm-publish.sh", "v1.2.3", "packages");
    assert.equal(r.status, 1);
    assert.match(r.stderr, /@moblog\/cli-darwin-arm64@1\.2\.3/);
    assert.deepEqual(did(n).map((c) => c.split(" ")[0]), ["publish"]);
  });

  it("run again during the scan, says to wait instead of only npm's refusal", () => {
    const n = standIn("early", "npm", npm, { calls: [], on: [], from: { "@moblog/cli-darwin-arm64@1.2.3": 1e9 } });
    const r = n.run("npm-publish.sh", "v1.2.3", "packages");
    assert.equal(r.status, 1);
    assert.match(r.stderr, /published before[^]*npm view @moblog\/cli-darwin-arm64@1\.2\.3/);
    assert.deepEqual(did(n).map((c) => c.split(" ")[0]), ["publish"]);
  });

  it("fails when npm refuses", () => {
    const n = standIn("refused", "npm", npm, { calls: [], on: names.map((x) => `${x}@1.2.3`), refuse: true });
    const r = n.run("npm-publish.sh", "v1.2.3", "packages");
    assert.deepEqual([r.status, r.stdout.includes("E401")], [1, true]);
  });
});
