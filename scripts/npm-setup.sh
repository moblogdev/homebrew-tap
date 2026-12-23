#!/usr/bin/env bash
# Once, and again if a system is added: npm lets a workflow publish only
# packages that exist and trust it. This publishes an empty 0.0.1 of each
# package that isn't on npm yet, then has npm trust release.yml: to publish the
# systems' packages, and only to stage @moblog/cli, which a person approves.
#   scripts/npm-setup.sh --dry-run   shows what it would do
#   scripts/npm-setup.sh             in a terminal, by someone who may publish under @moblog
# npm asks for two-factor authentication: let it skip that for 5 minutes, or it
# asks for every package.
set -euo pipefail
dry=${1:-}
case $dry in '' | --dry-run) ;; *) echo "npm-setup: only --dry-run" >&2; exit 2 ;; esac
repository=moblogdev/homebrew-tap
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
npm whoami >/dev/null || { echo "npm-setup: log in first (npm login)" >&2; exit 1; }

names=(@moblog/cli)
for system in darwin-arm64 darwin-x64 linux-arm64 linux-x64 win32-arm64 win32-x64; do names+=("@moblog/cli-$system"); done

new=()
for name in "${names[@]}"; do
  if npm view "$name" name >/dev/null 2>&1; then
    echo "$name is on npm"
    continue
  fi
  new+=("$name")
  mkdir "$tmp/package"
  cat >"$tmp/package/package.json" <<JSON
{
  "name": "$name",
  "version": "0.0.1",
  "description": "A placeholder: moblog's command line is on its way, see https://moblog.dev",
  "homepage": "https://moblog.dev",
  "repository": { "type": "git", "url": "git+https://github.com/$repository.git" }
}
JSON
  printf '# %s\n\nA placeholder. The first version of moblog'"'"'s command line is on its way: https://moblog.dev\n' "$name" >"$tmp/package/README.md"
  (cd "$tmp/package" && npm publish --access public ${dry:+"$dry"})
  rm -rf "$tmp/package"
done
if [ -n "$dry" ]; then
  echo "Would publish ${#new[@]} of ${#names[@]}, then have npm trust $repository's release.yml for each"
  exit 0
fi

for name in "${names[@]}"; do
  may=--allow-publish
  [ "$name" != @moblog/cli ] || may=--allow-stage-publish
  # A package published just now may take a moment to be found.
  for try in 1 2 3 4 5 6; do
    if npm trust github "$name" --repo "$repository" --file release.yml "$may" --yes; then break; fi
    [ "$try" != 6 ] || echo "npm-setup: $name: see 'npm trust list $name'; it may be trusted already" >&2
    sleep 5
  done
done
