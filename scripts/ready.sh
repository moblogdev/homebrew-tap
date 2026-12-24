#!/usr/bin/env bash
# Turns a draft that was tested into one ready to publish: the same files and
# notes, in a draft made by this workflow, so no one's name is on the release,
# and without "(not tested yet)" in its name. Then it deletes the first one.
#   scripts/ready.sh TAG ID DIR   ID is the tested draft, DIR has its files
set -euo pipefail
tag=$1 id=$2 dir=$3
releases=repos/$GITHUB_REPOSITORY/releases
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

gh api "$releases/$id" >"$tmp/tested.json"
# A rehearsal has the notes of the version it is for, and their commands don't install it.
rehearsal="> This is a rehearsal of $(sed 's/^v//; s/-.*//' <<<"$tag"), not a version to use. The commands below install finished versions only."
jq -j --arg rehearsal "$rehearsal" \
  'if .prerelease and (.body | startswith($rehearsal) | not) then "\($rehearsal)\n\n\(.body)" else .body end' \
  "$tmp/tested.json" >"$tmp/notes.md"
jq -n --arg tag "$tag" --arg name "moblog ${tag#v}" --rawfile notes "$tmp/notes.md" \
  --argjson prerelease "$(jq .prerelease "$tmp/tested.json")" \
  '{tag_name: $tag, target_commitish: "main", name: $name, body: $notes, draft: true, prerelease: $prerelease}' |
  gh api "$releases" --input - >"$tmp/ready.json"
ready=$(jq .id "$tmp/ready.json")
upload=$(jq -r .upload_url "$tmp/ready.json")
for file in "$dir"/*; do
  gh api --method POST -H "Content-Type: application/octet-stream" "${upload%%\{*}?name=$(basename "$file")" --input "$file" >/dev/null
done

# What GitHub now has, by its own checksums.
gh api "$releases/$ready" --jq '.assets[] | "\(.digest)  \(.name)"' | sed 's/^sha256://' | grep -v '  checksums.txt$' | sort >"$tmp/uploaded"
if ! sort "$dir/checksums.txt" | diff - "$tmp/uploaded"; then
  gh api --method DELETE "$releases/$ready"
  echo "ready: the files changed on the way" >&2
  exit 1
fi

# The tested one, and any left from an earlier build of this tag.
gh api --paginate "$releases?per_page=100" --jq ".[] | select(.draft and .tag_name == \"$tag\" and .id != $ready) | .id" |
  while read -r old; do gh api --method DELETE "$releases/$old"; done
jq -r .html_url "$tmp/ready.json"
