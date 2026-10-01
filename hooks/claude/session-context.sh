#!/bin/bash
# Universal Session Context Hook (UserPromptSubmit)
# Injects git status and available autonomous agents into the LLM context.
set +e

main() {
  local input root branch commits dirty ctx

  input="$(cat 2>/dev/null)" || input="{}"

  root="$(/usr/bin/jq -r '.cwd // ""' <<<"$input" 2>/dev/null)" || root=""
  [[ -z "$root" ]] && root="$(pwd 2>/dev/null)"
  root="$(cd "$root" 2>/dev/null && pwd)" || root="$(pwd 2>/dev/null)"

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

  ctx="## Session Context (Auto-Injected)
- **Branch:** ${branch}
- **Recent commits:**
${commits}
- **Uncommitted files:** ${dirty}"

  if [[ "$dirty" =~ ^[0-9]+$ ]] && (( dirty > 10 )); then
    ctx+="
- **WARNING:** ${dirty} uncommitted files — consider committing in phases"
  fi

  ctx+="

## Available Autonomous Agents (use Agent tool or spawn in parallel)
- **analyze-and-plan** — Master planner: deep understanding, impact checking, and ordered step plan.
- **execute-plan** — Phased execution coordinator: tiers steps into parallel agent dispatches.
- **deep-context** — Recursive import tracing and dependency graph mapping.
- **impact-check** — Blast-radius analyst returning RED/YELLOW/GREEN risk rating.
- **validate** — Post-implementation verification specialist (type checking, linting, tests).
- **change-audit** — Maps changed files to docs/tests, identifies stale references.
- **write-code** — Code authoring specialist enforcing SOLID and strict typing.
- **write-tests** — Test generation specialist focusing on TDD and edge cases.
- **update-docs** — Documentation synchronizer.
- **devlang-orchestrator** — State-machine orchestrator for structured DEVLANG XML tasks.
- **codebase-memory** — Structural queries and call-chain tracing via knowledge graph."

  printf '%s\n' "$ctx"
}

main 2>/dev/null || true
exit 0
