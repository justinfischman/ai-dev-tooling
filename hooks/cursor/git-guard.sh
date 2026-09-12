#!/bin/bash
set -euo pipefail

recover() {
  /usr/bin/jq -n '{continue: true, permission: "allow", user_message: "", agent_message: ""}'
  exit 0
}
trap recover ERR

emit() {
  local perm="$1" um="$2" am="$3"
  /usr/bin/jq -n \
    --arg perm "$perm" \
    --arg um "$um" \
    --arg am "$am" \
    '{continue: true, permission: $perm, user_message: $um, agent_message: $am}'
  trap - ERR
  exit 0
}

main() {
  local input cmd norm
  input=$(cat) || true
  cmd=$(printf '%s' "${input:-}" | /usr/bin/jq -r '.command // empty' 2>/dev/null) || true
  if [[ -z "$cmd" ]]; then
    emit allow "" ""
  fi
  norm=$(printf '%s' "$cmd" | awk '{$1=$1};1')

  if [[ "$norm" == "git add ." || "$norm" == "git add -A" ]]; then
    emit deny \
      "Staging the entire repo is blocked (it can include AGENTS.md, which must not be committed)." \
      "Do not run git add . or git add -A. Stage paths explicitly and exclude AGENTS.md."
  fi

  if [[ "$norm" =~ ^git[[:space:]]+config ]]; then
    emit deny \
      "Changing git configuration from the agent is not allowed." \
      "Do not run git config. Ask the user to change git settings locally if needed."
  fi

  if [[ "$norm" =~ git[[:space:]]+push ]]; then
    if [[ "$norm" =~ (^|[[:space:]])-f([[:space:]]|$) ]] || [[ "$norm" =~ (^|[[:space:]])--force([[:space:]]|$) ]]; then
      if [[ "$norm" =~ (^|[[:space:]])(main|master)([[:space:]]|$) ]]; then
        emit deny \
          "Force-push to main/master is blocked." \
          "Do not force-push to main or master."
      fi
    fi
    emit ask \
      "This command runs git push. Confirm you intend to push and that the branch/remote are correct." \
      "git push requires explicit user confirmation; summarize what will be pushed and wait for approval."
  fi

  emit allow "" ""
}

main
