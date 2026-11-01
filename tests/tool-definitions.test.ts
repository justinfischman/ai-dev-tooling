import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalTools, parseToolsProfile } from '../src/lib/tool-catalog.js';
import { parseDefinition } from '../src/lib/contracts.js';
import type { DataMap } from '../src/types.js';
import { fakeHarness } from './helpers.js';

const base = { operations: { shell: { native: ['Run'] } }, mcp: { native: 'm__{server}__{operation}' } };
const parse = (tools: DataMap) => parseToolsProfile({ ...base, ...tools }, canonicalTools());
const widget = { description: 'A client widget.', native: ['Widget'] };

test('client-defined identities require names, support contexts and cannot reuse reserved or catalog ids', () => {
  const parsed = parse({ defined: { widget: { ...widget, contexts: { permission: ['WidgetPerm'] } } } });
  assert.deepEqual(parsed.defined?.widget, { ...widget, contexts: { permission: ['WidgetPerm'] } });
  assert.throws(() => parse({ defined: { shell: widget } }), /already a catalog tool/);
  assert.throws(() => parse({ defined: { mcp: widget } }), /reserved/);
  assert.throws(() => parse({ defined: { Widget: widget } }), /invalid tool id/);
  assert.throws(() => parse({ defined: { widget: { description: 'x' } } }), /native: required/);
});

test('removed payload declarations have migration diagnostics instead of silently changing behavior', async () => {
  assert.throws(() => parse({ io: {} }), /tools.io was removed/);
  assert.throws(() => parse({ mcp: { ...base.mcp, io: {} } }), /tools.mcp.io was removed/);
  for (const key of ['input', 'result', 'io']) assert.throws(() => parse({ defined: { widget: { ...widget, [key]: {} } } }), /providers own payload schemas/);
  const mcp = { schemaVersion: 1, kind: 'mcp', name: 'docs', description: 'Docs.', version: '1.0.0', transport: { type: 'http', url: 'https://example.invalid/mcp' } };
  assert.equal((await parseDefinition(mcp, 'mcp')).kind, 'mcp');
  await assert.rejects(parseDefinition({ ...mcp, tools: {} }, 'mcp'), /tools.*removed/);
});

test('external-profile validation rejects obsolete mapping configuration with migration guidance', async () => {
  await assert.rejects(fakeHarness({ tools: { io: {} } }), /tools.io was removed/);
  await assert.rejects(fakeHarness({ tools: { mcp: { io: {} } } }), /tools.mcp.io was removed/);
  await assert.rejects(fakeHarness({ tools: { defined: { widget: { ...widget, result: {} } } } }), /providers own payload schemas/);
});
