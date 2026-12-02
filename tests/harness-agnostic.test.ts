import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { KINDS } from '../src/types.js';

const srcRoot = fileURLToPath(new URL('../../src/', import.meta.url));
const allowlist: readonly string[] = [];

async function typeScriptFiles(directory: string): Promise<string[]> {
  const found: string[] = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) found.push(...await typeScriptFiles(full));
    else if (entry.name.endsWith('.ts')) found.push(full);
  }
  return found;
}

test('src/**/*.ts never names a harness profile', async () => {
  const names = (await readdir(path.join(srcRoot, 'harnesses'))).filter(name => name.endsWith('.yaml')).map(name => name.slice(0, -5));
  assert.ok(names.length > 0, 'profile filenames must be discoverable for the architecture guard');
  const needles = names.flatMap(name => [name, name.replace(/-/g, ''), name.replace(/-/g, ' ')]).map(name => name.toLowerCase());
  const violations: string[] = [];
  for (const file of await typeScriptFiles(srcRoot)) {
    const relative = path.relative(srcRoot, file);
    if (allowlist.includes(relative)) continue;
    (await readFile(file, 'utf8')).split('\n').forEach((line, index) => {
      const lower = line.toLowerCase();
      for (const needle of needles) if (lower.includes(needle)) violations.push(`src/${relative}:${index + 1} names "${needle}"`);
    });
  }
  assert.deepEqual(violations, []);
});

test('render, model and capabilities hold no kind literals', async () => {
  const quoted = new RegExp(`(['"\`])(${KINDS.join('|')})\\1`);
  // A kind compared with the contract-derived `grantTarget` is the generic form; any other `.kind ===` / `!==` is a kind check.
  const comparison = /\.kind\s*[!=]==\s*(?![\s]|grantTarget\b)/;
  const violations: string[] = [];
  for (const relative of ['lib/render.ts', 'models/harness.ts', 'lib/capabilities.ts']) {
    (await readFile(path.join(srcRoot, relative), 'utf8')).split('\n').forEach((line, index) => {
      if (quoted.test(line) || comparison.test(line)) violations.push(`src/${relative}:${index + 1} names a kind: ${line.trim()}`);
    });
  }
  assert.deepEqual(violations, []);
});
