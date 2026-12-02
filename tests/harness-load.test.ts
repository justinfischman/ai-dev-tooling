import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { completeCollection, fakeProfileData, fixture, harnessFromData, primaryOutput } from './helpers.js';
import { loadHarnessFile } from '../src/lib/harness.js';
import { parseProfile } from '../src/lib/profile-loader.js';
import { loadSource } from '../src/lib/source.js';
import { render } from '../src/lib/render.js';
import { select } from '../src/lib/selection.js';
import type { DataMap } from '../src/types.js';

// Synthetic data only: the generic loader accepts either layout, per entry, in one schemaVersion 1 file.

test('a schemaVersion 1 profile with one new-layout entry loads through the Harness and renders every kind', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  const data = await fakeProfileData();
  (data.transforms as DataMap).command = { path: '.mixed/commands/{name}.md', entrypoint: true, fields: { description: '$command.description' } };
  const harness = await harnessFromData(data, 'mixed');
  assert.equal(harness.schemaVersion, 1);
  assert.equal(primaryOutput(harness, 'command').path, '.mixed/commands/{name}.md');
  assert.equal(primaryOutput(harness, 'skill').path, '.synth/skills/{name}/SKILL.md');
  const projection = render(select(await loadSource(f.source), ['command:review', 'skill:inspect']), harness, f.target);
  const paths = projection.files.map(file => file.path);
  assert.ok(paths.includes('.mixed/commands/review.md'), `rendered ${paths.join(', ')}`);
  assert.ok(paths.includes('.synth/skills/inspect/SKILL.md'));
});

test('kind-independent sections parse the same for every layout and keep their error texts', async () => {
  const old = await parseProfile(await fakeProfileData());
  assert.deepEqual(Object.keys(old.sections).filter(key => key !== 'usage').sort(), ['advisoryFields', 'name', 'schemaVersion', 'scopes', 'tools']);
  const data = await fakeProfileData();
  const scopes = data.scopes as DataMap;
  await assert.rejects(parseProfile({ ...data, scopes: { ...scopes, global: { root: 'elsewhere', pathMappings: {} } } }), /Scope root must be \. or home-relative/);
  await assert.rejects(parseProfile({ ...data, hooks: {} }), /Profile field `hooks` was removed/);
  await assert.rejects(parseProfile(data, 'other'), /Harness name must match profile filename/);
});

test('loadHarnessFile loads a schemaVersion 2 profile into a renderable Harness', async () => {
  const file = fileURLToPath(new URL('../../tests/fixtures/profiles/synthetic-v2.yaml', import.meta.url));
  const harness = await loadHarnessFile(file);
  assert.equal(harness.schemaVersion, 2);
  assert.ok(harness.model.entries.get('skill'));
  assert.ok(harness.model.entries.get('mcp')?.variants.size);
  assert.ok(harness.toolCatalog);
});
