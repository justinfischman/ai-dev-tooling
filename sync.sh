#!/usr/bin/env bash
# Shell wrapper for ai-dev-tooling universal synchronizer
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PYTHON_BIN="$(command -v python3 || command -v python)"

if [[ -z "$PYTHON_BIN" ]]; then
  echo "Error: Python 3 is required to run ai-dev-tooling synchronizer." >&2
  exit 1
fi

exec "$PYTHON_BIN" "$SCRIPT_DIR/sync.py" "$@"
