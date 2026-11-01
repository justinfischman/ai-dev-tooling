import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToolNamesDoc } from '../src/lib/tool-names-doc.js';
import type { ToolsProfile } from '../src/types.js';

const tools: ToolsProfile = {
  operations: { shell: { native: ['Sh'], contexts: { allow: ['Sh', 'Sh2'] } }, read: { native: ['Rd'] }, question: { note: 'none | really' } },
  io: { shell: { input: { command: ['cmd'] }, result: { output: ['a.0', 'b'] } }, read: { input: { path: ['p'] }, unmapped: ['result'] } },
  mcp: { native: 'm__{server}__{operation}' },
};

test('the tool-names page lists native names, io paths, notes and unmapped sides per profile', () => {
  const text = renderToolNamesDoc([{ name: 'fake', tools }]);
  assert.match(text, /^## fake$/m);
  assert.match(text, /\| `\$tools\.shell` \| `Sh`, `Sh2` \| command ← `cmd` \| output ← `a\.0`, `b` \| {2}\|/);
  assert.match(text, /\| `\$tools\.read` \| `Rd` \| path ← `p` \| not exposed \| {2}\|/);
  assert.match(text, /\| `\$tools\.question` \| {2}\| {2}\| {2}\| none \\\| really \|/);
  assert.match(text, /\| `\$tools\.grep` .* not mapped \|/);
  assert.equal(renderToolNamesDoc([{ name: 'fake', tools }]), text);
});
