import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { KINDS, type DataMap, type Kind } from '../src/types.js';
import { loadContract, parseDefinition } from '../src/lib/contracts.js';
import { createEntity } from '../src/lib/authoring.js';
import { loadSource } from '../src/lib/source.js';
import { render } from '../src/lib/render.js';
import { loadHarness } from '../src/lib/harness.js';
import { select } from '../src/lib/selection.js';
import { yamlMap } from '../src/lib/validation.js';
import { fixture, writeEntity } from './helpers.js';

const requiredField: Record<Kind, string> = { skill: 'inputSchema', rule: 'activation', mcp: 'transport', plugin: 'components', command: 'prompt', agent: 'instructions' };
const wrongField: Record<Kind, string> = { skill: 'transport', rule: 'inputSchema', mcp: 'instructions', plugin: 'prompt', command: 'capabilities', agent: 'activation' };

for (const kind of KINDS) {
  test(`${kind} contract drives its named entrypoint and validates kind-specific fields`, async t => {
    const f = await fixture(t);
    const contract = await loadContract(kind);
    assert.equal(contract.layout.entrypoint, `${kind.toUpperCase()}.yaml`);
    assert.equal(contract.layout.type, 'directory');
    assert.equal(contract.layout.additionalEntries, kind === 'skill');
    assert.ok(contract.layout.entries.some(entry => entry.path === contract.layout.entrypoint && entry.required));
    const main = await createEntity(f.source, `${kind}:example`, { description: 'Example', ...(kind === 'plugin' ? { dependencies: ['skill:component'] } : {}) });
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
    if (kind === 'plugin') await writeEntity(f.source, 'skill', 'inspect');
    const directory = await writeEntity(f.source, kind, 'example');
    const contract = await loadContract(kind);
    const optional = contract.layout.entries.find(entry => entry.type === 'directory' && !entry.required) ?? { path: 'any-folder' };
    await mkdir(path.join(directory, optional.path, 'nested'), { recursive: true });
    await writeFile(path.join(directory, optional.path, 'nested/example.txt'), 'Owned resource');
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

test('on-demand rules remain capsules and profiles choose path rule handling', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'rule', 'optional', { activation: { mode: 'on-demand' } });
  for (const name of ['codex', 'claude-code', 'opencode']) {
    const projection = render(select(await loadSource(f.source), ['rule:optional']), await loadHarness(name), f.target);
    assert.ok(projection.files.some(file => file.path.endsWith('rule-capsules/optional/RULE.md')));
    assert.ok(!projection.files.some(file => file.path === 'AGENTS.md'));
    assert.ok(!projection.files.some(file => file.path === '.claude/rules/optional.md'));
  }
  await writeEntity(f.source, 'rule', 'scoped', { activation: { mode: 'paths', paths: ['src/**'] } });
  const selected = select(await loadSource(f.source), ['rule:scoped']);
  const codex = await loadHarness('codex');
  assert.throws(() => render(selected, codex, f.target), /cannot preserve path-scoped/);
  assert.match(render(selected, await loadHarness('claude-code'), f.target).files[0].bytes.toString(), /paths:/);
  const opencode = render(selected, await loadHarness('opencode'), f.target);
  const instructions = opencode.files.find(file => file.path === 'AGENTS.md')!;
  assert.ok(instructions.managedBlock);
  assert.match(instructions.bytes.toString(), /Follow scoped instructions/);
  assert.match(instructions.bytes.toString(), /src\/\*\*/);
  assert.ok(opencode.notes.some(note => note.includes('activation.paths') && note.includes('does not enforce it natively')));
  assert.deepEqual(selected.items[0].definition, (await loadSource(f.source)).items.get('rule:scoped')!.definition);

});

test('MCP-owned executable resources translate and plugin-owned assets are retained', async t => {
  const f = await fixture(t);
  const mcp = await writeEntity(f.source, 'mcp', 'local', { transport: { type: 'stdio', command: 'python', args: ['${AI_DEV_TOOLING_HOME}/mcp/local/scripts/server.py'] } });
  await mkdir(path.join(mcp, 'scripts'));
  await writeFile(path.join(mcp, 'scripts/server.py'), 'print("fixture")');
  const plugin = await writeEntity(f.source, 'plugin', 'kit', { components: ['mcp:local'] });
  await mkdir(path.join(plugin, 'assets'));
  await writeFile(path.join(plugin, 'assets/icon.svg'), '<svg/>');
  const projection = render(select(await loadSource(f.source), ['plugin:kit']), await loadHarness('codex'), f.target);
  assert.ok(projection.files.some(file => file.path === '.codex/mcp-resources/local/scripts/server.py'));
  assert.ok(projection.files.some(file => file.path === '.codex/bundles/kit/assets/icon.svg'));
  assert.ok(projection.files.some(file => file.path === '.codex/bundles/kit/PLUGIN.yaml'));
  assert.deepEqual((projection.configs[0].entries.local as DataMap).args, [path.join(f.target, '.codex/mcp-resources/local/scripts/server.py')]);
});

test('bundled collection contains actual packages for all six definitions', async () => {
  const collection = await loadSource(fileURLToPath(new URL('../../bundled/', import.meta.url)));
  for (const kind of KINDS) {
    const packages = [...collection.items.values()].filter(entity => entity.definition.kind === kind);
    assert.ok(packages.length > 0, `${kind} needs a bundled example`);
    const contract = await loadContract(kind);
    for (const entity of packages) assert.equal(path.posix.basename(entity.entryPath), contract.layout.entrypoint);
  }
  assert.ok(select(collection, ['plugin:evidence-kit']).items.some(entity => entity.id === 'command:record-evidence'));
});

test('agent capabilities are optional in authoring, validation and every harness', async t => {
  const f = await fixture(t);
  const filename = await createEntity(f.source, 'agent:minimal', { description: 'An agent without capability declarations' });
  const definition = yamlMap(await readFile(filename, 'utf8'), 'agent');
  assert.equal(Object.hasOwn(definition, 'capabilities'), false);
  assert.equal(Object.hasOwn(definition, 'capabilityRequirements'), false);
  const selected = select(await loadSource(f.source), ['agent:minimal']);
  assert.deepEqual(selected.items[0].dependencies, []);
  for (const name of ['codex', 'claude-code', 'opencode']) {
    const profile = await loadHarness(name);
    const projection = render(selected, profile, f.target);
    const canonical = projection.files.find(file => file.path === profile.canonicalPath.replace('{kind}', 'agent').replace('{name}', 'minimal'))!;
    assert.deepEqual(yamlMap(canonical.bytes.toString(), 'canonical'), definition);
    if (name === 'opencode') {
      const native = projection.files.find(file => file.path === '.opencode/agents/minimal.md')!.bytes.toString();
      const frontmatter = yamlMap(/^---\n([\s\S]*?)\n---/.exec(native)![1], 'frontmatter');
      assert.equal(Object.hasOwn(frontmatter, 'permissions'), false);
    }
  }
  for (const invalid of [null, 'read', [true], {}]) {
    await assert.rejects(parseDefinition({ ...definition, capabilities: invalid }, 'agent'), /expected/);
  }
  await assert.rejects(parseDefinition({ ...definition, capabilityRequirements: { required: ['read'], conditional: [] } }, 'agent'), /undeclared capability read/);
  await parseDefinition({ ...definition, capabilityRequirements: { required: [], conditional: [] } }, 'agent');
});
