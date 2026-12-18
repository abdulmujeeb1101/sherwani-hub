#!/usr/bin/env bash
# PostToolUse(Edit|Write): lint the file just changed so problems surface immediately.
f=$(jq -r '.tool_input.file_path // ""')
case "$f" in *.ts|*.tsx|*.mjs|*.mts) ;; *) exit 0 ;; esac
case "$f" in */src/generated/*|*/node_modules/*) exit 0 ;; esac
[ -f "$f" ] || exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 0
out=$(timeout 60 npx --no-install eslint --max-warnings=0 "$f" 2>&1) || { echo "eslint found problems in $f:" >&2; echo "$out" | tail -30 >&2; exit 2; }
exit 0
