// Makes the npm packages of a release: @moblog/cli, and one per system with its program.
//   node scripts/npm.mjs TAG DIR OUT   DIR has the release's files; OUT gets a .tgz for each package
// Nothing runs when they are installed: npm picks the system's package by its os and cpu.
import { execFileSync, execSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { checked } from "./files.mjs";
import { licenceOf } from "./licence.mjs";
import { archiveOf, systems, versionOf } from "./names.mjs";

const [tag, dir, out] = process.argv.slice(2);
const version = versionOf(tag);
checked(dir, version);
const packages = resolve(out);
const work = join(packages, "packages");
rmSync(work, { recursive: true, force: true });

// Windows' own tar, not the one Git brings. It reads zips, as macOS' does; Linux' can't.
const tar = process.platform === "win32" ? join(process.env.SystemRoot, "System32", "tar.exe") : "tar";

/** Extracts files of an archive into a folder. */
function extract(archive, files, to) {
  mkdirSync(to, { recursive: true });
  cpSync(join(dir, archive), join(to, archive));
  const unzip = archive.endsWith(".zip") && process.platform === "linux";
  const [command, args] = unzip ? ["unzip", ["-q", "-o", archive]] : [tar, ["-xf", archive]];
  execFileSync(command, [...args, ...files], { cwd: to, stdio: "inherit" });
  rmSync(join(to, archive));
}

/** Writes a package's package.json, and packs it into out. */
function pack(folder, manifest) {
  writeFileSync(join(folder, "package.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  // Through a shell: on Windows npm is a script.
  execSync(`npm pack --silent --pack-destination "${packages}"`, { cwd: folder, stdio: "inherit" });
}

const about = (license) => ({
  version,
  license,
  homepage: "https://moblog.dev",
  bugs: { email: "hello@moblog.dev" },
  repository: { type: "git", url: "git+https://github.com/moblogdev/homebrew-tap.git" },
});

let license;
for (const system of systems) {
  const folder = join(work, system.npm);
  const [os, cpu] = system.npm.split("-");
  const program = os === "win32" ? "moblog.exe" : "moblog";
  extract(archiveOf(version, system), [program, "LICENSE", "THIRD_PARTY_LICENSES"], folder);
  mkdirSync(join(folder, "bin"));
  renameSync(join(folder, program), join(folder, "bin", program));
  license = licenceOf(readFileSync(join(folder, "LICENSE"), "utf8"));
  writeFileSync(
    join(folder, "README.md"),
    `# @moblog/cli-${system.npm}\n\nmoblog's command line for ${system.title}. Install [\`@moblog/cli\`](https://www.npmjs.com/package/@moblog/cli) instead: it brings the one for your system.\n`,
  );
  pack(folder, {
    name: `@moblog/cli-${system.npm}`,
    description: `moblog's command line for ${system.title}: install @moblog/cli instead`,
    ...about(license),
    os: [os],
    cpu: [cpu],
    preferUnplugged: true,
  });
}

const folder = join(work, "cli");
cpSync("npm/cli", folder, { recursive: true });
cpSync(join(work, systems[0].npm, "LICENSE"), join(folder, "LICENSE"));
pack(folder, {
  name: "@moblog/cli",
  description: "Your logs, in your terminal: search, tail and query them with moblog's command line",
  keywords: ["moblog", "logs", "logging", "cli", "observability"],
  ...about(license),
  bin: { moblog: "bin/moblog.js" },
  engines: { node: ">=18" },
  optionalDependencies: Object.fromEntries(systems.map((s) => [`@moblog/cli-${s.npm}`, version])),
});
rmSync(work, { recursive: true });
