import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToolNamesDoc } from '../src/lib/tool-names-doc.js';
import type { ToolsProfile } from '../src/types.js';

const tools: ToolsProfile = {
  operations: { shell: { native: ['Sh'], contexts: { allow: ['Sh', 'Sh2'] } }, read: { native: ['Rd'] }, question: { note: 'none | really' } },
  mcp: { native: 'm__{server}__{operation}' },
};

test('the tool-names page lists native names, contexts, notes and availability per profile', () => {
  const text = renderToolNamesDoc([{ name: 'fake', tools }]);
  assert.match(text, /^## fake$/m);
  assert.ok(text.includes('| `$tools.shell` | `Sh`, `Sh2` |  |'));
  assert.ok(text.includes('| `$tools.read` | `Rd` |  |'));
  assert.ok(text.includes('none \\| really'));
  assert.match(text, /\| `\$tools\.grep` .* not mapped \|/);
  assert.equal(renderToolNamesDoc([{ name: 'fake', tools }]), text);
});
