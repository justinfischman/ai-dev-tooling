import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const srcRoot = fileURLToPath(new URL('../../src/', import.meta.url));

async function typeScriptFiles(directory: string): Promise<string[]> {
  const found: string[] = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) found.push(...await typeScriptFiles(full));
    else if (entry.name.endsWith('.ts')) found.push(full);
  }
  return found;
}

/** Relative import targets of a file, resolved to `src`-relative `.ts` paths. */
async function importsOf(file: string): Promise<string[]> {
  const text = await readFile(file, 'utf8');
  const specifiers = [...text.matchAll(/(?:from|import)\s+['"](\.[^'"]+)['"]/g)].map(match => match[1]);
  return specifiers.map(specifier => path.relative(srcRoot, path.resolve(path.dirname(file), specifier)).replace(/\.js$/, '.ts'));
}

test('src/hooks imports only definitions, shared type files and itself (never lib or models)', async () => {
  const allowed = [/^hooks\//, /^definitions\//, /^types\.ts$/, /^config-types\.ts$/];
  const violations: string[] = [];
  for (const file of await typeScriptFiles(path.join(srcRoot, 'hooks'))) {
    for (const target of await importsOf(file)) {
      if (!allowed.some(pattern => pattern.test(target))) violations.push(`${path.relative(srcRoot, file)} imports ${target}`);
    }
  }
  assert.deepEqual(violations, []);
});

test('src/hooks has no import cycles', async () => {
  const files = (await typeScriptFiles(path.join(srcRoot, 'hooks'))).map(file => path.relative(srcRoot, file));
  const graph = new Map<string, string[]>();
  for (const file of files) graph.set(file, (await importsOf(path.join(srcRoot, file))).filter(target => files.includes(target)));
  const state = new Map<string, 'visiting' | 'done'>();
  const cycles: string[] = [];
  const visit = (file: string, trail: string[]): void => {
    if (state.get(file) === 'done') return;
    if (state.get(file) === 'visiting') { cycles.push([...trail, file].join(' -> ')); return; }
    state.set(file, 'visiting');
    for (const next of graph.get(file) ?? []) visit(next, [...trail, file]);
    state.set(file, 'done');
  };
  for (const file of files) visit(file, []);
  assert.deepEqual(cycles, []);
});

test('the hook projection seam never imports render.ts', async () => {
  for (const file of await typeScriptFiles(path.join(srcRoot, 'hooks', 'projection'))) {
    assert.ok(!(await importsOf(file)).includes('lib/render.ts'), path.relative(srcRoot, file));
  }
});

test('src/runtime imports only itself and node builtins, so it can be copied as a unit', async () => {
  const violations: string[] = [];
  for (const file of await typeScriptFiles(path.join(srcRoot, 'runtime'))) {
    for (const target of await importsOf(file)) if (!target.startsWith('runtime/')) violations.push(`${path.relative(srcRoot, file)} imports ${target}`);
    const text = await readFile(file, 'utf8');
    for (const match of text.matchAll(/(?:from|import)\s+['"]([^'".][^'"]*)['"]/g)) if (!match[1].startsWith('node:')) violations.push(`${path.relative(srcRoot, file)} imports package ${match[1]}`);
  }
  assert.deepEqual(violations, []);
});
