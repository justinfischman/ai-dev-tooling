#!/bin/bash
set -euo pipefail

recover() {
  /usr/bin/jq -n '{permission: "allow", user_message: "", agent_message: ""}'
  exit 0
}
trap recover ERR

emit() {
  local perm="$1" um="$2" am="$3"
  /usr/bin/jq -n \
    --arg perm "$perm" \
    --arg um "$um" \
    --arg am "$am" \
    '{permission: $perm, user_message: $um, agent_message: $am}'
  trap - ERR
  exit 0
}

main() {
  local input path base
  input=$(cat) || true
  path=$(printf '%s' "${input:-}" | /usr/bin/jq -r '.tool_input.path // empty' 2>/dev/null) || true
  if [[ -z "$path" ]]; then
    emit allow "" ""
  fi
  base=$(basename "$path")

  if [[ "$base" == ".gitignore" ]]; then
    emit allow "" ""
  fi

  if [[ "$path" =~ \.env$ ]] || [[ "$base" =~ ^\.env ]]; then
    emit deny \
      "Writing this path is blocked (.env files must not be created or overwritten by the agent)." \
      "Do not write .env or .env.* files; use documented env/secret mechanisms instead."
  fi

  case "$base" in
    credentials.json|credentials.yaml|credentials.yml)
      emit deny \
        "Writing credential files is blocked." \
        "Do not write credentials.json/yaml/yml; use secret stores or user-provided configuration."
      ;;
    secrets.json|secrets.yaml|secrets.yml|secrets.env)
      emit deny \
        "Writing secrets files is blocked." \
        "Do not write secrets.* files; use the project's secret management approach."
      ;;
  esac

  if [[ "$path" == *"/secrets/"* ]]; then
    emit deny \
      "Writing under a secrets/ directory is blocked." \
      "Do not write files under paths containing /secrets/."
  fi

  emit allow "" ""
}

main
