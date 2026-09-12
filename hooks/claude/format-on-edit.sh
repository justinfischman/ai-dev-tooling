#!/bin/bash
# PostToolUse (Edit|Write): auto-format Python files with ruff on every edit.
set -euo pipefail

trap 'exit 0' ERR

main() {
  local input file_path
  input=$(cat) || true
  file_path=$(printf '%s' "${input:-}" | /usr/bin/jq -r '.tool_input.file_path // empty' 2>/dev/null) || true
  if [[ -z "$file_path" || "$file_path" != *.py ]]; then
    trap - ERR
    exit 0
  fi
  uvx ruff format "$file_path" 2>/dev/null || true
  uvx ruff check --fix "$file_path" 2>/dev/null || true
  trap - ERR
}

main
exit 0
