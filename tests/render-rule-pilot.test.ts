import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fixture, harnessFromData, writeEntity } from './helpers.js';
import { loadSource } from '../src/lib/source.js';
import { select } from '../src/lib/selection.js';
import { render } from '../src/lib/render.js';
import { indexLine } from '../src/lib/sinks.js';
import { yamlMap } from '../src/lib/validation.js';
import { CoverageField, type ResolvedEntry } from '../src/models/transform-model.js';
import type { DataMap } from '../src/types.js';

// Synthetic data only: the synthetic-v2 fixture, edited in memory.
async function data(edit: (rule: DataMap) => void): Promise<DataMap> {
  const raw = yamlMap(await readFile(new URL('../../tests/fixtures/profiles/synthetic-v2.yaml', import.meta.url), 'utf8'), 'synthetic-v2');
  edit((raw.transforms as DataMap).rule as DataMap);
  return raw;
}
const aggregate = (rule: DataMap, extra: DataMap = {}): void => {
  delete rule.fields;
  Object.assign(rule, { path: 'AGENTS.md', sink: 'aggregate' });
  (rule.variants as DataMap)['on-demand'] = { when: "$rule.activation.mode == 'on-demand'", sink: 'file', path: '{dir}/rule-capsules/{name}/RULE.md', ...extra };
};
const text = (projection: ReturnType<typeof render>, path: string): string => {
  const file = projection.files.find(entry => entry.path === path);
  assert.ok(file, `no ${path} in ${projection.files.map(entry => entry.path).join(', ')}`);
  return file.bytes.toString('utf8');
};

test('an aggregate base joins sections, the append line follows its when, and an on-demand variant writes its own file', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'rule', 'always-on');
  await writeEntity(f.source, 'rule', 'scoped', { activation: { mode: 'paths', paths: ['src/**', 'lib/**'] } });
  await writeEntity(f.source, 'rule', 'lazy', { activation: { mode: 'on-demand' } });
  const harness = await harnessFromData(await data(rule => aggregate(rule)));
  const projection = render(select(await loadSource(f.source), ['rule:always-on', 'rule:scoped', 'rule:lazy']), harness, f.target);
  const agents = text(projection, 'AGENTS.md');
  assert.match(agents, /## always-on\n\nFollow always-on instructions\.\n/);
  assert.match(agents, /## scoped\n\nFollow scoped instructions\.\n\nApplies to: src\/\*\*, lib\/\*\*\n/);
  assert.ok(!agents.includes('## lazy'));
  assert.equal(text(projection, '.synth/rule-capsules/lazy/RULE.md').trim(), 'Follow lazy instructions.');
});

test('index lines list each indexed output last in item order, with paths relative to the aggregate file', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'rule', 'always-on');
  await writeEntity(f.source, 'rule', 'b-lazy', { activation: { mode: 'on-demand' }, description: 'Short description' });
  await writeEntity(f.source, 'rule', 'a-lazy', { activation: { mode: 'on-demand' }, description: `${'word '.repeat(30)}end` });
  const harness = await harnessFromData(await data(rule => aggregate(rule, { index: { file: 'AGENTS.md' } })));
  const agents = text(render(select(await loadSource(f.source), ['rule:always-on', 'rule:b-lazy', 'rule:a-lazy']), harness, f.target), 'AGENTS.md');
  const index = agents.slice(agents.indexOf('## on-demand-rules'));
  assert.ok(agents.indexOf('## always-on') < agents.indexOf('## on-demand-rules'));
  const lines = index.trimEnd().split('\n');
  assert.equal(lines[2], 'Load a rule below when its description matches the task:');
  assert.equal(lines[4], `- a-lazy — ${'word '.repeat(19)}word… → .synth/rule-capsules/a-lazy/RULE.md`);
  assert.equal(lines[5], '- b-lazy — Short description → .synth/rule-capsules/b-lazy/RULE.md');
  assert.equal(lines.length, 6);
});

test('a `!= always` capsule variant sends every non-always rule to a capsule and lists its globs in the index', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'rule', 'always-on');
  await writeEntity(f.source, 'rule', 'scoped', { activation: { mode: 'paths', paths: ['src/**', 'lib/**'] }, description: 'Scoped rule' });
  await writeEntity(f.source, 'rule', 'lazy', { activation: { mode: 'on-demand' }, description: 'Lazy rule' });
  const harness = await harnessFromData(await data(rule => {
    aggregate(rule);
    const variants = rule.variants as DataMap;
    variants.capsule = { ...(variants['on-demand'] as DataMap), when: "$rule.activation.mode != 'always'", index: { file: 'AGENTS.md', globs: '$rule.activation.paths' } };
    delete variants['on-demand'];
  }));
  const projection = render(select(await loadSource(f.source), ['rule:always-on', 'rule:scoped', 'rule:lazy']), harness, f.target);
  const agents = text(projection, 'AGENTS.md');
  assert.ok(agents.includes('## always-on'));
  assert.ok(!agents.includes('## scoped') && !agents.includes('## lazy'));
  assert.ok(agents.includes('- scoped — Scoped rule (applies to: src/**, lib/**) → .synth/rule-capsules/scoped/RULE.md'));
  assert.ok(agents.includes('- lazy — Lazy rule → .synth/rule-capsules/lazy/RULE.md'));
  assert.ok(projection.files.some(file => file.path === '.synth/rule-capsules/scoped/RULE.md'));
});

test('indexLine adds the globs and cuts a long description on a word boundary', () => {
  const line = indexLine({ name: 'r', description: 'x'.repeat(150), globs: ['a/**', 'b/**'], limit: 100, from: 'docs/AGENTS.md', to: 'docs/caps/r.md' });
  assert.equal(line, `- r — ${'x'.repeat(100)}… (applies to: a/**, b/**) → caps/r.md`);
  assert.equal(indexLine({ name: 'r', description: '  ', globs: [], limit: 100, from: 'AGENTS.md', to: 'c/r.md' }), '- r → c/r.md');
  assert.equal(indexLine({ name: 'r', description: 'one two three', globs: [], limit: 6, from: 'AGENTS.md', to: 'c/r.md' }), '- r — one… → c/r.md');
});

test('contract: embed appends the canonical contract and omit leaves it out', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'rule', 'plain');
  const picked = select(await loadSource(f.source), ['rule:plain']);
  const omitted = text(render(picked, await harnessFromData(await data(() => undefined)), f.target), '.synth/rules/plain.md');
  const embedded = text(render(picked, await harnessFromData(await data(rule => { rule.contract = 'embed'; })), f.target), '.synth/rules/plain.md');
  assert.ok(!omitted.includes('Canonical definition contract'));
  assert.match(embedded, /## Canonical definition contract\n\n```yaml\n/);
});

test('the first matching variant wins and a variant with fields: {} drops the base fields', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'rule', 'scoped', { activation: { mode: 'paths', paths: ['src/**'] } });
  const harness = await harnessFromData(await data(rule => {
    rule.fields = { paths: '$rule.activation.paths' };
    rule.variants = {
      first: { when: "$rule.activation.mode == 'paths'", path: '{dir}/first/{name}.md', fields: {} },
      second: { when: "$rule.activation.mode == 'paths'", path: '{dir}/second/{name}.md' },
    };
  }));
  const projection = render(select(await loadSource(f.source), ['rule:scoped']), harness, f.target);
  assert.ok(projection.files.some(file => file.path === '.synth/first/scoped.md'));
  assert.ok(!projection.files.some(file => file.path === '.synth/second/scoped.md'));
  assert.ok(!text(projection, '.synth/first/scoped.md').startsWith('---'));
});

test('a value outside the coverage set served by a concrete base adds a note; a value inside it does not', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'rule', 'scoped', { activation: { mode: 'paths', paths: ['src/**'] } });
  const harness = await harnessFromData(await data(() => undefined));
  const entries = harness.model.entries as Map<string, ResolvedEntry>;
  const rule = entries.get('rule')!;
  const picked = select(await loadSource(f.source), ['rule:scoped']);
  entries.set('rule', rule.withCoverage([new CoverageField('$rule.activation.mode', ['always', 'on-demand', 'paths'])]));
  assert.ok(!render(picked, harness, f.target).notes.some(note => note.includes('has no variant')));
  entries.set('rule', rule.withCoverage([new CoverageField('$rule.activation.mode', ['always', 'on-demand'])]));
  assert.ok(render(picked, harness, f.target).notes.includes('rule:scoped: activation.mode "paths" has no variant in this profile; the default rule entry was used.'));
});

test('the index spec is data: heading, intro, limit and the glob source come from the entry', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'rule', 'lazy', { activation: { mode: 'on-demand' }, description: 'alpha beta gamma' });
  const index = { file: 'AGENTS.md', heading: 'capsules', intro: 'Pick one:', limit: 10, globs: '$rule.activation.paths' };
  const harness = await harnessFromData(await data(rule => aggregate(rule, { index })));
  const agents = text(render(select(await loadSource(f.source), ['rule:lazy']), harness, f.target), 'AGENTS.md');
  assert.equal(agents, '## capsules\n\nPick one:\n\n- lazy — alpha beta… → .synth/rule-capsules/lazy/RULE.md\n');
});

test('outputs indexing one file with different headings make separate sections in heading order, each with its own format', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'rule', 'one', { activation: { mode: 'on-demand' }, description: 'alpha' });
  await writeEntity(f.source, 'rule', 'two', { activation: { mode: 'paths', paths: ['src/**', 'lib/**'] }, description: 'beta' });
  const harness = await harnessFromData(await data(rule => {
    aggregate(rule, { index: { file: 'AGENTS.md', heading: 'zeta', intro: 'Z:' } });
    (rule.variants as DataMap).scoped = { when: "$rule.activation.mode == 'paths'", sink: 'file', path: '{dir}/scoped/{name}.md', index: { file: 'AGENTS.md', heading: 'alpha', intro: 'A:', globs: '$rule.activation.paths', format: '* {{ name }} [{{globs}}] {{description}} @ {{path}}' } };
  }));
  const agents = text(render(select(await loadSource(f.source), ['rule:one', 'rule:two']), harness, f.target), 'AGENTS.md');
  assert.equal(agents, '## alpha\n\nA:\n\n* two [src/**, lib/**] beta @ .synth/scoped/two.md\n\n## zeta\n\nZ:\n\n- one — alpha → .synth/rule-capsules/one/RULE.md\n');
});

test('two outputs using one heading in one file with different intros is an error; an unknown or malformed index key is rejected on load', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'rule', 'one', { activation: { mode: 'on-demand' } });
  await writeEntity(f.source, 'rule', 'two', { activation: { mode: 'paths', paths: ['src/**'] } });
  const harness = await harnessFromData(await data(rule => {
    aggregate(rule, { index: { file: 'AGENTS.md', heading: 'same', intro: 'first' } });
    (rule.variants as DataMap).scoped = { when: "$rule.activation.mode == 'paths'", sink: 'file', path: '{dir}/scoped/{name}.md', index: { file: 'AGENTS.md', heading: 'same', intro: 'second' } };
  }));
  const picked = select(await loadSource(f.source), ['rule:one', 'rule:two']);
  assert.throws(() => render(picked, harness, f.target), /Harness index collision: AGENTS\.md section "same"/);
  await assert.rejects(harnessFromData(await data(rule => aggregate(rule, { index: { file: 'AGENTS.md', format: '- {{title}}' } }))), /index\.format: unknown marker \{\{title\}\}/);
  await assert.rejects(harnessFromData(await data(rule => aggregate(rule, { index: { file: 'AGENTS.md', colour: 'red' } }))), /index\.colour: unknown field/);
  await assert.rejects(harnessFromData(await data(rule => aggregate(rule, { index: { file: 'AGENTS.md', limit: 0 } }))), /index\.limit: below minimum/);
  await assert.rejects(harnessFromData(await data(rule => aggregate(rule, { index: { heading: 'x' } }))), /index\.file: required/);
});
