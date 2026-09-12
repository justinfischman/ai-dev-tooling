#!/bin/bash
# PreToolUse (Edit|Write): block writes to .env, credentials, and secrets files.
set -euo pipefail

trap 'exit 0' ERR

main() {
  local input path base
  input=$(cat) || true
  path=$(printf '%s' "${input:-}" | /usr/bin/jq -r '.tool_input.file_path // empty' 2>/dev/null) || true
  if [[ -z "$path" ]]; then exit 0; fi
  base=$(basename "$path")

  if [[ "$base" == ".gitignore" ]]; then exit 0; fi

  if [[ "$path" =~ \.env$ ]] || [[ "$base" =~ ^\.env ]]; then
    echo "Do not write .env or .env.* files; use documented env/secret mechanisms instead."
    exit 2
  fi

  case "$base" in
    credentials.json|credentials.yaml|credentials.yml)
      echo "Do not write credentials.json/yaml/yml; use secret stores or user-provided configuration."
      exit 2
      ;;
    secrets.json|secrets.yaml|secrets.yml|secrets.env)
      echo "Do not write secrets.* files; use the project's secret management approach."
      exit 2
      ;;
  esac

  if [[ "$path" == *"/secrets/"* ]]; then
    echo "Do not write files under paths containing /secrets/."
    exit 2
  fi

  exit 0
}

main
