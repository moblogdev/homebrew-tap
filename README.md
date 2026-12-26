# moblog's command line

[moblog](https://moblog.dev) keeps the logs of your apps. This repository has the releases of its command line,
their Homebrew formula and their Scoop manifest.

## Install

| | |
|---|---|
| macOS and Linux, with [Homebrew](https://brew.sh) | `brew install moblogdev/tap/moblog` |
| Windows, with [Scoop](https://scoop.sh) | `scoop bucket add moblog https://github.com/moblogdev/homebrew-tap`, then `scoop install moblog` |
| macOS, Linux and Windows, with Node | `npm install -g @moblog/cli` |
| macOS and Linux, with a script | `curl -fsSL https://moblog.dev/install.sh \| sh` |

Then `moblog login`, which you approve in your browser. The [guide](https://moblog.dev/guide#terminal) has the rest.

It is one program that needs nothing else, for x86-64 and arm64. Homebrew also installs its completions for bash, zsh
and fish. The [script](https://moblog.dev/install.sh) puts the program in `~/.local/bin`, never asks for sudo, and is
short enough to read first.

## Upgrade or remove

| Installed with | Upgrade | Remove |
|---|---|---|
| Homebrew | `brew upgrade moblogdev/tap/moblog` | `brew uninstall moblog` |
| Scoop | `scoop update moblog` | `scoop uninstall moblog` |
| npm | `npm install -g @moblog/cli@latest` | `npm uninstall -g @moblog/cli` |
| the script | run it again | `rm ~/.local/bin/moblog` |

## By hand

Each [release](https://github.com/moblogdev/homebrew-tap/releases) has an archive for each system, and
`checksums.txt` with their SHA-256 sums. To check one on Linux (on macOS, `shasum -a 256`):

```sh
sha256sum --check --ignore-missing checksums.txt
```

## Help

Write to hello@moblog.dev, also about security.

---

## How a version is released

The program is built elsewhere: moblog's code isn't public. From there on, everything happens here.

1. moblog's release job makes a **draft** release here and starts the workflow [`check`](.github/workflows/check.yml).
   It tries the files, and the npm packages made from them, on macOS, Linux and Windows, on both processors. When they
   work, the draft loses its "(not tested yet)".
2. Someone publishes the draft.
3. The workflow [`release`](.github/workflows/release.yml) then writes [`Formula/moblog.rb`](Formula) and
   [`bucket/moblog.json`](bucket), publishes the npm packages, and installs that version on clean machines with
   Homebrew, Scoop, npm and the script ([`install`](.github/workflows/install.yml)). A rehearsal, like `v0.2.0-rc.1`,
   leaves the formula, the manifest and npm's `latest` alone.
4. `@moblog/cli` is staged on npm: someone approves it there with two-factor authentication, and runs `install` again.

npm scans every package before anyone can install it, which takes about 5 minutes, sometimes 15 or more. Both workflows
wait for it. If npm keeps one for longer, they stop and say which: run them again once `npm view` finds it.

`@moblog/cli` is a [launcher](npm/cli/bin/moblog.js) that runs the program of one of six packages
(`@moblog/cli-darwin-arm64` and the like): npm installs only the one for your system. No package has install scripts.

- `scripts/npm-setup.sh` was run once, so npm trusts `release.yml` to publish them. There is no npm token.
- `node --test scripts/*.test.mjs` tests the scripts and the launcher (it needs `python3` and `zip`).
