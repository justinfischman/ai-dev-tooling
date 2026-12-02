#!/bin/bash
# Usage: gate-diff.sh <run-label>. Diff vs baseline ignoring only installer state files (profileDigest changes whenever a profile file changes).
R=/tmp/adt-gt/$1
echo "== content diff (state/ and manifests excluded)"
diff -r -x state -x '*.manifest.txt' /tmp/adt-gt/baseline "$R" | head -40
echo "== manifest diff (state/ lines excluded)"
for m in claude-code opencode codex; do
  diff <(grep -v '/state/' /tmp/adt-gt/baseline/$m.manifest.txt) <(grep -v '/state/' "$R/$m.manifest.txt") | head -20
done
echo "== state diff lines other than profileDigest"
for f in $(cd /tmp/adt-gt/baseline && find . -path '*state/*.yaml'); do diff /tmp/adt-gt/baseline/$f "$R/$f" | grep '^[<>]' | grep -v profileDigest; done | head
echo "== done"
