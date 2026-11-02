import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { KINDS, type DataMap, type Kind } from '../src/types.js';
import { loadContract, parseDefinition } from '../src/lib/contracts.js';
import { createEntity } from '../src/lib/authoring.js';
import { loadSource } from '../src/lib/source.js';
import { render } from '../src/lib/render.js';
import { select } from '../src/lib/selection.js';
import { yamlMap } from '../src/lib/validation.js';
import { fakeHarness, fixture, writeEntity } from './helpers.js';

const requiredField: Record<Kind, string> = { skill: 'inputSchema', rule: 'activation', mcp: 'transport', bundle: 'components', command: 'prompt', agent: 'instructions' };
const wrongField: Record<Kind, string> = { skill: 'transport', rule: 'inputSchema', mcp: 'instructions', bundle: 'prompt', command: 'capabilities', agent: 'activation' };

for (const kind of KINDS) {
  test(`${kind} contract drives its named entrypoint and validates kind-specific fields`, async t => {
    const f = await fixture(t);
    const contract = await loadContract(kind);
    assert.equal(contract.layout.entrypoint, `${kind.toUpperCase()}.yaml`);
    assert.equal(contract.layout.type, 'directory');
    assert.equal(contract.layout.additionalEntries, kind === 'skill');
    assert.ok(contract.layout.entries.some(entry => entry.path === contract.layout.entrypoint && entry.required));
    const main = await createEntity(f.source, `${kind}:example`, { description: 'Example', ...(kind === 'bundle' ? { dependencies: ['skill:component'] } : {}) });
    const data = yamlMap(await readFile(main, 'utf8'), kind);
    assert.equal((await parseDefinition(data, kind, 'example')).kind, kind);
    const missing = { ...data }; delete missing[requiredField[kind]];
    await assert.rejects(parseDefinition(missing, kind), /required/);
    await assert.rejects(parseDefinition({ ...data, [wrongField[kind]]: {} }, kind), /unknown field/);
    await assert.rejects(parseDefinition({ ...data, name: 'mismatch' }, kind, 'example'), /name must match/);
    await rm(main);
    await assert.rejects(loadSource(f.source), new RegExp(`required file ${kind.toUpperCase()}.yaml`));
  });

  test(`${kind} follows its resource layout policy`, async t => {
    const f = await fixture(t);
    if (kind === 'bundle') await writeEntity(f.source, 'skill', 'inspect');
    const directory = await writeEntity(f.source, kind, 'example');
    const contract = await loadContract(kind);
    const optional = contract.layout.entries.find(entry => entry.type === 'directory' && !entry.required) ?? (kind === 'bundle' ? undefined : { path: 'any-folder' });
    if (optional) {
      await mkdir(path.join(directory, optional.path, 'nested'), { recursive: true });
      await writeFile(path.join(directory, optional.path, 'nested/example.txt'), 'Owned resource');
    }
    assert.ok((await loadSource(f.source)).items.has(`${kind}:example`));
    await mkdir(path.join(directory, 'unrecognized'));
    if (kind === 'skill') assert.ok((await loadSource(f.source)).items.has('skill:example'));
    else await assert.rejects(loadSource(f.source), /unexpected package entry unrecognized/);
  });
}

test('rule activation and MCP transport are exclusive typed shapes', async t => {
  const f = await fixture(t);
  const directory = await writeEntity(f.source, 'rule', 'scoped', { activation: { mode: 'paths', paths: ['src/**'] } });
  const value = yamlMap(await readFile(path.join(directory, 'RULE.yaml'), 'utf8'), 'rule');
  await assert.rejects(parseDefinition({ ...value, activation: { mode: 'always', paths: ['src/**'] } }, 'rule'), /permitted shape/);
  await assert.rejects(parseDefinition({ ...value, activation: { mode: 'paths', paths: [] } }, 'rule'), /permitted shape/);
  const mcp = await writeEntity(f.source, 'mcp', 'server');
  const definition = yamlMap(await readFile(path.join(mcp, 'MCP.yaml'), 'utf8'), 'mcp');
  for (const transport of [
    { type: 'stdio', command: 'server', url: 'https://example.com' },
    { type: 'http', url: 'file:///tmp/server' },
    { type: 'stdio', command: 'server', env: { TOKEN: 123 } },
  ]) await assert.rejects(parseDefinition({ ...definition, transport }, 'mcp'), /permitted shape/);
});

test('on-demand rules remain capsules and profiles choose native, rejected or advisory path activation', async t => {
  const f = await fixture(t);
  const base = { transforms: { rule: { onDemandPath: '.synth/rule-capsules/{name}/RULE.md' } } };
  await writeEntity(f.source, 'rule', 'optional', { activation: { mode: 'on-demand' } });
  const capsule = render(select(await loadSource(f.source), ['rule:optional']), await fakeHarness(base), f.target);
  assert.ok(capsule.files.some(file => file.path.endsWith('rule-capsules/optional/RULE.md')));
  assert.ok(!capsule.files.some(file => file.path === 'AGENTS.md'));
  await writeEntity(f.source, 'rule', 'scoped', { activation: { mode: 'paths', paths: ['src/**'] } });
  const selected = select(await loadSource(f.source), ['rule:scoped']);
  const rejected = await fakeHarness({ transforms: { rule: { supportedActivations: ['always'] } } });
  assert.throws(() => render(selected, rejected, f.target), /cannot preserve path-scoped/);
  const native = await fakeHarness({ transforms: { rule: { fields: { paths: '$rule.activation.paths' } } } });
  assert.match(render(selected, native, f.target).files.find(file => file.path === '.synth/rules/scoped.md')!.bytes.toString(), /paths:/);
  const advisory = await fakeHarness({ transforms: { rule: { path: 'AGENTS.md', aggregate: true, fields: {} } } });
  const projection = render(selected, advisory, f.target);
  const instructions = projection.files.find(file => file.path === 'AGENTS.md')!;
  assert.ok(instructions.managedBlock);
  assert.match(instructions.bytes.toString(), /Follow scoped instructions/);
  assert.match(instructions.bytes.toString(), /src\/\*\*/);
  assert.ok(projection.notes.some(note => note.includes('activation.paths') && note.includes('does not enforce it natively')));
  assert.deepEqual(selected.items[0].definition, (await loadSource(f.source)).items.get('rule:scoped')!.definition);
});

test('MCP-owned executable resources translate and a bundle assets folder is rejected', async t => {
  const f = await fixture(t);
  const mcp = await writeEntity(f.source, 'mcp', 'local', { transport: { type: 'stdio', command: 'python', args: ['${AI_DEV_TOOLING_HOME}/mcp/local/scripts/server.py'] } });
  await mkdir(path.join(mcp, 'scripts'));
  await writeFile(path.join(mcp, 'scripts/server.py'), 'print("fixture")');
  const bundle = await writeEntity(f.source, 'bundle', 'kit', { components: ['mcp:local'] });
  const projection = render(select(await loadSource(f.source), ['bundle:kit']), await fakeHarness({ mcp: { transports: { stdio: { fields: { args: '$mcp.transport.args' } } } } }), f.target);
  assert.ok(projection.files.some(file => file.path === '.synth/mcp-resources/local/scripts/server.py'));
  assert.ok(projection.files.some(file => file.path === '.synth/bundles/kit/BUNDLE.yaml'));
  assert.deepEqual((projection.configs[0].entries.local as DataMap).args, [path.join(f.target, '.synth/mcp-resources/local/scripts/server.py')]);
  await mkdir(path.join(bundle, 'assets'));
  await writeFile(path.join(bundle, 'assets/icon.svg'), '<svg/>');
  await assert.rejects(loadSource(f.source), /bundles no longer carry assets.*migration-hooks-removal\.md/);
});

test('agent capabilities are optional in authoring, validation and every harness', async t => {
  const f = await fixture(t);
  const filename = await createEntity(f.source, 'agent:minimal', { description: 'An agent without capability declarations' });
  const definition = yamlMap(await readFile(filename, 'utf8'), 'agent');
  assert.equal(Object.hasOwn(definition, 'capabilities'), false);
  const selected = select(await loadSource(f.source), ['agent:minimal']);
  assert.deepEqual(selected.items[0].dependencies, []);
  for (const name of ['alpha', 'beta']) {
    const profile = await fakeHarness({ name });
    const projection = render(selected, profile, f.target);
    const canonical = projection.files.find(file => file.path === profile.canonicalPath.replace('{kind}', 'agent').replace('{name}', 'minimal'))!;
    assert.deepEqual(yamlMap(canonical.bytes.toString(), 'canonical'), definition);
    const native = projection.files.find(file => file.path === '.synth/agents/minimal.md')!.bytes.toString();
    const frontmatter = yamlMap(/^---\n([\s\S]*?)\n---/.exec(native)![1], 'frontmatter');
    assert.equal(Object.hasOwn(frontmatter, 'permissions'), false);
  }
  for (const invalid of [null, 'read', [true], {}]) {
    await assert.rejects(parseDefinition({ ...definition, capabilities: invalid }, 'agent'), /expected/);
  }
  await parseDefinition({ ...definition, capabilities: [] }, 'agent');
  await parseDefinition({ ...definition, capabilities: [{ tools: ['$tools.read'] }, { when: 'Searching', tools: ['$tools.mcp.search.query'] }] }, 'agent');
});
