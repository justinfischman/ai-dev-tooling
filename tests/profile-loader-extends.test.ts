import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { parseProfile } from '../src/lib/profile-loader.js';
import { extensionRegistry } from '../src/lib/extensions.js';

const parent = fileURLToPath(new URL('../../tests/fixtures/profiles/synthetic-v2.yaml', import.meta.url));

test('the loader resolves extends end to end and attaches each kind\'s coverage', async () => {
  await extensionRegistry.registerProfile(parent);
  const { model } = await parseProfile({ schemaVersion: 2, name: 'kid', extends: 'synthetic-v2', dir: '.kid', transforms: { rule: { variants: { paths: { when: "$rule.activation.mode == 'paths'", path: '{dir}/scoped/{name}.md' } } } } });
  const rule = model.entries.get('rule')!;
  assert.equal(model.name, 'kid');
  assert.equal(model.dir, '.kid');
  assert.equal(rule.base.outputs?.[0]?.path, '.kid/rules/{name}.md');
  assert.deepEqual([...rule.variants.keys()], ['on-demand', 'paths']);
  assert.ok(model.entries.get('skill'));
  assert.deepEqual(rule.coverage.map(field => field.reference), ['$rule.activation.mode']);
  assert.deepEqual(model.entries.get('mcp')!.coverage.map(field => field.reference), ['$mcp.transport.type']);
  assert.ok(model.coverageProblems().some(line => line.includes('$mcp.transport.type "http" has no variant and the base is abstract')));
});
