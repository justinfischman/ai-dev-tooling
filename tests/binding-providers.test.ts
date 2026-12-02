import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fixture, harnessFromData, writeEntity } from './helpers.js';
import { loadSource } from '../src/lib/source.js';
import { select } from '../src/lib/selection.js';
import { render } from '../src/lib/render.js';
import { yamlMap } from '../src/lib/validation.js';
import type { DataMap } from '../src/types.js';

// Synthetic data only: the synthetic-v2 fixture, edited in memory.
async function data(edit: (transforms: DataMap) => void): Promise<DataMap> {
  const raw = yamlMap(await readFile(new URL('../../tests/fixtures/profiles/synthetic-v2.yaml', import.meta.url), 'utf8'), 'synthetic-v2');
  ((raw.tools as DataMap).operations as DataMap).websearch = { note: 'Synthetic clients cannot search.' };
  edit(raw.transforms as DataMap);
  return raw;
}
const toolNotes = (notes: readonly string[]): string[] => notes.filter(text => text.endsWith(': no native equivalent; remains an operation requirement.'));

test('the profile, not the item kind, selects the provider: an unbound agent reports no tool notes', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'agent', 'sample', { capabilities: ['$tools.question'] });
  const selection = select(await loadSource(f.source), ['agent:sample']);
  const bound = render(selection, await harnessFromData(await data(() => undefined)), f.target);
  assert.equal(toolNotes(bound.notes).length, 1);
  const unbound = render(selection, await harnessFromData(await data(transforms => { delete (transforms.agent as DataMap).bindings; })), f.target);
  assert.deepEqual(toolNotes(unbound.notes), []);
});

test('a kind without capabilities that a profile binds gets no tools and no notes', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'skill', 'plain');
  const harness = await harnessFromData(await data(transforms => { (transforms.skill as DataMap).bindings = { TOOLS: { provider: 'effectiveTools' } }; }));
  assert.deepEqual(toolNotes(render(select(await loadSource(f.source), ['skill:plain']), harness, f.target).notes), []);
});

test('unmapped-tool notes keep the capability declaration order', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'agent', 'sample', { capabilities: ['$tools.websearch', '$tools.question'] });
  const notes = toolNotes(render(select(await loadSource(f.source), ['agent:sample']), await harnessFromData(await data(() => undefined)), f.target).notes);
  assert.equal(notes.length, 2);
  assert.ok(notes[0]!.startsWith('$tools.websearch:'), notes[0]);
  assert.ok(notes[1]!.startsWith('$tools.question:'), notes[1]);
});

test('a skill field maps a nested metadata key from the invocation flags', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'skill', 'listed', { invocation: { automatic: true, alwaysInPrompt: true } });
  await writeEntity(f.source, 'skill', 'quiet', { invocation: { automatic: true } });
  const harness = await harnessFromData(await data(transforms => {
    (transforms.skill as DataMap).fields = { name: '$skill.name', 'metadata.synth/autoinvoke': '$skill.invocation.automatic && $skill.invocation.alwaysInPrompt' };
  }));
  const projection = render(select(await loadSource(f.source), ['skill:listed', 'skill:quiet']), harness, f.target);
  const body = (name: string): string => projection.files.find(file => file.path.endsWith(`skills/${name}/SKILL.md`))!.bytes.toString('utf8');
  assert.match(body('listed'), /autoinvoke: true/);
  assert.match(body('quiet'), /autoinvoke: false/);
});
