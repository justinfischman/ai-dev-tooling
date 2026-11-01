import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalTools, parseToolsProfile, ToolCatalog } from '../src/lib/tool-catalog.js';
import { ToolRegistry } from '../src/lib/tool-registry.js';
import { toolCoverageProblems } from '../src/lib/tool-names.js';
import { renderToolNamesDoc } from '../src/lib/tool-names-doc.js';
import { canonicalToolName } from '../src/runtime/tool-name.js';
import { ToolTranslator } from '../src/runtime/tool-io.js';
import { parseRunnerConfig } from '../src/runtime/runner-config.js';
import type { JsonValue } from '../src/runtime/json.js';
import type { MCPDefinition } from '../src/definitions/mcp.js';
import type { DataMap, ToolsProfile } from '../src/types.js';

const widget = { description: 'A client widget.', native: ['Widget'], input: { target: { type: 'string', description: 'What to open.' } }, result: { text: { type: 'string', description: 'The output.' } }, io: { input: { target: 'args.t' }, result: { text: ['out.0.text'] } } };
const profile = (tools: DataMap = {}, mcp: DataMap = {}): ToolsProfile => parseToolsProfile({ operations: { shell: { native: ['Run'] }, question: { note: 'none' } }, mcp: { native: 'm__{server}__{operation}', ...mcp }, ...tools }, canonicalTools());
const docs = (tools: DataMap): MCPDefinition => ({
  schemaVersion: 1, kind: 'mcp', name: 'docs', description: 'Docs.', version: '1.0.0', transport: { type: 'http', url: 'https://example.invalid/mcp' }, tools,
} as unknown as MCPDefinition);
const search = { search: { description: 'Search.', input: { query: { type: 'string', description: 'The query.' } }, result: { text: { type: 'string', description: 'Hits.' }, count: { type: 'integer', description: 'Hit count.', optional: true } } } };
const mcpIo = { input: { query: 'arguments.q' }, result: { text: ['content.0.text'], count: 'meta.n' } };

test('the registry merges catalog and profile-defined tools; equal duplicate definitions are accepted', () => {
  const a = profile({ defined: { widget } });
  const registry = ToolRegistry.of([{ name: 'a', tools: a }, { name: 'b', tools: profile({ defined: { widget: { ...widget, native: ['OtherWidget'] } } }) }]);
  assert.ok(registry.has('widget') && registry.has('shell'));
  assert.deepEqual(registry.definedIds(), ['widget']);
  assert.deepEqual(Object.keys(registry.fields('widget', 'input') ?? {}), ['target']);
  assert.equal(registry.describe('widget'), 'A client widget.');
  assert.deepEqual(registry.ids().slice(-1), ['widget']);
});

test('conflicting definitions of one id are rejected and the message names promotion to the catalog', () => {
  const other = profile({ defined: { widget: { ...widget, result: { text: { type: 'integer', description: 'The output.' } }, io: { result: { text: 'o' } } } } });
  assert.throws(() => ToolRegistry.of([{ name: 'a', tools: profile({ defined: { widget } }) }, { name: 'b', tools: other }]), /tool widget is defined differently by profiles a and b; promote it to src\/contracts\/tools\.yaml/);
});

test('a defined id resolves where its profile defines it and is unmapped elsewhere', () => {
  const owner = profile({ defined: { widget: { ...widget, contexts: { permission: ['WidgetPerm'] } } } });
  const other = profile();
  const registry = ToolRegistry.of([{ name: 'owner', tools: owner }, { name: 'other', tools: other }]);
  const resolved = new ToolCatalog(owner, registry).resolve('$tools.widget');
  assert.equal(resolved.id, 'widget');
  assert.deepEqual(resolved.native, { default: ['Widget'], permission: ['WidgetPerm'] });
  assert.deepEqual(Object.keys(new ToolCatalog(owner, registry).reference()).slice(-1), ['widget']);
  assert.throws(() => new ToolCatalog(other, registry).resolve('$tools.widget'), /Unmapped value: \$tools\.widget/);
  assert.equal('native' in (new ToolCatalog(other, registry).reference().widget as DataMap), false);
  assert.throws(() => new ToolCatalog(other, registry).resolve('$tools.nonsense'), /Unknown tool/);
});

test('the runner table carries defined tools: names, io with required flags, rewritesResult', () => {
  const owner = profile({ defined: { widget } });
  const catalog = new ToolCatalog(owner);
  const table = catalog.nativeNames();
  assert.equal(table.names.Widget, 'widget');
  assert.deepEqual(table.io.widget, { input: { target: { paths: ['args.t'], required: true } }, result: { text: { paths: ['out.0.text'], required: true } } });
  assert.equal(catalog.rewritesResult('$tools.widget'), true);
  assert.equal('mcpIo' in table, false);
});

test('coverage requires a defined tool to map each field side it declares', () => {
  const { io: _io, ...unmapped } = widget;
  assert.deepEqual(toolCoverageProblems('p', { ...profile({ defined: { widget } }), operations: Object.fromEntries(canonicalTools().ids().map(id => [id, { note: 'none' }])) }), []);
  const problems = toolCoverageProblems('p', { ...profile({ defined: { widget: unmapped } }), operations: Object.fromEntries(canonicalTools().ids().map(id => [id, { note: 'none' }])) });
  assert.deepEqual(problems, ['p: tools.defined.widget.io.input is not mapped', 'p: tools.defined.widget.io.result is not mapped']);
});

test('docs/tool-names lists defined tools, and unmapped for a profile that does not define them', () => {
  const text = renderToolNamesDoc([{ name: 'owner', tools: profile({ defined: { widget } }, { io: mcpIo }) }, { name: 'other', tools: profile() }]);
  assert.match(text, /\| `\$tools\.widget` \| `Widget` \| target ← `args\.t` \| text ← `out\.0\.text` \| {2}\|/);
  assert.ok(text.includes('| `$tools.widget` |  |  |  | not mapped |'));
  assert.match(text, /MCP field mapping.*input query ← `arguments\.q`/);
});

test('MCP descriptors reach the runner table only for the closure, and the runner applies tools.mcp.io to them', () => {
  const tools = profile({}, { io: mcpIo });
  const catalog = new ToolCatalog(tools);
  assert.equal('mcpTools' in catalog.nativeNames(), false);
  const registry = catalog.registry.withMcp([docs(search)]);
  const table = catalog.nativeNames(registry);
  assert.deepEqual(Object.keys(table.mcpTools ?? {}), ['docs.search']);
  const config = parseRunnerConfig(JSON.stringify({
    schemaVersion: 1, hookId: 'hook:x', event: 'tool.after', harness: 'h', handler: { command: 'node', args: [], cwd: 'project', timeoutSeconds: 5, onError: 'allow' }, input: {}, output: {}, effects: [], tools: table,
  }));
  assert.equal(canonicalToolName('m__docs__search', config.tools), 'mcp.docs.search');
  const translator = new ToolTranslator(config.tools);
  const native: JsonValue = { arguments: { q: 'hello' }, content: [{ text: 'hits' }], meta: { n: 3 } };
  assert.deepEqual(translator.input('mcp.docs.search', native), { query: 'hello' });
  assert.deepEqual(translator.result('mcp.docs.search', native), { text: 'hits', count: 3 });
  assert.deepEqual(translator.result('mcp.docs.search', { content: [{ text: 'hits' }] }), { text: 'hits' });
  assert.equal(translator.result('mcp.docs.search', { meta: { n: 3 } }), undefined);
  assert.equal(translator.result('mcp.docs.other', native), undefined);
  assert.equal(translator.canRewrite('mcp.docs.search'), true);
  assert.deepEqual(translator.nativeResult('mcp.docs.search', { text: 'new' }, native), { arguments: { q: 'hello' }, content: [{ text: 'new' }], meta: { n: 3 } });
});

test('rewrite-output on an MCP tool is planned only where the profile maps result fields the definition declares', () => {
  const mapped = new ToolCatalog(profile({}, { io: mcpIo }));
  const closure = mapped.registry.withMcp([docs(search)]);
  assert.equal(mapped.rewritesResult('$tools.mcp.docs.search', closure), true);
  assert.equal(mapped.rewritesResult('$tools.mcp.docs.search'), false);
  assert.equal(mapped.rewritesResult('$tools.mcp.docs.missing', closure), false);
  assert.equal(mapped.rewritesResult('$tools.mcp.other.search', closure), false);
  const noIo = new ToolCatalog(profile());
  assert.equal(noIo.rewritesResult('$tools.mcp.docs.search', noIo.registry.withMcp([docs(search)])), false);
  const noResult = new ToolCatalog(profile({}, { io: { input: { query: 'arguments.q' } } }));
  assert.equal(noResult.rewritesResult('$tools.mcp.docs.search', noResult.registry.withMcp([docs(search)])), false);
});


test('one input root maps each operation own arguments without repeating their names in a profile', () => {
  const tools = profile({}, { io: { inputRoot: ['arguments', '$'], input: { query: 'override' }, result: { text: ['blocks[*].value'] } } });
  const catalog = new ToolCatalog(tools);
  const table = catalog.nativeNames(catalog.registry.withMcp([docs(search)]));
  const config = parseRunnerConfig(JSON.stringify({ schemaVersion: 1, hookId: 'hook:x', event: 'tool.after', harness: 'h', handler: { command: 'node', args: [], cwd: 'project', timeoutSeconds: 5, onError: 'allow' }, input: {}, output: {}, effects: [], tools: table }));
  const translator = new ToolTranslator(config.tools);
  assert.deepEqual(translator.input('mcp.docs.search', { override: 'custom', arguments: { query: 'ignored', extra: true } }), { query: 'custom' });
  const plain = new ToolCatalog(profile({}, { io: { inputRoot: ['arguments', '$'] } }));
  const rooted = new ToolTranslator(plain.nativeNames(plain.registry.withMcp([docs(search)])));
  assert.deepEqual(rooted.input('mcp.docs.search', { arguments: { query: 'nested', extra: true } }), { query: 'nested' });
  assert.deepEqual(rooted.input('mcp.docs.search', { query: 'direct' }), { query: 'direct' });
  assert.equal(rooted.input('mcp.docs.search', { arguments: {} }), undefined);
  assert.equal(rooted.input('mcp.docs.unknown', { query: 'opaque' }), undefined);
  assert.throws(() => profile({}, { io: { inputRoot: [] } }), /inputRoot/);
  const invalid = { ...table, mcpIo: { inputRoot: [] } };
  assert.throws(() => parseRunnerConfig(JSON.stringify({ ...config, tools: invalid })), /inputRoot/);
});

test('joined text arrays round-trip through one rewritten block while preserving other content and metadata', () => {
  const catalog = new ToolCatalog(profile({}, { io: { result: { text: ['blocks[*].value'] } } }));
  const translator = new ToolTranslator(catalog.nativeNames(catalog.registry.withMcp([docs(search)])));
  const original: JsonValue = { blocks: [{ value: 'first', tag: 'keep' }, { image: 'pixels' }, { value: 'second' }], metadata: { stable: true } };
  assert.deepEqual(translator.result('mcp.docs.search', original), { text: 'first\nsecond' });
  const rewritten = translator.nativeResult('mcp.docs.search', { text: 'new\ntext' }, original);
  assert.deepEqual(rewritten, { blocks: [{ value: 'new\ntext', tag: 'keep' }, { image: 'pixels' }], metadata: { stable: true } });
  assert.deepEqual(translator.result('mcp.docs.search', rewritten), { text: 'new\ntext' });
  assert.equal((original.blocks as JsonValue[]).length, 3);
  assert.equal(translator.result('mcp.docs.search', { blocks: [{ image: 'pixels' }] }), undefined);
  assert.throws(() => translator.nativeResult('mcp.docs.search', { text: 'new' }, { blocks: [] }), /original string block/);
  assert.throws(() => translator.nativeResult('mcp.docs.search', { text: 3 }, original), /must be a string/);
});

test('a required unmapped MCP field keeps the side opaque and prevents partial rewrites', () => {
  const shape = { find: { description: 'Find.', result: { text: { type: 'string', description: 'Text.' }, count: { type: 'integer', description: 'Count.' } } } };
  const catalog = new ToolCatalog(profile({}, { io: { result: { text: 'value' } } }));
  const registry = catalog.registry.withMcp([docs(shape)]);
  const translator = new ToolTranslator(catalog.nativeNames(registry));
  assert.equal(translator.result('mcp.docs.find', { value: 'partial' }), undefined);
  assert.equal(translator.canRewrite('mcp.docs.find'), false);
  assert.equal(catalog.rewritesResult('$tools.mcp.docs.find', registry), false);
  assert.throws(() => translator.nativeResult('mcp.docs.find', { text: 'partial' }, { value: 'old' }), /complete result mapping/);
});


test('result rewrites discard declared stale object properties, preserving originals, unrelated metadata and non-text blocks', () => {
  const owner = profile({ defined: { widget: { ...widget, io: { result: { text: 'blocks[*].value' }, resultOmit: ['structured', 'meta.total'] } } } });
  const table = new ToolCatalog(owner).nativeNames();
  const config = parseRunnerConfig(JSON.stringify({ schemaVersion: 1, hookId: 'x', event: 'tool.after', harness: 'fake', handler: { command: 'node', args: [], cwd: 'project', timeoutSeconds: 5, onError: 'allow' }, input: {}, output: {}, effects: [], tools: table }));
  const translator = new ToolTranslator(config.tools);
  const original: JsonValue = { structured: [{ secret: 'old' }], blocks: [{ value: 'first' }, { image: 'pixels' }, { value: 'second' }], meta: { total: 2, stable: true } };
  assert.deepEqual(translator.result('widget', original), { text: 'first\nsecond' });
  assert.deepEqual(translator.nativeResult('widget', { text: 'replacement' }, original), { blocks: [{ value: 'replacement' }, { image: 'pixels' }], meta: { stable: true } });
  assert.deepEqual(translator.nativeResult('widget', {}, original), original);
  assert.ok('structured' in original);
  assert.deepEqual(translator.nativeResult('widget', { text: '' }, { blocks: [{ value: 'empty' }] }), { blocks: [{ value: '' }] });
  const mcp = new ToolCatalog(profile({}, { io: { result: { text: 'blocks[*].value' }, resultOmit: ['structured'] } }));
  const mcpTranslator = new ToolTranslator(mcp.nativeNames(mcp.registry.withMcp([docs(search)])));
  assert.deepEqual(mcpTranslator.nativeResult('mcp.docs.search', { text: 'replacement' }, original), { blocks: [{ value: 'replacement' }, { image: 'pixels' }], meta: { total: 2, stable: true } });
});

test('result omission rejects missing mappings, overlapping paths and unsafe/root/array paths at both configuration boundaries', () => {
  for (const omitted of [[], ['$'], ['blocks'], ['blocks.0.value'], ['__proto__.x'], ['meta.constructor'], ['blocks[*].value']]) {
    assert.throws(() => profile({ defined: { widget: { ...widget, io: { result: { text: 'blocks[*].value' }, resultOmit: omitted } } } }), /resultOmit/);
    assert.throws(() => parseRunnerConfig(JSON.stringify({ schemaVersion: 1, hookId: 'x', event: 'tool.after', harness: 'fake', handler: { command: 'node', args: [], cwd: 'project', timeoutSeconds: 5, onError: 'allow' }, input: {}, output: {}, effects: [], tools: { names: {}, mcp: 'm__{server}__{operation}', io: { widget: { result: { text: { paths: ['blocks[*].value'], required: true } }, resultOmit: omitted } } } })), /resultOmit/);
  }
  assert.throws(() => profile({ defined: { widget: { ...widget, io: { resultOmit: ['structured'] } } } }), /requires a result mapping/);
  assert.throws(() => profile({}, { io: { result: { text: '$' }, resultOmit: ['structured'] } }), /overlaps/);
  assert.throws(() => profile({ io: { shell: { result: { output: 'text' }, resultOmit: ['text.nested'] } } }), /overlaps/);
});
