// Prints the Scoop manifest of a release.
//   node scripts/manifest.mjs TAG DIR > bucket/moblog.json   DIR has the release's files
import { execFileSync } from "node:child_process";
import { checked } from "./files.mjs";
import { archiveOf, systems, versionOf } from "./names.mjs";
import { licenceOf } from "./licence.mjs";

const [tag, dir] = process.argv.slice(2);
const version = versionOf(tag);
const sums = checked(dir, version);
const linux = archiveOf(version, systems.find((s) => s.npm === "linux-x64")); // tar can't read the zips everywhere
const licence = licenceOf(execFileSync("tar", ["-xzOf", linux, "LICENSE"], { cwd: dir, encoding: "utf8" }));

const program = (npm) => {
  const file = archiveOf(version, systems.find((s) => s.npm === npm));
  return { url: `https://github.com/moblogdev/homebrew-tap/releases/download/${tag}/${file}`, hash: sums.get(file) };
};

const manifest = {
  "##": "Written by the release workflow (scripts/manifest.mjs). Don't edit it here.",
  version,
  description: "Search, tail and query your apps' logs from the terminal",
  homepage: "https://moblog.dev",
  license: licence,
  architecture: { "64bit": program("win32-x64"), arm64: program("win32-arm64") },
  bin: "moblog.exe",
};
process.stdout.write(`${JSON.stringify(manifest, null, 4)}\n`);
