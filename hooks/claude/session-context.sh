#!/bin/bash
# UserPromptSubmit hook: inject git/env/notes context + agent reference on every prompt.
# stdout is injected into Claude's context before it processes the user's message.
set +e

main() {
  local input root branch commits dirty active notes_list notes_line ctx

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

  active=""
  if [[ -f "$root/.maestro/envs/.active" ]]; then
    active="$(tr -d '\n' <"$root/.maestro/envs/.active" 2>/dev/null)" || active=""
  fi
  [[ -z "$active" ]] && active="(none)"

  notes_line="(none)"
  if [[ -d "$root/_notes" ]]; then
    notes_list="$(find "$root/_notes" -name "*.note-md" -mtime -7 2>/dev/null \
      | while read -r p; do basename "$p"; done | sort -u | paste -sd ', ' -)"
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

## Available Agents (use Agent tool — spawn in parallel for independent work)
- **Explore** — Fast codebase search (files, keywords, patterns). Levels: quick, medium, very thorough.
- **Plan** — Architecture and implementation planning before writing code.
- **deep-context** — Recursive import tracing and dependency mapping. Use before complex/critical changes.
- **impact-check** — Analyze scope, pattern conflicts, and consumer impact before modifications.
- **validate** — Run mypy/ruff/pytest after implementation to verify correctness.
- **change-audit** — Map changed files to docs/tests, identify stale references, run tests.
- **maestro-advisor** — Package selection, wiring patterns, architecture guidance for this project.
- **maestro-app-builder** — Scaffold/modify apps (main.py, handlers, config.yaml, pyproject.toml).
- **maestro-service-builder** — Create/modify services (models, repos, service classes).
- **maestro-wiring-guide** — DI wiring, config resolution, resource registration order.
- **maestro-infra-catalog** — Reference catalog of all 16 infra packages with ABCs and defaults.
- **maestro-cli-reference** — Complete CLI command reference.
- **knowledge-navigator** — Navigate _notes/ knowledge base, follow wikilinks, extract deep context."

  printf '%s\n' "$ctx"
}

main 2>/dev/null || true
exit 0
