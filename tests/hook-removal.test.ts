import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { loadSource } from '../src/lib/source.js';
import { entityId } from '../src/lib/validation.js';
import { KINDS } from '../src/types.js';
import { fakeHarness, fixture } from './helpers.js';

test('hooks are not an installer kind', () => {
  assert.deepEqual([...KINDS], ['agent', 'skill', 'rule', 'command', 'bundle', 'mcp']);
  assert.throws(() => entityId('hook:guard'), /no longer an installer kind.*docs\/migration-hooks-removal\.md/);
});

test('an obsolete profile hooks block is rejected with migration guidance, never ignored', async () => {
  await assert.rejects(fakeHarness({ hooks: { mode: 'none' } }), /`hooks` was removed.*docs\/migration-hooks-removal\.md/);
});

test('a collection with a legacy hooks folder is rejected before anything is read', async t => {
  const f = await fixture(t);
  await mkdir(path.join(f.source, 'hooks', 'guard'), { recursive: true });
  await assert.rejects(loadSource(f.source), /legacy hooks\/ folder.*docs\/migration-hooks-removal\.md/);
});
