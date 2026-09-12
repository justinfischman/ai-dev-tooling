#!/bin/bash
# PreToolUse (Bash): block dangerous git operations, require confirmation for push.
set -euo pipefail

trap 'exit 0' ERR

main() {
  local input cmd norm
  input=$(cat) || true
  cmd=$(printf '%s' "${input:-}" | /usr/bin/jq -r '.tool_input.command // empty' 2>/dev/null) || true
  if [[ -z "$cmd" ]]; then exit 0; fi
  norm=$(printf '%s' "$cmd" | awk '{$1=$1};1')

  if [[ "$norm" == "git add ." || "$norm" == "git add -A" ]]; then
    echo "Do not run git add . or git add -A. Stage paths explicitly and exclude AGENTS.md."
    exit 2
  fi

  if [[ "$norm" =~ ^git[[:space:]]+config ]]; then
    echo "Do not run git config. Ask the user to change git settings locally if needed."
    exit 2
  fi

  if [[ "$norm" =~ git[[:space:]]+push ]]; then
    if [[ "$norm" =~ (^|[[:space:]])-f([[:space:]]|$) ]] || [[ "$norm" =~ (^|[[:space:]])--force([[:space:]]|$) ]]; then
      if [[ "$norm" =~ (^|[[:space:]])(main|master)([[:space:]]|$) ]]; then
        echo "Force-push to main or master is blocked."
        exit 2
      fi
    fi
    echo "git push requires explicit user confirmation; summarize what will be pushed and wait for approval before proceeding."
    exit 2
  fi

  exit 0
}

main
