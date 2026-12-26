#!/usr/bin/env bash
# Installs moblog on this machine and checks that it works. The workflows run it on clean ones.
#   scripts/try.sh files TAG DIR        a release's files, and the npm packages made from them
#   scripts/try.sh npm TAG [TARBALL]    from npm (@moblog/cli itself from TARBALL, while it waits for its approval)
#   scripts/try.sh curl TAG             with https://moblog.dev/install.sh
#   scripts/try.sh brew TAG [FORMULA]   with Homebrew (FORMULA, for a rehearsal: it never gets to the tap)
#   scripts/try.sh scoop TAG [MANIFEST] with Scoop, on Windows (MANIFEST, for a rehearsal too)
# npm and files install into a temporary folder; brew installs, and uninstalls at the end; scoop installs Scoop itself into
# a temporary folder, and leaves that folder in the user's PATH.
set -euo pipefail
cd "$(dirname "$0")/.."
way=$1 tag=$2 from=${3:-}
version=${tag#v}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
unset MOBLOG_API_KEY MOBLOG_API_URL MOBLOG_PROFILE
export MOBLOG_CONFIG=$tmp/config.json

fail() { echo "try: $way: $*" >&2; exit 1; }

# works COMMAND: it is this version, and says so when nobody is logged in.
works() {
  local out code=0
  out=$("$1" version --client) || fail "$1 doesn't run"
  [[ $out == "moblog $tag ("*")" ]] || fail "$1 is $out, want $tag"
  out=$("$1" whoami 2>&1) || code=$?
  [[ $code = 3 && $out == *"not logged in"* ]] || fail "$1 whoami: exit $code: $out"
  echo "try: $way: $("$1" version --client) works"
}

# With npm's own prefix elsewhere, so nothing on this machine changes.
npm_global() {
  npm install --global --prefix "$tmp/npm" --no-audit --no-fund "$@" >"$tmp/log" 2>&1 || { cat "$tmp/log" >&2; fail "npm install"; }
  if [ -d "$tmp/npm/bin" ]; then works "$tmp/npm/bin/moblog"; else works "$tmp/npm/moblog"; fi
}

case $way in
  files)
    case $(uname -s) in Darwin) os=darwin ;; Linux) os=linux ;; *) os=windows ;; esac
    # What this machine is, also under an emulated shell (Git's bash on Windows for arm64).
    arch=$(node -p process.arch)
    name=moblog_${version}_${os}_${arch/x64/amd64}
    mkdir "$tmp/files"
    if [ "$os" = windows ]; then
      "$(cygpath -S)/tar" -xf "$from/$name.zip" -C "$tmp/files" # Windows' own tar reads zips
    else
      tar -xzf "$from/$name.tar.gz" -C "$tmp/files"
    fi
    for f in LICENSE THIRD_PARTY_LICENSES completions/moblog.{bash,zsh,fish}; do
      [ -s "$tmp/files/$f" ] || fail "$name has no $f"
    done
    bash -n "$tmp/files/completions/moblog.bash"
    works "$tmp/files/moblog"
    node scripts/npm.mjs "$tag" "$from" "$tmp/packages"
    npm_global "$tmp/packages/moblog-cli-$version.tgz" "$tmp/packages/moblog-cli-$(node -p 'process.platform + "-" + process.arch')-$version.tgz"
    ;;
  npm)
    case $from in '' | /*) ;; *) from=$PWD/$from ;; esac # to npm, packages/x.tgz isn't a file
    npm_global "${from:-@moblog/cli@$version}"
    ;;
  curl)
    curl -fsSL https://moblog.dev/install.sh | MOBLOG_VERSION=$tag MOBLOG_INSTALL_DIR=$tmp/bin sh
    works "$tmp/bin/moblog"
    # Without a version, the newest that isn't a rehearsal.
    if [[ $tag != *-* ]]; then
      curl -fsSL https://moblog.dev/install.sh | MOBLOG_INSTALL_DIR=$tmp/latest sh
      works "$tmp/latest/moblog"
    fi
    ;;
  brew)
    formula=moblogdev/tap/moblog
    if [ -n "$from" ]; then
      formula=moblogdev/rehearsal/moblog
      brew tap-new --no-git moblogdev/rehearsal >/dev/null
      cp "$from" "$(brew --repository moblogdev/rehearsal)/Formula/moblog.rb"
    fi
    brew install "$formula"
    works "$(brew --prefix)/bin/moblog"
    for f in etc/bash_completion.d/moblog share/zsh/site-functions/_moblog share/fish/vendor_completions.d/moblog.fish; do
      [ -s "$(brew --prefix)/$f" ] || fail "no $f"
    done
    brew test "$formula"
    brew uninstall "$formula"
    [ -z "$from" ] || brew untap moblogdev/rehearsal
    ;;
  scoop)
    export SCOOP
    SCOOP=$(cygpath -w "$tmp/scoop")
    ps() { powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "\$ErrorActionPreference = 'Stop'; $1; exit \$LASTEXITCODE"; }
    # -RunAsAdmin: Scoop refuses an administrator, which CI's machines are, without it.
    ps "& ([scriptblock]::Create((irm https://get.scoop.sh))) -RunAsAdmin"
    scoop="& '$SCOOP\\shims\\scoop.ps1'"
    if [ -n "$from" ]; then
      manifest=$(cygpath -wa "$from")
    else
      manifest=moblog/moblog
      ps "$scoop bucket add moblog https://github.com/moblogdev/homebrew-tap"
    fi
    ps "$scoop install '$manifest'"
    works "$tmp/scoop/shims/moblog.exe"
    ps "$scoop uninstall moblog"
    ;;
  *) fail "files, npm, curl, brew or scoop" ;;
esac
