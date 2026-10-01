#!/bin/bash
# Universal Cursor sessionStart hook: injects git context and available agents.
# stdin: JSON. stdout: JSON.
set +e

main() {
  local root branch commits dirty ctx

  cat >/dev/null 2>&1 || true
  root="${CURSOR_PROJECT_DIR:-.}"
  root="$(cd "$root" 2>/dev/null && pwd)" || root="${CURSOR_PROJECT_DIR:-.}"

  branch="$(cd "$root" 2>/dev/null && git branch --show-current 2>/dev/null)" || branch=""
  [[ -z "$branch" ]] && branch="(unknown)"

  commits="$(cd "$root" 2>/dev/null && git log --oneline -5 2>/dev/null)" || commits=""
  if [[ -z "$commits" ]]; then
    commits="  (none)"
  else
    commits="$(echo "$commits" | sed 's/^/  /')"
  fi

  dirty="$(cd "$root" 2>/dev/null && git status --porcelain 2>/dev/null | wc -l | tr -d ' ')" || dirty="0"
  [[ -z "$dirty" ]] && dirty="0"

  ctx="## Session Context
- Branch: ${branch}
- Uncommitted files: ${dirty}
- Recent commits:
${commits}

## Key Autonomous Agents:
- analyze-and-plan — Master planning and impact analysis.
- execute-plan — Phased execution coordination.
- deep-context — Recursive import tracing and dependency graph mapping.
- impact-check — Blast-radius analyst with risk ratings.
- validate — Post-implementation verification (types, lints, tests).
- change-audit — Maps changed files to docs/tests.
- write-code / write-tests — Implementation and TDD specialists."

  /usr/bin/jq -n \
    --arg b "$branch" \
    --arg c "$ctx" \
    '{env: {CURRENT_BRANCH: $b}, additional_context: $c}' 2>/dev/null
}

out="$(main 2>/dev/null)" || out=""
if [[ -z "$out" ]] || ! echo "$out" | /usr/bin/jq -e . >/dev/null 2>&1; then
  echo '{}'
else
  echo "$out"
fi
exit 0
