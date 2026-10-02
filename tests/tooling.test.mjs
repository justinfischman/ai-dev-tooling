import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, readdir, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { adapters, installMcp, convert } from '../scripts/mcp-install.mjs';
import { buildSkills, parsePrompt } from '../scripts/build-skills.mjs';

async function temporary(t) {
  const directory = await mkdtemp(join(tmpdir(), 'ai-tooling-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
}

test('authored capsules match the repository catalog', async () => {
  const count = (await readdir(new URL('../skills/', import.meta.url), { withFileTypes: true })).filter(entry => entry.isDirectory()).length;
  assert.equal(await buildSkills({ check: true }), count);
});

test('multiline descriptions retain trigger text', () => {
  assert.deepEqual(parsePrompt('---\nname: example\ndescription: |\n  First line\n  Second line\n---\nBody'),
    { description: 'First line Second line', body: 'Body' });
});

test('each adapter supports project and global add/remove without changing unrelated settings', async t => {
  for (const agent of Object.keys(adapters)) {
    for (const global of [false, true]) {
      const directory = await temporary(t);
      const options = { names: ['playwright'], agents: [agent], project: directory, home: directory, global };
      const [plan] = await installMcp(options);
      const initial = JSON.parse(await readFile(plan.path, 'utf8'));
      initial.preference = { keep: true };
      await writeFile(plan.path, JSON.stringify(initial));
      const [second] = await installMcp(options);
      assert.equal(second.changed, false);
      await installMcp({ ...options, remove: true });
      const updated = JSON.parse(await readFile(plan.path, 'utf8'));
      assert.deepEqual(updated.preference, { keep: true });
      assert.deepEqual(updated[adapters[agent].key], {});
      assert.ok((await readdir(join(plan.path, '..'))).some(name => name.includes('.backup-')));
    }
  }
});

test('dry run creates no directories or files', async t => {
  const directory = await temporary(t);
  await installMcp({ names: ['playwright'], agents: Object.keys(adapters), project: directory, dryRun: true });
  assert.deepEqual(await readdir(directory), []);
});

test('conflicts across targets fail before the first target is written', async t => {
  const directory = await temporary(t);
  const existing = JSON.stringify({ mcp: { playwright: { command: ['custom'] } }, keep: 1 });
  await writeFile(join(directory, 'opencode.json'), existing);
  await assert.rejects(installMcp({ names: ['playwright'], agents: ['claude-code', 'opencode'], project: directory }), /different settings/);
  assert.deepEqual(await readdir(directory), ['opencode.json']);
  assert.equal(await readFile(join(directory, 'opencode.json'), 'utf8'), existing);
  await installMcp({ names: ['playwright'], agents: ['opencode'], project: directory, force: true });
  assert.equal(JSON.parse(await readFile(join(directory, 'opencode.json'), 'utf8')).keep, 1);
});

test('malformed config and JSONC fail without overwriting', async t => {
  const directory = await temporary(t);
  await writeFile(join(directory, '.mcp.json'), '{invalid');
  await assert.rejects(installMcp({ names: ['playwright'], agents: ['claude-code'], project: directory }));
  assert.equal(await readFile(join(directory, '.mcp.json'), 'utf8'), '{invalid');
  await writeFile(join(directory, 'opencode.jsonc'), '{}');
  await assert.rejects(installMcp({ names: ['playwright'], agents: ['opencode'], project: directory }), /JSONC/);
});

test('unknown names, agents and symlink targets are refused', async t => {
  const directory = await temporary(t);
  await assert.rejects(installMcp({ names: ['../../bad'], agents: ['opencode'], project: directory }), /Unknown MCP/);
  await assert.rejects(installMcp({ names: ['playwright'], agents: ['../../bad'], project: directory }), /Unsupported/);
  const target = join(directory, 'target.json');
  await writeFile(target, '{}');
  await symlink(target, join(directory, '.mcp.json'));
  await assert.rejects(installMcp({ names: ['playwright'], agents: ['claude-code'], project: directory }), /symlink/);
  assert.equal(await readFile(target, 'utf8'), '{}');
});

test('environment references use client syntax and package roots become absolute', () => {
  const server = { command: 'node', args: ['{{packageRoot}}/server/index.js'], env: { TOKEN: '${GITHUB_TOKEN}' } };
  assert.equal(convert(server, 'opencode').environment.TOKEN, '{env:GITHUB_TOKEN}');
  assert.equal(convert(server, 'cursor').env.TOKEN, '${env:GITHUB_TOKEN}');
  assert.equal(convert(server, 'claude-code').env.TOKEN, '${GITHUB_TOKEN}');
  assert.ok(convert(server, 'opencode').command[1].startsWith('/'));
});

test('modified server removal requires force', async t => {
  const directory = await temporary(t);
  await writeFile(join(directory, '.mcp.json'), JSON.stringify({ mcpServers: { playwright: { command: 'custom' } } }));
  const options = { names: ['playwright'], agents: ['claude-code'], project: directory, remove: true };
  await assert.rejects(installMcp(options), /modified MCP/);
  await installMcp({ ...options, force: true });
  assert.deepEqual(JSON.parse(await readFile(join(directory, '.mcp.json'), 'utf8')).mcpServers, {});
});


test('portable validation rejects missing resources and folder name mismatches', async t => {
  const directory = await temporary(t);
  const { mkdir } = await import('node:fs/promises');
  const skill = join(directory, 'skills', 'example');
  await mkdir(skill, { recursive: true });
  await writeFile(join(skill, 'SKILL.md'), '---\nname: example\ndescription: "Example trigger"\n---\nRead [resource](references/missing.md).');
  await assert.rejects(buildSkills({ repository: directory }), /Missing skill resource/);
  await writeFile(join(skill, 'SKILL.md'), '---\nname: wrong\ndescription: "Example trigger"\n---\nBody');
  await assert.rejects(buildSkills({ repository: directory }), /match folder/);
});

test('MCP capsules install from an isolated copy without repository dependencies', async t => {
  const { cp } = await import('node:fs/promises');
  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const execute = promisify(execFile);
  for (const name of ['browser-automation', 'github-operations', 'linear-issue-tracking', 'library-documentation', 'codebase-knowledge-graph']) {
    const directory = await temporary(t);
    const capsule = join(directory, 'capsule');
    await cp(new URL(`../skills/${name}/`, import.meta.url), capsule, { recursive: true });
    const declaration = JSON.parse(await readFile(join(capsule, 'mcp.json'), 'utf8'));
    const server = Object.keys(declaration.mcpServers)[0];
    await execute(process.execPath, [join(capsule, 'bin/ai-dev-tooling.mjs'), 'mcp', 'add', server, '--agent', 'claude-code', '--project', directory]);
    const installed = JSON.parse(await readFile(join(directory, '.mcp.json'), 'utf8'));
    assert.equal(installed.mcpServers[server].command, declaration.mcpServers[server].command);
  }
});

test('canonical skill dependencies are explicit and no workflow capsules retain duplicated role trees', async () => {
  const manifest = JSON.parse(await readFile(new URL('../.skills/manifest.json', import.meta.url), 'utf8'));
  const names = new Set(manifest.skills.map((skill) => skill.name));
  assert.equal(names.size, 106);
  for (const skill of manifest.skills) {
    assert.ok(!skill.name.startsWith('command-'), skill.name);
    assert.ok(Array.isArray(skill.dependencies), skill.name);
    for (const dependency of skill.dependencies) assert.ok(names.has(dependency), `${skill.name}: ${dependency}`);
    const resources = await readdir(new URL(`../${skill.path}/references/`, import.meta.url)).catch((error) => { if (error.code === 'ENOENT') return []; throw error; });
    assert.ok(!resources.includes('agents'), skill.name);
    assert.ok(!resources.includes('commands'), skill.name);
  }
});

test('missing, cyclic and duplicate bundled dependencies fail validation', async t => {
  const { mkdir } = await import('node:fs/promises');
  const directory = await temporary(t);
  const first = join(directory, 'skills', 'first');
  const second = join(directory, 'skills', 'second');
  await mkdir(first, { recursive: true });
  await mkdir(second, { recursive: true });
  const prompt = (name, dependencies) => `---\nname: ${name}\ndescription: "Example workflow"\ndependencies: ${JSON.stringify(dependencies)}\n---\nBody`;
  await writeFile(join(first, 'SKILL.md'), prompt('first', ['missing']));
  await writeFile(join(second, 'SKILL.md'), prompt('second', []));
  await assert.rejects(buildSkills({ repository: directory }), /Unknown dependency/);
  await writeFile(join(first, 'SKILL.md'), prompt('first', ['second']));
  await writeFile(join(second, 'SKILL.md'), prompt('second', ['first']));
  await assert.rejects(buildSkills({ repository: directory }), /Circular skill dependency/);
  await writeFile(join(second, 'SKILL.md'), prompt('second', []));
  await mkdir(join(first, 'references', 'agents'), { recursive: true });
  await assert.rejects(buildSkills({ repository: directory }), /Duplicate bundled role definitions/);
});

test('graph consumer declarations match the canonical server executable and arguments', async () => {
  const catalog = JSON.parse(await readFile(new URL('../mcp-servers/mcp-catalog.json', import.meta.url), 'utf8'));
  for (const name of ['codebase-memory-codebase-memory', 'codebase-memory-codebase-memory-auditor', 'codebase-memory-codebase-memory-scout']) {
    const declaration = JSON.parse(await readFile(new URL(`../skills/${name}/mcp.json`, import.meta.url), 'utf8'));
    assert.deepEqual(Object.keys(declaration.mcpServers), ['codebase-memory-mcp']);
    assert.equal(declaration.mcpServers['codebase-memory-mcp'].command, catalog.mcpServers['codebase-memory-mcp'].command);
    assert.deepEqual(declaration.mcpServers['codebase-memory-mcp'].args, catalog.mcpServers['codebase-memory-mcp'].args);
  }
});

test('shell, filesystem and Obsidian declarations match catalog with explicit scope and secret references', async () => {
  const root = new URL('../', import.meta.url).pathname;
  const catalog = JSON.parse(await readFile(join(root, 'mcp-servers/mcp-catalog.json'), 'utf8'));
  for (const [skill, server] of [['shell-execution', 'bash'], ['filesystem-access', 'filesystem'], ['obsidian-notes', 'obsidian']]) {
    const declaration = JSON.parse(await readFile(join(root, 'skills', skill, 'mcp.json'), 'utf8')).mcpServers[server];
    const { description, scope, ...runtime } = catalog.mcpServers[server];
    assert.deepEqual(declaration, runtime);
  }
  assert.deepEqual(catalog.mcpServers.filesystem.args.slice(2), ['${FILESYSTEM_ROOT}']);
  assert.equal(catalog.mcpServers.obsidian.env.OBSIDIAN_AUTH_HEADER, '${OBSIDIAN_AUTH_HEADER}');
  assert.equal(catalog.mcpServers.obsidian.env.NODE_EXTRA_CA_CERTS, '${OBSIDIAN_CA_CERT}');
  assert.ok(!catalog.mcpServers.obsidian.args.includes('--allow-http'));
});
