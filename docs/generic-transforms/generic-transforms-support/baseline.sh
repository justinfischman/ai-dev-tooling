#!/bin/bash
# Usage: baseline.sh <label>   (label: baseline | run-<phase>); output in /tmp/adt-gt/<label>/
# Run from the worktree root after `npm run build`. Uses fake HOME only; never touches real home.
set -u
LABEL="${1:?label required}"
WT=${WT:-/Users/justinfischman/Documents/projects/ai-dev-tooling/.claude/worktrees/generic-render-transforms}
O=/tmp/adt-gt/$LABEL
rm -rf "$O"; mkdir -p "$O"
cd "$WT" || exit 1
CLI="node $WT/dist/src/cli.js"

# cap <dir> <step> <home-for-env> cmd...  : capture stdout/stderr/exit code
cap() {
  local dir=$1 step=$2 fh=$3; shift 3
  mkdir -p "$dir"
  HOME="$fh" "$@" >"$dir/$step.out" 2>"$dir/$step.err"
  echo $? >"$dir/$step.code"
}

for h in claude-code opencode; do
  D=$O/$h; FH=$D/fakehome; mkdir -p "$FH"
  # (a) default scope into an artifact home
  cap "$D" a-install "$FH" $CLI install --bundled --all --harness $h --home "$D/home"
  cap "$D" a-connect "$FH" $CLI connect --home "$D/home" --target "$D/target" --harness $h
  # (b1) direct scope install, connect without --home (expected to fail: connect reads artifact home)
  for sc in project global; do
    cap "$D" b1-$sc-install "$FH" $CLI install --bundled --all --harness $h --scope $sc --target "$D/$sc"
    cap "$D" b1-$sc-connect "$FH" $CLI connect --scope $sc --target "$D/$sc" --harness $h
  done
  # (b2) fallback form: artifact install then connect with --home to a per-scope target
  for sc in project global; do
    cap "$D" b2-$sc-install "$FH" $CLI install --bundled --all --harness $h --home "$D/b2home-$sc"
    cap "$D" b2-$sc-connect "$FH" $CLI connect --home "$D/b2home-$sc" --scope $sc --target "$D/b2-$sc" --harness $h
  done
done

# opencode sse mcp failure capture (non-bundled source holding one sse mcp)
SRC=$O/sse-src; mkdir -p "$SRC/mcp/sse-demo"
cat >"$SRC/mcp/sse-demo/MCP.yaml" <<'EOF'
schemaVersion: 1
kind: mcp
name: sse-demo
description: SSE transport probe
version: 1.0.0
transport:
  type: sse
  url: https://example.invalid/sse
scope:
  - global
EOF
cap "$O/opencode" sse-install "$O/opencode/fakehome" $CLI install "$SRC" mcp:sse-demo --harness opencode --home "$O/opencode/ssehome"

# codex smoke check
C=$O/codex; mkdir -p "$C/fakehome"
cap "$C" ok-install "$C/fakehome" $CLI install --bundled bundle:evidence-kit mcp:context7 mcp:codebase-memory-mcp mcp:playwright 'rule:rule-never-*' --harness codex --home "$C/home"
cap "$C" ok-connect "$C/fakehome" $CLI connect --home "$C/home" --target "$C/target" --harness codex
cap "$C" fail-install "$C/fakehome" $CLI install --bundled rule:rule-docstring-requirements --harness codex --home "$C/failhome"
(cd "$C" && find home target -type f 2>/dev/null | LC_ALL=C sort | xargs shasum -a 256) >"$O/codex.manifest.txt"

# normalize saved paths in all text files (stdout/stderr and generated file contents embed absolute paths)
grep -rIl '/tmp/adt-gt/' "$O" | xargs sed -i '' -E 's#/tmp/adt-gt/[^/]*#<RUN>#g'
# manifests (after normalization; before normalization; sse-src and fixtures excluded from per-harness manifests)
for h in claude-code opencode; do
  (cd "$O/$h" && find . -type f ! -name '*.out' ! -name '*.err' ! -name '*.code' | LC_ALL=C sort | xargs shasum -a 256) >"$O/$h.manifest.txt"
done
echo "done $O"
