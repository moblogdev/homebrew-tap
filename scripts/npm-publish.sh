#!/usr/bin/env bash
# Publishes the packages scripts/npm.mjs made: the systems' ones at once, and
# @moblog/cli, which asks for them, staged: a person approves it on npmjs.com
# with two-factor authentication. Run again, it goes on where it stopped.
#   scripts/npm-publish.sh TAG DIR   DIR has the .tgz files
set -euo pipefail
version=${1#v} dir=$2
case $dir in /*) ;; *) dir=$PWD/$dir ;; esac # to npm, packages/x.tgz is a repository on GitHub, not a file
tag=latest
case $version in *-*) tag=next ;; esac # a rehearsal: npm install -g @moblog/cli@next

there() { [ "$(npm view "$1@$version" version 2>/dev/null)" = "$version" ]; }

systems=(darwin-arm64 darwin-x64 linux-arm64 linux-x64 win32-arm64 win32-x64)
specs=()
for system in "${systems[@]}"; do
  name=@moblog/cli-$system
  specs+=("$name@$version")
  if there "$name"; then
    echo "$name@$version is on npm already"
  elif ! npm publish "$dir/moblog-cli-$system-$version.tgz" --access public --tag "$tag"; then
    echo "npm-publish: if an earlier run published $name@$version, npm is still scanning it:" \
      "run this again once \`npm view $name@$version\` finds it" >&2
    exit 1
  fi
done
# @moblog/cli asks for exactly these: nobody should be able to approve it while they can't be installed.
"$(dirname "$0")/npm-wait.sh" "${specs[@]}"

if there @moblog/cli; then
  echo "@moblog/cli@$version is on npm already"
  exit 0
fi
if ! out=$(npm stage publish "$dir/moblog-cli-$version.tgz" --access public --tag "$tag" 2>&1); then
  echo "$out"
  grep -qiE 'E409|already (exists|staged)' <<<"$out" || exit 1
fi
echo "$out"
cat >>"${GITHUB_STEP_SUMMARY:-/dev/stdout}" <<SUMMARY
### Approve @moblog/cli $version on npm

It is staged: nobody can install it until a maintainer approves it, at
https://www.npmjs.com/package/@moblog/cli (Staged) or with \`npm stage list @moblog/cli\` and \`npm stage approve <id>\`.
Then run the workflow \`install\` with the same tag: it waits until npm has scanned it, and installs it on clean machines.
SUMMARY
