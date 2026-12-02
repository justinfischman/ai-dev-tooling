import test from 'node:test';
import assert from 'node:assert/strict';
import { load, newProfileData, transformsOf } from './fixtures/profile-data.js';
import type { DataMap } from '../src/types.js';

// Everything here uses the fake profile tests/fixtures/profiles/synthetic-v2.yaml or inline data, never a real harness.

test('integer-like variant names are rejected', async () => {
  for (const name of ['1', '007', '-2']) {
    const data = await newProfileData();
    (transformsOf(data).rule as DataMap).variants = { [name]: { when: "$rule.activation.mode == 'always'", path: '.synth/other/{name}.md' } };
    await assert.rejects(load(data), /variant names must not look like integers/, name);
  }
});

test('variants keep their declared order and need a when expression', async () => {
  const data = await newProfileData();
  const rule = transformsOf(data).rule as DataMap;
  rule.variants = {
    zeta: { when: "$rule.activation.mode == 'always'", path: '.synth/z/{name}.md' },
    alpha: { when: "$rule.activation.mode == 'paths'", path: '.synth/a/{name}.md' },
  };
  assert.deepEqual([...(await load(data)).entries.get('rule')!.variants.keys()], ['zeta', 'alpha']);
  rule.variants = { broken: { path: '.synth/b/{name}.md' } };
  await assert.rejects(load(data), /variants\.broken: when is required/);
});

test('an unsupported variant keeps only when and its message, and rejects other keys or an empty message', async () => {
  const data = await newProfileData();
  const rule = transformsOf(data).rule as DataMap;
  rule.variants = { paths: { when: "$rule.activation.mode == 'paths'", unsupported: 'Cannot do paths' } };
  const variant = (await load(data)).entries.get('rule')!.variants.get('paths')!;
  assert.deepEqual({ ...variant }, { when: "$rule.activation.mode == 'paths'", unsupported: 'Cannot do paths' });
  rule.variants = { paths: { when: "$rule.activation.mode == 'paths'", unsupported: 'x', path: '.synth/p/{name}.md' } };
  await assert.rejects(load(data), /variants\.paths: unsupported cannot be combined with path/);
  rule.variants = { paths: { when: "$rule.activation.mode == 'paths'", unsupported: '  ' } };
  await assert.rejects(load(data), /unsupported: expected the error message as non-empty text/);
});

test('a variant merges its output keys field by field over the base output', async () => {
  const rule = (await load(await newProfileData())).entries.get('rule')!;
  const variant = rule.variants.get('on-demand')!.outputs![0];
  assert.equal(variant.path, '.synth/rule-capsules/{name}/RULE.md');
  assert.deepEqual(variant.append, rule.base.outputs![0].append);
  assert.equal(variant.entrypoint, true);
});

test('{dir} is substituted while loading and {name} stays open', async () => {
  const model = await load(await newProfileData());
  assert.equal(model.dir, '.synth');
  assert.equal(model.entries.get('skill')!.base.outputs![0].path, '.synth/skills/{name}/SKILL.md');
  assert.equal(model.entries.get('skill')!.base.resources!.path, '.synth/skills/{name}');
  assert.equal(model.canonicalPath, '.synth/definitions/{kind}/{name}.yaml');
});

test('{dir} in a note is substituted and {id} is kept for the renderer', async () => {
  const data = await newProfileData();
  (transformsOf(data).skill as DataMap).note = '{id} lives under {dir}';
  assert.equal((await load(data)).entries.get('skill')!.base.note, '{id} lives under .synth');
  assert.equal((await load(await newProfileData())).entries.get('bundle')!.base.note?.startsWith('{id}: installed'), true);
});

test('{dir} without a profile dir is rejected', async () => {
  const data = await newProfileData();
  delete data.dir;
  await assert.rejects(load(data), /\{dir\} is used but the profile declares no dir/);
});

test('{id} and unknown tokens are rejected in paths but {id} is allowed in text', async () => {
  const idPath = await newProfileData();
  (transformsOf(idPath).skill as DataMap).path = '{dir}/skills/{id}/SKILL.md';
  await assert.rejects(load(idPath), /unknown token \{id\}/);
  const unknown = await newProfileData();
  (transformsOf(unknown).skill as DataMap).note = 'see {colour}';
  await assert.rejects(load(unknown), /unknown token \{colour\}/);
  const heading = await newProfileData();
  (transformsOf(heading).skill as DataMap).heading = 'Skill {id}';
  assert.equal((await load(heading)).entries.get('skill')!.base.outputs![0].heading, 'Skill {id}');
});

test('sink: <name> resolves against sinks and the output keeps the sink options and name', async () => {
  const model = await load(await newProfileData());
  const output = model.entries.get('mcp')!.base.outputs![0];
  assert.equal(output.sink, 'merge');
  assert.equal(output.sinkName, 'cfg');
  assert.equal(output.path, '.synth/mcp.json');
  assert.equal(output.format, 'json');
  assert.equal(output.section, 'servers');
  assert.equal(output.key, '{name}');
  assert.equal(output.content, 'none');
  assert.deepEqual(model.sinks.get('cfg'), { sink: 'merge', path: '.synth/mcp.json', format: 'json', section: 'servers', key: '{name}' });
  const stdio = model.entries.get('mcp')!.variants.get('stdio')!;
  assert.equal(stdio.outputs![0].sinkName, 'cfg');
  assert.deepEqual(stdio.outputs![0].fields, { command: '$mcp.transport.command' });
});

test('an output can override a field its named sink supplies', async () => {
  const data = await newProfileData();
  (transformsOf(data).mcp as DataMap).section = 'other';
  const output = (await load(data)).entries.get('mcp')!.base.outputs![0];
  assert.equal(output.section, 'other');
  assert.equal(output.path, '.synth/mcp.json');
});

test('an unknown sink name is rejected and lists the defined sinks', async () => {
  const data = await newProfileData();
  (transformsOf(data).mcp as DataMap).sink = 'missing';
  await assert.rejects(load(data), /unknown sink "missing" \(defined sinks: cfg; built in: file, aggregate, merge\)/);
  const none = await newProfileData();
  delete none.sinks;
  await assert.rejects(load(none), /unknown sink "cfg" \(defined sinks: none;/);
});

test('sink definitions are validated', async () => {
  for (const [sinks, message] of [
    [{ file: { sink: 'merge', path: 'a.json', format: 'json', section: 's', key: '{name}' } }, /sink names may not be file, aggregate or merge/],
    [{ cfg: { path: 'a.json' } }, /sink must be one of file, aggregate, merge/],
    [{ cfg: { sink: 'merge', path: 'a.json', format: 'json', section: 's', key: '{name}', bogus: 1 } }, /sinks\.cfg\.bogus: unknown field/],
  ] as const) {
    const data = await newProfileData();
    data.sinks = sinks;
    await assert.rejects(load(data), message);
  }
});

test('a merge output that lacks its options is rejected', async () => {
  const data = await newProfileData();
  data.sinks = { cfg: { sink: 'merge', path: '.synth/mcp.json' } };
  await assert.rejects(load(data), /merge sinks need format/);
});

test('extends names a registered profile; an unknown id says how to register', async () => {
  const data = await newProfileData();
  data.extends = 'other';
  await assert.rejects(load(data), /unknown profile "other".*--register-profile/);
});

test('an abstract entry is one whose base states no path and no fields', async () => {
  const model = await load(await newProfileData());
  assert.equal(model.entries.get('mcp')!.abstract, true);
  assert.equal(model.entries.get('rule')!.abstract, false);
});

test('outputs cannot be combined with output keys on the same level', async () => {
  const data = await newProfileData();
  (transformsOf(data).skill as DataMap).outputs = [{ path: '.synth/skills/{name}/SKILL.md', fields: {} }];
  await assert.rejects(load(data), /outputs cannot be combined with output keys on the same level/);
});

test('a binding with an unknown provider is rejected', async () => {
  const data = await newProfileData();
  (transformsOf(data).agent as DataMap).bindings = { TOOLS: { provider: 'nothing' } };
  await assert.rejects(load(data), /unknown provider nothing \(registered: effectiveTools/);
});
