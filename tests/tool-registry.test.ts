import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalTools, parseToolsProfile, ToolCatalog } from '../src/lib/tool-catalog.js';
import { ToolRegistry } from '../src/lib/tool-registry.js';
import { unknownToolReferences } from '../src/lib/tool-names.js';
import { canonicalToolName } from '../src/lib/tool-name-resolver.js';

test('registry aggregates client-owned identities without requiring shared payload schemas', () => {
  const a = parseToolsProfile({ operations: {}, defined: { widget: { description: 'Widget.', native: ['WidgetA'] } }, mcp: { native: 'm__{server}__{operation}' } }, canonicalTools());
  const b = parseToolsProfile({ operations: {}, defined: { widget: { description: 'Widget on B.', native: ['WidgetB'] }, another: { description: 'Another.', native: ['Another'] } }, mcp: a.mcp }, canonicalTools());
  const registry = ToolRegistry.of([{ name: 'a', tools: a }, { name: 'b', tools: b }]);
  assert.deepEqual(registry.definedIds(), ['widget', 'another']);
  assert.deepEqual(unknownToolReferences(['$tools.widget', '$tools.nope', '$tools.mcp.docs.find'], registry), ['$tools.nope']);
  const catalog = new ToolCatalog(a, registry);
  assert.deepEqual(catalog.resolve('$tools.widget').native, { default: ['WidgetA'] });
  assert.equal(canonicalToolName('WidgetA', catalog.nativeNames()), 'widget');
  assert.throws(() => catalog.resolve('$tools.another'), /Unmapped value/);
  assert.deepEqual(catalog.nativeNames(), { names: { WidgetA: 'widget' }, mcp: a.mcp.native });
});
