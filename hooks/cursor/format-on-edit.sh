#!/bin/bash
set -euo pipefail

recover() {
  printf '%s\n' '{}'
  exit 0
}
trap recover ERR

main() {
  local input file_path
  input=$(cat) || true
  file_path=$(printf '%s' "${input:-}" | /usr/bin/jq -r '.file_path // empty' 2>/dev/null) || true
  if [[ -z "$file_path" || "$file_path" != *.py ]]; then
    printf '%s\n' '{}'
    trap - ERR
    exit 0
  fi
  uvx ruff format "$file_path" 2>/dev/null || true
  uvx ruff check --fix "$file_path" 2>/dev/null || true
  printf '%s\n' '{}'
  trap - ERR
}

main
