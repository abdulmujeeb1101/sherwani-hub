#!/usr/bin/env bash
# Stop: before Claude finishes a turn, typecheck + lint + unit tests must pass.
# Skipped when no code changed since the last pass. After 2 blocked attempts in a row it lets
# Claude stop, so it can report the failure to the user instead of looping.
cd "$CLAUDE_PROJECT_DIR" || exit 0
input=$(cat)
sid=$(echo "$input" | jq -r '.session_id // "x"')
state=.claude/state; mkdir -p "$state"
stamp=$state/last-green; count=$state/blocks-$sid
changed=1
if [ -f "$stamp" ]; then
  [ -z "$(find src tests prisma scripts -newer "$stamp" -type f -not -path 'src/generated/*' -print -quit 2>/dev/null)" ] && changed=0
fi
[ "$changed" = 0 ] && { rm -f "$count"; exit 0; }
log=$state/gate.log
{ timeout 120 node scripts/next.mjs typegen >/dev/null 2>&1; \
  echo '== typecheck'; timeout 180 npx --no-install tsc --noEmit && \
  echo '== lint' && timeout 180 npx --no-install eslint . --max-warnings=0 && \
  echo '== unit tests' && timeout 180 npx --no-install vitest run --project unit; } >"$log" 2>&1
if [ $? -eq 0 ]; then touch "$stamp"; rm -f "$count"; exit 0; fi
n=$(( $(cat "$count" 2>/dev/null || echo 0) + 1 )); echo $n >"$count"
if [ $n -gt 2 ]; then
  rm -f "$count"
  echo "Stop gate: checks still failing after 2 fix attempts; stopping so you can tell the user (log: .claude/state/gate.log)." >&2
  exit 0
fi
echo "Stop gate (attempt $n of 2): typecheck/lint/unit tests failed. Fix before finishing. Tail of .claude/state/gate.log:" >&2
tail -40 "$log" | grep -vE '^\s*$' >&2
exit 2
