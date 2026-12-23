// A release's files, checked.
//   node scripts/files.mjs TAG DIR [ID]   downloads them into DIR and checks them
// Of the published release with that tag; or of the one with that ID, a draft, which GitHub shows only to a GH_TOKEN
// that can write to this repository.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, mkdirSync, openSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { pathToFileURL } from "node:url";
import { archiveOf, systems, versionOf } from "./names.mjs";

/** The SHA-256 of each archive in dir, by name: those checksums.txt says, once the files match it and none is missing. */
export function checked(dir, version) {
  const sums = new Map();
  for (const line of readFileSync(join(dir, "checksums.txt"), "utf8").trim().split("\n")) {
    const [sum, name] = line.split(/\s+/);
    sums.set(name, sum);
  }
  const want = systems.map((s) => archiveOf(version, s)).sort();
  const said = [...sums.keys()].sort();
  const here = readdirSync(dir).filter((f) => f !== "checksums.txt").sort();
  for (const [what, names] of Object.entries({ "checksums.txt lists": said, "the release has": here })) {
    if (names.join() !== want.join()) throw new Error(`${what} ${names.join(", ") || "nothing"}; want ${want.join(", ")}`);
  }
  for (const [name, sum] of sums) {
    const got = createHash("sha256").update(readFileSync(join(dir, name))).digest("hex");
    if (got !== sum) throw new Error(`${name} doesn't match checksums.txt`);
  }
  return sums;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [tag, dir, id] = process.argv.slice(2);
  const version = versionOf(tag);
  const releases = `repos/${process.env.GITHUB_REPOSITORY || "moblogdev/homebrew-tap"}/releases`;
  const release = JSON.parse(execFileSync("gh", ["api", `${releases}/${id || `tags/${tag}`}`], { encoding: "utf8" }));
  if (release.tag_name !== tag) throw new Error(`release ${id} is ${release.tag_name}, not ${tag}`);
  mkdirSync(dir, { recursive: true });
  for (const asset of release.assets) {
    const file = openSync(join(dir, basename(asset.name)), "w");
    execFileSync("gh", ["api", "-H", "Accept: application/octet-stream", `${releases}/assets/${asset.id}`], {
      stdio: ["ignore", file, "inherit"],
    });
    closeSync(file);
  }
  console.log(`${checked(dir, version).size} archives of ${tag}, as checksums.txt says`);
}
