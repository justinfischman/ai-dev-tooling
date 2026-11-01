import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { canonicalTools, parseToolsProfile, ToolCatalog } from '../src/lib/tool-catalog.js';
import { parseHarnessDefinition } from '../src/lib/harness.js';
import { harnessNames } from '../src/lib/harness-names.js';
import { yamlMap } from '../src/lib/validation.js';
import type { DataMap } from '../src/types.js';
import { TOOL_IDS } from '../src/definitions/tools.js';
import { ConfigFileDirectiveEvaluator } from '../src/models/config-file-directive-evaluator.js';

const profile = (operations: DataMap, mcp: DataMap = { native: 'm__{server}__{operation}' }): DataMap => ({ operations, mcp });

test('canonical ids resolve, and deprecated aliases resolve to their id', () => {
  const tools = canonicalTools();
  assert.equal(tools.canonicalId('shell'), 'shell');
  assert.equal(tools.canonicalId('bash'), 'shell');
  assert.equal(tools.canonicalId('subagent'), 'delegate_agent');
  assert.equal(tools.canonicalId('nothing'), undefined);
});

test('a profile maps only canonical ids, never aliases', () => {
  assert.throws(() => parseToolsProfile(profile({ bash: { native: ['B'] } }), canonicalTools()), /not a canonical tool id/);
  assert.throws(() => parseToolsProfile(profile({ shell: { native: [] } }), canonicalTools()), /non-empty list/);
  assert.throws(() => parseToolsProfile(profile({ shell: { native: ['B'], note: 'x' } }), canonicalTools()), /mutually exclusive/);
  assert.throws(() => parseToolsProfile(profile({ shell: {} }), canonicalTools()), /declare native names/);
  assert.throws(() => parseToolsProfile(profile({}, { native: 'no-placeholders' }), canonicalTools()), /\{server\} and \{operation\}/);
  assert.throws(() => parseToolsProfile(profile({}, { native: 'm__{server}__{operation}', overrides: { bad: { native: ['x'] } } }), canonicalTools()), /<server>\.<operation>/);
});

test('contexts override native names by name; other contexts fall back to the default', () => {
  const parsed = parseToolsProfile(profile({ write: { native: ['write', 'edit'], contexts: { permission: ['edit'] } }, read: { native: ['read'] } }), canonicalTools());
  const catalog = new ToolCatalog(parsed);
  assert.deepEqual(catalog.resolve('client:write').native, { default: ['write', 'edit'], permission: ['edit'] });
  assert.deepEqual(catalog.resolve('client:read').native, { default: ['read'], permission: ['read'] });
});

test('an alias selector resolves to the canonical id; unknown and unmapped tools fail loudly', () => {
  const catalog = new ToolCatalog(parseToolsProfile(profile({ shell: { native: ['Bash'] }, question: { note: 'No such tool.' } }), canonicalTools()));
  assert.equal(catalog.resolve('client:bash').id, 'shell');
  assert.throws(() => catalog.resolve('client:nonsense'), /Unknown tool client:nonsense/);
  assert.throws(() => catalog.resolve('client:read'), /Unmapped value: client:read/);
  assert.equal(catalog.resolve('client:question').native, undefined);
  assert.equal(catalog.unmappedNote('client:question'), 'client:question: no native equivalent; remains an operation requirement.');
  assert.equal(catalog.unmappedNote('client:shell'), undefined);
});

test('MCP tools use the profile template unless an override names them', () => {
  const catalog = new ToolCatalog(parseToolsProfile(profile({}, { native: 'm__{server}__{operation}', overrides: { 'fs.read': { contexts: { allow: ['m__fs__read', 'Read'] } } } }), canonicalTools()));
  assert.deepEqual(catalog.resolve('mcp:docs.search').native, { default: ['m__docs__search'], allow: ['m__docs__search'] });
  assert.deepEqual(catalog.resolve('mcp:fs.read').native, { default: ['m__fs__read'], allow: ['m__fs__read', 'Read'] });
});

test('every shipped profile maps only canonical ids', async () => {
  for (const name of await harnessNames()) {
    const raw = yamlMap(await readFile(new URL(`../../src/harnesses/${name}.yaml`, import.meta.url), 'utf8'), name);
    const parsed = await parseHarnessDefinition(raw, name);
    for (const id of Object.keys(parsed.tools.operations)) assert.ok(canonicalTools().has(id), `${name}: ${id}`);
  }
});

test('the typed TOOL_IDS list matches tools.yaml', () => {
  assert.deepEqual([...TOOL_IDS].sort(), canonicalTools().ids().sort());
});

test('$tools.<id> resolves in profile templates; an unknown id or alias fails planning', () => {
  const catalog = new ToolCatalog(parseToolsProfile(profile({ shell: { native: ['Bash'], contexts: { allow: ['Bash', 'Sh'] } }, question: { note: 'none' } }), canonicalTools()));
  const evaluator = new ConfigFileDirectiveEvaluator({ tools: catalog.reference() });
  const run = (from: string): unknown => evaluator.evaluate({ $from: from }, {}, []);
  assert.deepEqual(run('$tools.shell.native.allow'), ['Bash', 'Sh']);
  assert.equal(run('$tools.shell.id'), 'shell');
  assert.equal(run('$tools.question.native'), undefined);
  assert.throws(() => run('$tools.bash'), /Unknown tools reference: \$tools\.(bash|nope)/);
  assert.throws(() => run('$tools.nope.native'), /Unknown tools reference: \$tools\.(bash|nope)/);
});
