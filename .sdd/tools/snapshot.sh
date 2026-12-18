#!/usr/bin/env bash
# snapshot.sh LABEL — copy the project's own source files (no packages, caches,
# database, uploads, secrets or build output) to .sdd/snapshots/LABEL.
# Stands in for a git commit: this project must never use git.
set -euo pipefail
ROOT="/c/Users/abdul.mohd/Desktop/sherwani-hub"
label="$1"
dest="$ROOT/.sdd/snapshots/$label"
rm -rf "$dest"; mkdir -p "$dest"
tar -C "$ROOT" \
  --exclude=./node_modules --exclude=./.cache --exclude=./.data --exclude=./.next \
  --exclude=./storage --exclude=./.sdd --exclude=./src/generated --exclude=./.env \
  --exclude=./test-results --exclude=./playwright-report --exclude='*.tsbuildinfo' \
  -cf - . | tar -C "$dest" -xf -
echo "snapshot $label: $(find "$dest" -type f | wc -l | tr -d ' ') files"
