#!/usr/bin/env bash
# Waits until npm serves these versions, for up to half an hour in all. npm scans what is published, and what is
# approved, before anyone can install it: about 5 minutes, 15 or more for some, longer if a person has to look at it
# (https://github.blog/changelog/2026-07-28-npm-publish-time-malware-scanning-and-dual-use-metadata/). Until then it
# answers that the version doesn't exist.
#   scripts/npm-wait.sh NAME@VERSION...
set -euo pipefail
left=60 # times 30 seconds
for spec in "$@"; do
  until [ "$(npm view "$spec" version 2>/dev/null)" = "${spec##*@}" ]; do
    if [ "$left" = 0 ]; then
      echo "npm-wait: npm still doesn't serve $spec. Run this again once \`npm view $spec\` finds it" >&2
      exit 1
    fi
    left=$((left - 1))
    sleep 30
  done
  echo "$spec is on npm"
done
