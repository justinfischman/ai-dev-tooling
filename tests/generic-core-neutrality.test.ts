import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const srcRoot = fileURLToPath(new URL('../../src/', import.meta.url));

/** Harness names, client event names and the code-mode wrapper literal that only `src/harnesses/` may know. */
const FORBIDDEN: readonly { label: string; pattern: RegExp }[] = [
  { label: 'harness name', pattern: /claude|opencode|codex/i },
  { label: 'client event name', pattern: /PreToolUse|PostToolUse|SessionStart|SessionEnd|UserPromptSubmit/ },
  { label: 'wrapper literal "execute"', pattern: /['"`]execute['"`]/ },
];

/** Generic files allowed to match, each with the reason. Keyed by path relative to `src/`, then the forbidden label. */
const ALLOWLIST: Readonly<Record<string, { label: string; reason: string }>> = {};

/** Code files only: Markdown is documentation and may name harnesses. */
const CODE_FILE = /\.(ts|json|ya?ml)$/;

function codeFilesOutsideHarnesses(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    const rel = relative(srcRoot, path).split(sep).join('/');
    if (entry.isDirectory()) return rel === 'harnesses' ? [] : codeFilesOutsideHarnesses(path);
    return CODE_FILE.test(entry.name) ? [rel] : [];
  });
}

test('generic code outside src/harnesses names no harness, client event or wrapper literal', () => {
  const files = codeFilesOutsideHarnesses(srcRoot);
  assert.ok(files.length > 0, 'expected to scan generic source files');
  const violations: string[] = [];
  for (const rel of files) {
    const lines = readFileSync(join(srcRoot, rel), 'utf8').split('\n');
    lines.forEach((line, index) => {
      for (const { label, pattern } of FORBIDDEN) {
        if (pattern.test(line) && ALLOWLIST[rel]?.label !== label) violations.push(`src/${rel}:${index + 1} ${label}: ${line.trim()}`);
      }
    });
  }
  assert.deepEqual(violations, [], `harness-specific names belong in src/harnesses/ or profile data:\n${violations.join('\n')}`);
});

test('allowlist entries are still needed and explain themselves', () => {
  for (const [rel, { label, reason }] of Object.entries(ALLOWLIST)) {
    const forbidden = FORBIDDEN.find((candidate) => candidate.label === label);
    assert.ok(forbidden, `${rel}: unknown label ${label}`);
    assert.ok(reason.trim().length > 0, `${rel}: allowlist entry needs a reason`);
    assert.ok(forbidden.pattern.test(readFileSync(join(srcRoot, rel), 'utf8')), `${rel}: stale allowlist entry`);
  }
});
