#!/usr/bin/env bash
# PreToolUse(Bash): refuse commands that are destructive or that the project rules forbid without asking.
cmd=$(jq -r '.tool_input.command // ""')
deny() { echo "Blocked by project guard: $1. Ask the user first." >&2; exit 2; }
echo "$cmd" | grep -qE 'git\s+push\s+.*(--force|-f\b)' && deny "force push"
echo "$cmd" | grep -qE 'git\s+(reset\s+--hard|clean\s+-[a-z]*f)' && deny "discarding work with git reset --hard / git clean"
echo "$cmd" | grep -qE 'rm\s+-[a-zA-Z]*r[a-zA-Z]*f?\s+(/|~|\$HOME|\.\.?/?)(\s|$)' && deny "recursive delete of a top-level folder"
echo "$cmd" | grep -qE 'rm\s+-[a-zA-Z]*r.*\.data/postgres(\s|/?$)' && deny "deleting the database folder"
echo "$cmd" | grep -qE 'prisma\s+migrate\s+reset' && ! echo "$cmd" | grep -q sherwani_test && deny "resetting the dev database"
echo "$cmd" | grep -qE '(npm|pnpm|yarn)\s+(i|install|add|uninstall|remove|rm)\s+[^-]' && deny "installing or removing packages (project rule: ask first)"
echo "$cmd" | grep -qE '(^|\s)sudo\s' && deny "sudo"
exit 0
