import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fixture, harnessFromData, writeEntity } from './helpers.js';
import { loadSource } from '../src/lib/source.js';
import { select } from '../src/lib/selection.js';
import { allowlistSizes, emptyAllowlistProblems } from '../src/lib/tool-allowlist.js';
import { yamlMap } from '../src/lib/validation.js';
import type { DataMap } from '../src/types.js';

// Synthetic data only: the synthetic-v2 fixture with an agent `tools` field reading the given native list.
async function data(list: string): Promise<DataMap> {
  const raw = yamlMap(await readFile(new URL('../../tests/fixtures/profiles/synthetic-v2.yaml', import.meta.url), 'utf8'), 'synthetic-v2');
  const agent = (raw.transforms as DataMap).agent as DataMap;
  (agent.fields as DataMap).tools = { $from: `$agent.TOOLS[].native.${list}[]`, $unique: true };
  return raw;
}

async function sizesFor(t: Parameters<typeof fixture>[0], list: string, capabilities: string[]) {
  const f = await fixture(t);
  await writeEntity(f.source, 'agent', 'sample', { capabilities });
  const selection = select(await loadSource(f.source), ['agent:sample']);
  return allowlistSizes(selection, await harnessFromData(await data(list)));
}

test('allowlistSizes reports the rendered size of a tool-bound field', async t => {
  const sizes = await sizesFor(t, 'default', ['$tools.read', '$tools.shell']);
  assert.deepEqual(sizes, [{ id: 'agent:sample', field: 'tools', declared: 2, rendered: 3 }]);
  assert.deepEqual(emptyAllowlistProblems('synthetic', sizes), []);
});

test('a tool field that resolves to nothing is reported although the agent declares tools', async t => {
  const sizes = await sizesFor(t, 'allow', ['$tools.read']);
  assert.equal(sizes[0]?.rendered, 0);
  assert.equal(emptyAllowlistProblems('synthetic', sizes).length, 1);
});

test('an agent without tools has no allowlist to check', async t => {
  assert.deepEqual(await sizesFor(t, 'allow', []), []);
});
