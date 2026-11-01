import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalTools, parseToolsProfile } from '../src/lib/tool-catalog.js';
import { parseDefinition } from '../src/lib/contracts.js';
import type { DataMap } from '../src/types.js';
import type { MCPDefinition } from '../src/definitions/mcp.js';

const base = { operations: { shell: { native: ['Run'] } }, mcp: { native: 'm__{server}__{operation}' } };
const parse = (tools: DataMap) => parseToolsProfile({ ...base, ...tools }, canonicalTools());
const widget = { description: 'A client widget.', native: ['Widget'], input: { target: { type: 'string', description: 'What to open.' } }, result: { text: { type: 'string', description: 'The output.' } } };

test('a profile defines the tools it provides beyond the catalog, with its own fields and paths', () => {
  const parsed = parse({ defined: { widget: { ...widget, contexts: { permission: ['WidgetPerm'] }, io: { input: { target: 'args.t' }, result: { text: ['out.0.text'] } } } } });
  assert.deepEqual(parsed.defined?.widget.native, ['Widget']);
  assert.deepEqual(parsed.defined?.widget.contexts, { permission: ['WidgetPerm'] });
  assert.deepEqual(parsed.defined?.widget.io, { input: { target: ['args.t'] }, result: { text: ['out.0.text'] } });
  assert.deepEqual(Object.keys(parsed.defined?.widget.result ?? {}), ['text']);
});

test('a defined tool must not reuse a catalog id and must declare names and consistent paths', () => {
  assert.throws(() => parse({ defined: { shell: widget } }), /already a catalog tool/);
  assert.throws(() => parse({ defined: { Widget: widget } }), /invalid tool id/);
  assert.throws(() => parse({ defined: { widget: { description: 'x' } } }), /native: required/);
  assert.throws(() => parse({ defined: { widget: { ...widget, extra: 1 } } }), /unknown field extra/);
  assert.throws(() => parse({ defined: { widget: { ...widget, io: { input: { nope: 'p' } } } } }), /not a canonical field \(known: target\)/);
  assert.throws(() => parse({ defined: { widget: { ...widget, input: { target: { type: 'object', description: 'x' } } } } }), /expected string, integer or boolean/);
});

test('tools.mcp.io maps canonical fields once for every MCP server', () => {
  const parsed = parse({ mcp: { ...base.mcp, io: { result: { text: ['content.0.text'] }, input: { query: 'arguments.query' } } } });
  assert.deepEqual(parsed.mcp.io, { input: { query: ['arguments.query'] }, result: { text: ['content.0.text'] } });
  assert.throws(() => parse({ mcp: { ...base.mcp, io: { other: {} } } }), /tools\.mcp\.io: unknown field other/);
  assert.throws(() => parse({ mcp: { ...base.mcp, io: { result: { text: [] } } } }), /non-empty list of paths/);
});

test('an MCP definition carries the canonical fields of its operations', async () => {
  const mcp = { schemaVersion: 1, kind: 'mcp', name: 'docs', description: 'Docs.', version: '1.0.0', transport: { type: 'http', url: 'https://example.invalid/mcp' },
    tools: { search: { description: 'Search.', input: { query: { type: 'string', description: 'The query.' } }, result: { text: { type: 'string', description: 'Hits.', optional: true } } } } };
  const parsed = await parseDefinition(mcp, 'mcp', 'docs') as MCPDefinition;
  assert.deepEqual(Object.keys(parsed.tools ?? {}), ['search']);
  await assert.rejects(parseDefinition({ ...mcp, tools: { search: { input: {} } } }, 'mcp', 'docs'), /description|required/);
  await assert.rejects(parseDefinition({ ...mcp, tools: { search: { description: 'x', input: { query: { type: 'date', description: 'x' } } } } }, 'mcp', 'docs'));
});


test('mapped catalog and profile-defined sides must include every required canonical field', () => {
  assert.throws(() => parse({ io: { shell: { result: { exitCode: 'code' } } } }), /tools\.io\.shell\.result\.output: required canonical field is not mapped/);
  const complete = { ...widget, input: { ...widget.input, mode: { type: 'string', description: 'Mode.' } }, io: { input: { target: 'arg.target' }, result: { text: 'out' } } };
  assert.throws(() => parse({ defined: { widget: complete } }), /tools\.defined\.widget\.io\.input\.mode: required canonical field is not mapped/);
  const optional = { ...complete, input: { ...complete.input, mode: { ...complete.input.mode, optional: true } } };
  assert.ok(parse({ defined: { widget: optional } }).defined?.widget);
});
