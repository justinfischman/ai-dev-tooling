import { profileCheck } from '../profile-check-runner.js';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sourceNeutralityProblems } from '../../src/lib/source-neutrality.js';

const srcRoot = fileURLToPath(new URL('../../../src/', import.meta.url));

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

profileCheck('generic source excludes native names, events and wrapper literals', () => {
  const files = codeFilesOutsideHarnesses(srcRoot).map(path => ({ path, text: readFileSync(join(srcRoot, path), 'utf8') }));
  assert.ok(files.length > 0);
  assert.deepEqual(sourceNeutralityProblems(files, FORBIDDEN, ALLOWLIST), []);
});
