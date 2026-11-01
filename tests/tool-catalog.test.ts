import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { canonicalTools, parseToolsProfile, ToolCatalog } from '../src/lib/tool-catalog.js';
import { parseHarnessDefinition } from '../src/lib/harness.js';
import { harnessNames } from '../src/lib/harness-names.js';
import { yamlMap } from '../src/lib/validation.js';
import type { DataMap } from '../src/types.js';
import { parseTool } from '../src/lib/capabilities.js';
import { TOOL_IDS } from '../src/definitions/tools.js';
import { ConfigFileDirectiveEvaluator } from '../src/models/config-file-directive-evaluator.js';

const profile = (operations: DataMap, mcp: DataMap = { native: 'm__{server}__{operation}' }): DataMap => ({ operations, mcp });

test('canonical ids resolve; the removed aliases and unknown names do not', () => {
  const tools = canonicalTools();
  assert.ok(tools.has('shell'));
  assert.ok(!tools.has('bash'));
  assert.ok(!tools.has('subagent'));
});

test('removed client:/mcp: selectors name their replacement', () => {
  assert.throws(() => parseTool('client:read'), /write \$tools\.read/);
  assert.throws(() => parseTool('mcp:fs.read_text_file'), /write \$tools\.mcp\.fs\.read_text_file/);
  assert.throws(() => parseTool('$tools.mcp'), /Invalid tool reference/);
  assert.deepEqual(parseTool('$tools.mcp.fs.a.b'), { selector: '$tools.mcp.fs.a.b', type: 'mcp', server: 'fs', operation: 'a.b', qualified: 'fs.a.b' });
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
  assert.deepEqual(catalog.resolve('$tools.write').native, { default: ['write', 'edit'], permission: ['edit'] });
  assert.deepEqual(catalog.resolve('$tools.read').native, { default: ['read'], permission: ['read'] });
});

test('unknown and unmapped tools fail loudly; a note marks a tool the client cannot express', () => {
  const catalog = new ToolCatalog(parseToolsProfile(profile({ shell: { native: ['Bash'] }, question: { note: 'No such tool.' } }), canonicalTools()));
  assert.equal(catalog.resolve('$tools.shell').id, 'shell');
  assert.throws(() => catalog.resolve('$tools.nonsense'), /Unknown tool \$tools\.nonsense/);
  assert.throws(() => catalog.resolve('$tools.read'), /Unmapped value: \$tools\.read/);
  assert.equal(catalog.resolve('$tools.question').native, undefined);
  assert.equal(catalog.unmappedNote('$tools.question'), '$tools.question: no native equivalent; remains an operation requirement.');
  assert.equal(catalog.unmappedNote('$tools.shell'), undefined);
});

test('MCP tools use the profile template unless an override names them', () => {
  const catalog = new ToolCatalog(parseToolsProfile(profile({}, { native: 'm__{server}__{operation}', overrides: { 'fs.read': { contexts: { allow: ['m__fs__read', 'Read'] } } } }), canonicalTools()));
  assert.deepEqual(catalog.resolve('$tools.mcp.docs.search').native, { default: ['m__docs__search'], allow: ['m__docs__search'] });
  assert.deepEqual(catalog.resolve('$tools.mcp.fs.read').native, { default: ['m__fs__read'], allow: ['m__fs__read', 'Read'] });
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

test('$tools.<id> resolves in profile templates; an unknown id or removed alias fails planning', () => {
  const catalog = new ToolCatalog(parseToolsProfile(profile({ shell: { native: ['Bash'], contexts: { allow: ['Bash', 'Sh'] } }, question: { note: 'none' } }), canonicalTools()));
  const evaluator = new ConfigFileDirectiveEvaluator({ tools: catalog.reference() });
  const run = (from: string): unknown => evaluator.evaluate({ $from: from }, {}, []);
  assert.deepEqual(run('$tools.shell.native.allow'), ['Bash', 'Sh']);
  assert.equal(run('$tools.shell.id'), 'shell');
  assert.equal(run('$tools.question.native'), undefined);
  assert.throws(() => run('$tools.bash'), /Unknown tools reference: \$tools\.(bash|nope)/);
  assert.throws(() => run('$tools.nope.native'), /Unknown tools reference: \$tools\.(bash|nope)/);
});

test('native names map back to one id; a name no single id owns stays out', () => {
  const table = new ToolCatalog(parseToolsProfile(profile({
    write: { native: ['write', 'edit'] }, edit: { native: ['edit'] }, read_resource: { native: ['A', 'B'] },
    shell: { native: ['apply'] }, grep: { native: ['apply'] }, question: { note: 'none' },
  }), canonicalTools())).nativeNames();
  assert.deepEqual(table.io, {});
  assert.deepEqual(table.names, { write: 'write', edit: 'edit', A: 'read_resource', B: 'read_resource' });
  assert.equal(table.mcp, 'm__{server}__{operation}');
});

test('the catalog declares canonical fields only for the tools with captured payloads', () => {
  const tools = canonicalTools();
  assert.deepEqual(Object.keys(tools.fields('shell', 'result') ?? {}), ['output', 'stderr', 'exitCode']);
  assert.equal(tools.fields('shell', 'result')?.exitCode.optional, true);
  assert.deepEqual(Object.keys(tools.fields('read', 'input') ?? {}), ['path']);
  assert.equal(tools.fields('grep', 'result'), undefined);
});

test('tools.io maps canonical fields to native paths and rejects what the catalog or profile does not know', () => {
  const operations = { shell: { native: ['Bash'] }, grep: { native: ['Grep'] }, question: { note: 'none' } };
  const parse = (io: DataMap) => parseToolsProfile({ ...profile(operations), io }, canonicalTools());
  assert.deepEqual(parse({ shell: { input: { command: 'cmd' }, result: { output: ['a.b', 'c.0'] } } }).io, { shell: { input: { command: ['cmd'] }, result: { output: ['a.b', 'c.0'] } } });
  assert.throws(() => parse({ shell: { result: { text: 'x' } } }), /not a canonical field \(known: output, stderr, exitCode\)/);
  assert.throws(() => parse({ grep: { result: { text: 'x' } } }), /declares no canonical fields/);
  assert.throws(() => parse({ read: { input: { path: 'p' } } }), /no native names in this profile/);
  assert.throws(() => parse({ nope: {} }), /not a canonical tool id/);
  assert.throws(() => parse({ shell: { result: { output: [] } } }), /non-empty list of paths/);
});

test('the runner table carries io with required flags; rewritesResult is true only where result fields are mapped', () => {
  const catalog = new ToolCatalog(parseToolsProfile({ ...profile({ shell: { native: ['Bash'] }, read: { native: ['Read'] } }), io: { shell: { input: { command: 'c' }, result: { output: 'o', exitCode: 'e' } }, read: { input: { path: 'p' } } } }, canonicalTools()));
  const { io } = catalog.nativeNames();
  assert.deepEqual(io.shell.result, { output: { paths: ['o'], required: true }, exitCode: { paths: ['e'], required: false } });
  assert.equal(catalog.rewritesResult('$tools.shell'), true);
  assert.equal(catalog.rewritesResult('$tools.read'), false);
  assert.equal(catalog.rewritesResult('$tools.mcp.fs.read'), false);
});
