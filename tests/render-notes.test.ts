import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeHarness, fixture, completeCollection, writeEntity } from './helpers.js';
import { loadSource } from '../src/lib/source.js';
import { select } from '../src/lib/selection.js';
import { render } from '../src/lib/render.js';

test('bundle note text is unchanged and its {id} is replaced', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  const profile = await fakeHarness();
  const notes = render(select(await loadSource(f.source), ['bundle:review-kit']), profile, f.target).notes;
  const note = notes.find(text => text.includes('portable dependency bundle'));
  assert.ok(note);
  assert.match(note, /^bundle:review-kit: installed as a portable dependency bundle; native plugin packages are not generated\.$/);
  assert.ok(!notes.some(text => text.includes('{id}')));
});

test('advisory note text for an unenforced path-scoped rule is unchanged', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'rule', 'scoped', { activation: { mode: 'paths', paths: ['src/**'] } });
  const profile = await fakeHarness({ transforms: { rule: { path: 'AGENTS.md', aggregate: true, fields: {} } } });
  const notes = render(select(await loadSource(f.source), ['rule:scoped']), profile, f.target).notes;
  assert.ok(notes.includes('rule:scoped: activation.paths is preserved in the canonical contract and instructions; this profile does not enforce it natively.'));
});

test('unmapped tool note text is unchanged', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'agent', 'sample', { capabilities: ['$tools.send_agent_message'] });
  const profile = await fakeHarness({ transforms: { agent: { fields: { tools: '$agent.TOOLS[].native.default[]' } } } });
  const notes = render(select(await loadSource(f.source), ['agent:sample']), profile, f.target).notes;
  assert.ok(notes.some(text => text.endsWith(': no native equivalent; remains an operation requirement.')));
});
