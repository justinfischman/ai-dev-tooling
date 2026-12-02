import test from 'node:test';
import assert from 'node:assert/strict';
import { entryShape } from '../src/lib/legacy-profile-adapter.js';
import { comparable, load, newProfileData, oldProfileData, transformsOf, viewOf } from './fixtures/profile-data.js';
import type { DataMap } from '../src/types.js';

// Everything here uses the fake profiles in tests/fixtures/profiles or inline data, never a real harness.

const ALWAYS = "$rule.activation.mode == 'always'";
const PATHS = "$rule.activation.mode == 'paths'";
const ON_DEMAND = "$rule.activation.mode == 'on-demand'";
/** The variants that render something; the adapter also lowers each gap into an unsupported variant. */
const supportedNames = (entry: { variants: ReadonlyMap<string, { unsupported?: string }> }): string[] => [...entry.variants].filter(([, variant]) => variant.unsupported === undefined).map(([name]) => name);

test('the old-layout synthetic profile lowers into the model the v2 synthetic profile declares', async () => {
  const old = await load(await oldProfileData());
  const next = await load(await newProfileData());
  assert.equal(old.canonicalPath, next.canonicalPath);
  assert.deepEqual(old.scopes, next.scopes);
  assert.deepEqual([...old.entries.keys()], [...next.entries.keys()]);
  for (const kind of ['skill', 'command', 'agent', 'bundle']) {
    assert.deepEqual(comparable(old.entries.get(kind)!), comparable(next.entries.get(kind)!), kind);
  }
  assert.deepEqual(comparable(old.entries.get('mcp')!, ['encoding']), comparable(next.entries.get('mcp')!, ['encoding']), 'mcp');
});

// Both layouts infer the merge output's encoding from its file extension through the same function.
test('the lowered mcp output carries the same inferred encoding as the v2 mcp output', async () => {
  const old = await load(await oldProfileData());
  const next = await load(await newProfileData());
  assert.equal(old.entries.get('mcp')!.base.outputs![0].encoding, next.entries.get('mcp')!.base.outputs![0].encoding);
});

test('the old merge sink and the v2 named sink carry the same options', async () => {
  const old = await load(await oldProfileData());
  const next = await load(await newProfileData());
  assert.deepEqual([...old.sinks.values()], [...next.sinks.values()]);
  assert.equal(old.sinks.size, 1);
});

test('the old rule lowers to an abstract base with one variant per mode; the paths variant equals the v2 rule body', async () => {
  const old = await load(await oldProfileData());
  const next = await load(await newProfileData());
  const rule = old.entries.get('rule')!;
  assert.equal(rule.abstract, true);
  assert.deepEqual(supportedNames(rule), ['always', 'paths']);
  assert.equal(rule.base.outputs![0].path, undefined);
  const lowered = comparable(rule) as { variants: [string, { outputs: unknown[]; resources: unknown }][] };
  const v2 = comparable(next.entries.get('rule')!) as { base: { outputs: unknown[]; resources: unknown } };
  assert.deepEqual(lowered.variants[1][1].outputs, v2.base.outputs);
  assert.deepEqual(lowered.variants[1][1].resources, v2.base.resources);
});

test('the old default embeds the contract, the v2 default omits it, and the adapter keeps the old behavior', async () => {
  const old = await load(await oldProfileData());
  const next = await load(await newProfileData());
  assert.equal(old.entries.get('skill')!.base.outputs![0].contract, 'embed');
  assert.equal(next.entries.get('skill')!.base.outputs![0].contract, 'omit');
  const data = await oldProfileData();
  (transformsOf(data).skill as DataMap).embedContract = false;
  assert.equal((await load(data)).entries.get('skill')!.base.outputs![0].contract, 'omit');
});

test('an old-only key marks the entry as the old layout and is lowered', async () => {
  const data = await oldProfileData();
  (transformsOf(data).command as DataMap).aggregate = true;
  const output = (await load(data)).entries.get('command')!.base.outputs![0];
  assert.equal(output.sink, 'aggregate');
  assert.equal(output.encoding, 'text');
});

test('a new-only key marks the entry as the new layout even in a schemaVersion 1 file', async () => {
  const data = await oldProfileData();
  transformsOf(data).skill = { path: '.synth/skills/{name}/SKILL.md', fields: {}, sink: 'file', entrypoint: true };
  const output = (await load(data)).entries.get('skill')!.base.outputs![0];
  assert.equal(output.entrypoint, true);
  assert.equal(output.contract, 'omit');
});

test('an entry that mixes old-only and new-only keys is rejected', async () => {
  const data = await oldProfileData();
  (transformsOf(data).skill as DataMap).entrypoint = true;
  await assert.rejects(load(data), /mixes old-layout keys|unknown field entrypoint/);
  assert.throws(() => entryShape({ resourcePath: 'a', outputs: [] }, 1, 'p.skill'), /p\.skill: mixes old-layout keys \(resourcePath\) with new-layout keys \(outputs\); use one layout per entry/);
});

test('entryShape decides per entry: keys win, otherwise the file version decides', () => {
  assert.equal(entryShape({ path: 'a', fields: {} }, 1, 'p.skill'), 'old');
  assert.equal(entryShape({ path: 'a', fields: {} }, 2, 'p.skill'), 'new');
  assert.equal(entryShape({ aggregate: true, path: 'a' }, 1, 'p.rule'), 'old');
  assert.equal(entryShape({ sink: 'aggregate', path: 'a' }, 1, 'p.rule'), 'new');
});

test('entryShape treats entrypoint, related and heading as new-layout keys; encoding is shared by both layouts', () => {
  for (const key of ['entrypoint', 'related', 'heading']) assert.equal(entryShape({ [key]: true }, 1, 'p.skill'), 'new', key);
  assert.equal(entryShape({ encoding: 'yaml' }, 1, 'p.skill'), 'old');
});

test('an old-only key in a schemaVersion 2 file is rejected with its replacement', async () => {
  assert.throws(() => entryShape({ aggregate: true }, 2, 'p.skill'), /p\.skill: aggregate is not valid in schemaVersion 2; use sink: aggregate/);
  const data = await newProfileData();
  transformsOf(data).skill = { path: '{dir}/skills/{name}/SKILL.md', fields: {}, aggregate: true };
  await assert.rejects(load(data), /aggregate is not valid in schemaVersion 2; use sink: aggregate|unknown field aggregate/);
});

test('top-level mcp and bundle blocks are lowered into entries', async () => {
  const model = await load(await oldProfileData());
  const mcp = model.entries.get('mcp')!;
  assert.equal(mcp.abstract, true);
  assert.deepEqual(supportedNames(mcp), ['stdio']);
  assert.deepEqual([...mcp.variants].filter(([, variant]) => variant.unsupported !== undefined).map(([name, variant]) => [name, variant.unsupported]), [['http', 'Profile cannot represent HTTP transport'], ['sse', 'Profile cannot represent SSE transport']]);
  assert.equal(mcp.base.outputs![0].sink, 'merge');
  assert.equal(mcp.base.outputs![0].path, '.synth/mcp.json');
  const bundle = model.entries.get('bundle')!.base.outputs![0];
  assert.equal(bundle.path, '.synth/bundles/{name}/BUNDLE.yaml');
  assert.equal(bundle.content, 'definition');
  assert.equal(model.entries.get('bundle')!.base.note, '{id}: installed as a portable dependency bundle; native plugin packages are not generated.');
});

test('declaring mcp both under transforms and as a top-level block is rejected', async () => {
  const data = await oldProfileData();
  transformsOf(data).mcp = { sink: 'merge', path: '.synth/other.json', format: 'json', section: 'servers', key: '{name}', content: 'none', fields: {} };
  await assert.rejects(load(data), /declared both under transforms and as a top-level mcp: block/);
});

test('a new-layout mcp under transforms replaces the top-level block in a schemaVersion 1 file', async () => {
  const data = await oldProfileData();
  delete data.mcp;
  transformsOf(data).mcp = { sink: 'merge', path: '.synth/other.json', format: 'json', section: 'servers', key: '{name}', content: 'none', fields: {} };
  assert.equal((await load(data)).entries.get('mcp')!.base.outputs![0].path, '.synth/other.json');
});

test('an old-shaped mcp or bundle entry under transforms is rejected', async () => {
  const data = await oldProfileData();
  delete data.bundle;
  transformsOf(data).bundle = { path: '.synth/bundles/{name}/BUNDLE.yaml', fields: {} };
  await assert.rejects(load(data), /bundle entries under transforms use the new layout/);
});

test('top-level mcp or bundle blocks are rejected in a schemaVersion 2 file', async () => {
  const withMcp = await newProfileData();
  withMcp.mcp = { path: 'x.json', format: 'json', section: 's', resourcePath: 'r/{name}', transports: {} };
  await assert.rejects(load(withMcp), /harness\.mcp is not valid in schemaVersion 2/);
  const withBundle = await newProfileData();
  withBundle.bundle = { resourcePath: 'b/{name}' };
  await assert.rejects(load(withBundle), /harness\.bundle is not valid in schemaVersion 2/);
});

test('dir, sinks, extends and import are rejected in a schemaVersion 1 file', async () => {
  const additions: [string, string | DataMap | string[]][] = [['dir', '.synth'], ['sinks', {}], ['extends', 'x'], ['import', ['x']]];
  for (const [key, value] of additions) {
    const data = await oldProfileData();
    data[key] = value;
    await assert.rejects(load(data), new RegExp(`harness\\.${key}: valid only with schemaVersion: 2`), key);
  }
});

test('a profile with no entry for a kind is rejected with a suggestion', async () => {
  const data = await oldProfileData();
  delete data.bundle;
  await assert.rejects(load(data), /synthetic\.bundle: profile has no transform entry for bundle; add one, for example bundle: \{ path/);
  const noRule = await oldProfileData();
  delete transformsOf(noRule).rule;
  await assert.rejects(load(noRule), /synthetic\.rule: profile has no transform entry for rule/);
});

test('an unknown transforms kind is rejected', async () => {
  const data = await oldProfileData();
  transformsOf(data).gadget = { path: 'x/{name}.md', fields: {} };
  await assert.rejects(load(data), /transforms\.gadget: unknown (field|kind)/);
});

test('supportedActivations lowers to an abstract base plus one variant per supported mode', async () => {
  const data = await oldProfileData();
  Object.assign(transformsOf(data).rule as DataMap, { supportedActivations: ['always', 'on-demand'], onDemandPath: '.synth/rule-capsules/{name}/RULE.md' });
  const rule = (await load(data)).entries.get('rule')!;
  assert.equal(rule.abstract, true);
  assert.deepEqual(supportedNames(rule), ['always', 'on-demand']);
  assert.equal(rule.base.outputs![0].path, undefined);
  assert.equal(rule.base.outputs![0].fields, undefined);
  assert.equal(rule.variants.get('always')!.outputs![0].path, '.synth/rules/{name}.md');
  assert.equal(rule.variants.get('always')!.when, ALWAYS);
  assert.equal(rule.variants.get('on-demand')!.outputs![0].path, '.synth/rule-capsules/{name}/RULE.md');
  assert.equal(rule.variants.get('on-demand')!.when, ON_DEMAND);
});

test('a mode outside supportedActivations fails with the path-scoped message; listed modes select their variant', async () => {
  const data = await oldProfileData();
  (transformsOf(data).rule as DataMap).supportedActivations = ['always'];
  const rule = (await load(data)).entries.get('rule')!;
  assert.deepEqual(supportedNames(rule), ['always']);
  assert.equal(rule.variants.get('paths')!.unsupported, 'Profile cannot preserve path-scoped rules');
  const selected = rule.select(viewOf([ALWAYS]));
  assert.equal(selected.variant, 'always');
  assert.equal(selected.fallback, undefined);
  assert.equal(selected.body.outputs![0].path, '.synth/rules/{name}.md');
  assert.throws(() => rule.select(viewOf([PATHS])), /Profile cannot preserve path-scoped rules/);
});

test('without supportedActivations an on-demand rule fails unless the profile has an on-demand path', async () => {
  const rule = (await load(await oldProfileData())).entries.get('rule')!;
  assert.throws(() => rule.select(viewOf([ON_DEMAND])), /synthetic: profile cannot represent on-demand rules/);
  const data = await oldProfileData();
  (transformsOf(data).rule as DataMap).onDemandPath = '.synth/rule-capsules/{name}/RULE.md';
  const withPath = (await load(data)).entries.get('rule')!;
  assert.equal(withPath.abstract, false);
  const selected = withPath.select(viewOf([ON_DEMAND]));
  assert.equal(selected.variant, 'on-demand');
  assert.equal(selected.body.outputs![0].path, '.synth/rule-capsules/{name}/RULE.md');
  // No coverage set is attached to an entry built directly, so nothing lies outside it and there is no fallback note.
  assert.equal(withPath.select(viewOf([])).fallback, undefined);
});

test('an mcp transport the profile lacks selects its unsupported variant and fails naming the transport in upper case', async () => {
  const mcp = (await load(await oldProfileData())).entries.get('mcp')!;
  assert.throws(() => mcp.select(viewOf(["$mcp.transport.type == 'sse'"])), /Profile cannot represent SSE transport/);
  assert.equal(mcp.select(viewOf(["$mcp.transport.type == 'stdio'"])).variant, 'stdio');
});

test('an agent whose fields read TOOLS gets the effectiveTools binding', async () => {
  const data = await oldProfileData();
  ((transformsOf(data).agent as DataMap).fields as DataMap).tools = '$agent.TOOLS';
  assert.deepEqual((await load(data)).entries.get('agent')!.base.bindings, { TOOLS: { provider: 'effectiveTools' } });
  assert.equal((await load(await oldProfileData())).entries.get('agent')!.base.bindings, undefined);
});

test('companions lower to extra outputs after the main output', async () => {
  const data = await oldProfileData();
  (transformsOf(data).skill as DataMap).companions = [{ path: '.synth/skills/{name}/extra.json', encoding: 'yaml', fields: { name: '$skill.name' } }];
  const outputs = (await load(data)).entries.get('skill')!.base.outputs!;
  assert.equal(outputs.length, 2);
  assert.equal(outputs[0].path, '.synth/skills/{name}/SKILL.md');
  assert.equal(outputs[1].path, '.synth/skills/{name}/extra.json');
  assert.equal(outputs[1].content, 'none');
  assert.equal(outputs[1].encoding, 'yaml');
});
