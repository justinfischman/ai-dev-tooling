#!/bin/bash
# Cursor sessionStart hook: inject git/env/notes context. stdin: JSON. stdout: JSON.
set +e

main() {
  local root branch commits dirty active notes_list notes_line ctx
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

  active=""
  if [[ -f "$root/.maestro/envs/.active" ]]; then
    active="$(tr -d '\n' <"$root/.maestro/envs/.active" 2>/dev/null)" || active=""
  fi
  [[ -z "$active" ]] && active="(none)"

  notes_line="(none)"
  if [[ -d "$root/_notes" ]]; then
    notes_list="$(find "$root/_notes" -name "*.note-md" -mtime -7 2>/dev/null | while read -r p; do basename "$p"; done | sort -u | paste -sd ', ' -)"
    [[ -n "$notes_list" ]] && notes_line="$notes_list"
  fi

  ctx="## Session Context (Auto-Injected)
- **Branch:** ${branch}
- **Recent commits:**
${commits}
- **Uncommitted files:** ${dirty}
- **Active env:** ${active}
- **Recent notes:** ${notes_line}"

  if [[ "$dirty" =~ ^[0-9]+$ ]] && (( dirty > 10 )); then
    ctx+="
- **WARNING:** ${dirty} uncommitted files — consider committing in phases"
  fi

  ctx+="

## Parallel Agents
Use the Task tool to launch subagents in parallel whenever possible. Send multiple Task calls in a single message for independent work.

## Key subagent types:
- **explore** — Fast codebase search (files, keywords, patterns). Use quick, medium, or very thorough.
- **shell** — Run bash commands, git operations, terminal tasks.
- **generalPurpose** — Multi-step research, code search, complex tasks.
- **deep-context** — Recursive import tracing, dependency mapping. Use before complex/critical changes.
- **impact-check** — Analyze scope, pattern conflicts, consumer impact before modifications.
- **validate** — Run validators after implementation to verify quality.
- **change-audit** — Map changed files to docs/tests, find stale references, run tests.
- **maestro-advisor** — Package selection, wiring patterns, architecture guidance.
- **maestro-app-builder** — Scaffold/modify apps (main.py, handlers, config.yaml).
- **maestro-service-builder** — Create/modify services (models, repos, service classes).
- **maestro-wiring-guide** — DI wiring, config resolution, resource registration.
- **maestro-infra-catalog** — Reference catalog of all 16 infra packages.
- **knowledge-navigator** — Navigate _notes/ knowledge base, follow wikilinks, extract deep context, organize notes."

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
