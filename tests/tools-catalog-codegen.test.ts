import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { canonicalTools } from '../src/lib/tool-catalog.js';
import { renderToolsCatalog } from '../src/lib/tools-codegen.js';
import { parseTool } from '../src/lib/capabilities.js';
import { mcpTool, Tools, TOOL_IDS, type ToolInput, type ToolResult } from '../src/definitions/tools.js';

test('the committed typed catalog is exactly what tools.yaml generates', async () => {
  const committed = await readFile(new URL('../../src/definitions/tools-catalog.ts', import.meta.url), 'utf8');
  assert.equal(committed, renderToolsCatalog(canonicalTools()));
});

test('every Tools entry is a reference the resolver accepts and the id the envelope reports', () => {
  assert.deepEqual(Object.keys(Tools).sort(), [...TOOL_IDS].sort());
  for (const id of TOOL_IDS) {
    assert.equal(Tools[id].id, id);
    assert.equal(parseTool(Tools[id].reference).qualified, id);
    assert.equal(Tools[id].description, canonicalTools().describe(id));
  }
  const mcp = mcpTool('fs', 'read.text');
  assert.deepEqual([mcp.id, mcp.reference], ['mcp.fs.read.text', '$tools.mcp.fs.read.text']);
  assert.equal(parseTool(mcp.reference).operation, 'read.text');
});

test('canonical input and result shapes are typed from the catalog', () => {
  const input: ToolInput<'shell'> = { command: 'npm test' };
  const result: ToolResult<'shell'> = { output: 'ok' };
  assert.deepEqual([input.command, result.output, result.exitCode], ['npm test', 'ok', undefined]);
  const grepInput: ToolInput<'grep'> = { pattern: 'needle' };
  const grepResult: ToolResult<'grep'> = { text: 'No matches found' };
  assert.deepEqual([grepInput.pattern, grepInput.path, grepResult.text], ['needle', undefined, 'No matches found']);
  // @ts-expect-error glob is opaque: it has no canonical input shape.
  const opaque: ToolInput<'glob'> | undefined = undefined;
  assert.equal(opaque, undefined);
});
