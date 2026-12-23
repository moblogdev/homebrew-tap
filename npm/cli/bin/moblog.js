#!/usr/bin/env node
"use strict";

// Runs moblog's program for this system. npm installs it beside this package, from one of its optional dependencies
// (@moblog/cli-darwin-arm64 and the like).
const { spawn } = require("node:child_process");
const { accessSync, closeSync, constants, openSync } = require("node:fs");

const windows = process.platform === "win32";
const system = `${process.platform}-${process.arch}`;
const args = process.argv.slice(2);

let program;
try {
  program = require.resolve(`@moblog/cli-${system}/bin/moblog${windows ? ".exe" : ""}`);
} catch {
  console.error(
    /^(darwin|linux|win32)-(x64|arm64)$/.test(system)
      ? `moblog: @moblog/cli-${system} isn't installed. npm leaves it out with --omit=optional, and a node_modules folder copied from another system doesn't have it. Install @moblog/cli again on this one.`
      : `moblog: there is no moblog for ${system}, only for macOS, Linux and Windows on x64 and arm64.`,
  );
  process.exit(1);
}

// This process becomes the program (Node 22.15 and later), so signals, input and the exit code are the program's own.
if (process.execve && !windows) {
  let runs = true;
  try {
    accessSync(program, constants.X_OK);
  } catch {
    runs = false;
  }
  if (runs) process.execve(program, [program, ...args], process.env);
}

// Elsewhere it waits for the program, and passes on what only this process was sent.
const child = spawn(program, args, { stdio: "inherit" });
child.on("error", (e) => {
  console.error(`moblog: couldn't run ${program}: ${e.message}`);
  process.exit(1);
});
child.on("exit", (code, signal) => {
  if (!signal) process.exit(code);
  process.removeAllListeners(signal);
  process.kill(process.pid, signal);
});
for (const signal of ["SIGTERM", "SIGHUP"]) process.on(signal, () => child.kill(signal));
// Ctrl-C in a terminal reaches the program too, and a second one makes it stop at once: pass it on only without one.
process.on("SIGINT", () => {
  if (windows) return;
  try {
    closeSync(openSync("/dev/tty", "r"));
  } catch {
    child.kill("SIGINT");
  }
});
