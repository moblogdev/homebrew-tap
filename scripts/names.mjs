// What a release's files are called, and what the npm packages made from them are.

/** The systems moblog is built for: npm's name for each, the one in the archives' names, and people's. */
export const systems = [
  { npm: "darwin-arm64", archive: "darwin_arm64", title: "macOS on Apple silicon" },
  { npm: "darwin-x64", archive: "darwin_amd64", title: "macOS on Intel" },
  { npm: "linux-arm64", archive: "linux_arm64", title: "Linux on arm64" },
  { npm: "linux-x64", archive: "linux_amd64", title: "Linux on x86-64" },
  { npm: "win32-arm64", archive: "windows_arm64", title: "Windows on arm64" },
  { npm: "win32-x64", archive: "windows_amd64", title: "Windows on x86-64" },
];

/** The version of a tag: 0.2.0 for v0.2.0, 0.2.0-rc.1 for v0.2.0-rc.1 (a rehearsal). */
export function versionOf(tag) {
  if (!/^v\d+\.\d+\.\d+(-[a-z]+\.\d+)?$/.test(tag ?? "")) throw new Error(`${tag} isn't a version's tag, like v0.2.0`);
  return tag.slice(1);
}

/** The archive of a version for a system. */
export function archiveOf(version, system) {
  return `moblog_${version}_${system.archive}.${system.archive.startsWith("windows") ? "zip" : "tar.gz"}`;
}
