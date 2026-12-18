#!/usr/bin/env bash
# review-package.sh BASE_LABEL OUT_FILE — write a review package: the list of
# changed files and the full diff (10 lines of context) between snapshot
# BASE_LABEL and the current tree. Stands in for `git diff BASE..HEAD`.
set -uo pipefail
ROOT="/c/Users/abdul.mohd/Desktop/sherwani-hub"
S="$ROOT/.sdd/snapshots"
base="$1"; out="$2"
[ -d "$S/$base" ] || { echo "no snapshot: $base" >&2; exit 2; }
bash "$(dirname "$0")/snapshot.sh" _current >/dev/null
{
  echo "# Review package: snapshot '$base' -> current tree"
  echo
  echo "## Files changed"
  (cd "$S" && diff -rqN "$base" _current | sed -E "s#^Files $base/(.*) and _current/.* differ\$#\1#")
  echo
  echo "## Diff (package-lock.json omitted)"
  (cd "$S" && diff -ruN -U10 --exclude=package-lock.json "$base" _current)
} > "$out"
echo "wrote $out: $(wc -c < "$out" | tr -d ' ') bytes"
