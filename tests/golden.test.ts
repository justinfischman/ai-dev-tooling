import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { fakeHarness, fixture, writeEntity } from './helpers.js';
import { loadSource } from '../src/lib/source.js';
import { select } from '../src/lib/selection.js';
import { render } from '../src/lib/render.js';

/**
 * Rendered output of one invented profile for a collection that exercises canonical fields and all definition kinds.
 * A profile or engine change that alters any byte shows up here as a diff; accept an intended change
 * with `UPDATE_GOLDEN=1 npm test` and review the golden files in version control.
 */
async function collection(source: string, sse: boolean, scoped: boolean): Promise<void> {
  const plain = await writeEntity(source, 'skill', 'plain');
  await mkdir(path.join(plain, 'scripts'));
  await writeFile(path.join(plain, 'scripts/run.sh'), '#!/bin/sh\necho ok\n', { mode: 0o755 });
  await writeEntity(source, 'skill', 'listed', { invocation: { automatic: true, alwaysInPrompt: true }, keywords: ['list'] });
  await writeEntity(source, 'skill', 'manual', { invocation: { automatic: false, userInvocable: true }, argumentHint: '<target>' });
  await writeEntity(source, 'rule', 'always');
  await writeEntity(source, 'rule', 'ondemand', { activation: { mode: 'on-demand' } });
  if (scoped) await writeEntity(source, 'rule', 'scoped', { activation: { mode: 'paths', paths: ['src/**', 'tests/**'] } });
  await writeEntity(source, 'agent', 'full', {
    dependencies: ['skill:plain', 'skill:listed', 'rule:always', 'mcp:search'], preloadSkills: ['plain'], model: 'fast-model',
    capabilities: [
      { tools: ['$tools.skill', '$tools.read_resource', '$tools.discover_tools'] },
      { when: 'Searching.', limits: 'Read only.', tools: ['$tools.mcp.search.query', '$tools.glob', '$tools.mcp.filesystem.read_text_file', '$tools.wait_agent_result'] },
      { when: 'Editing.', limits: 'Assigned files only.', tools: ['$tools.mcp.filesystem.edit_file', '$tools.mcp.bash.run'] },
    ],
    inputs: ['a request'], outputs: ['a report'], permissions: { read: 'src', write: 'none' },
  });
  await writeEntity(source, 'agent', 'bare');
  await writeEntity(source, 'command', 'run', { prompt: 'Run $ARGUMENTS.', argumentHint: '<what>', agent: 'full', model: 'fast-model', dependencies: ['agent:full'] });
  await writeEntity(source, 'mcp', 'search', { transport: { type: 'stdio', command: 'search-mcp', args: ['--flag', '${AI_DEV_TOOLING_HOME}/skills/plain/scripts/run.sh'], env: { TOKEN: '${TOKEN}', MODE: 'fast' } }, disabledByDefault: true });
  await writeEntity(source, 'mcp', 'filesystem', { transport: { type: 'stdio', command: 'fs-mcp' } });
  await writeEntity(source, 'mcp', 'bash', { transport: { type: 'stdio', command: 'bash-mcp' } });
  await writeEntity(source, 'mcp', 'remote', { transport: { type: 'http', url: 'https://example.test/mcp', headers: { Authorization: '${API_TOKEN}', 'X-Static': 'one', 'X-Key': '${KEY}' } } });
  if (sse) await writeEntity(source, 'mcp', 'stream', { transport: { type: 'sse', url: 'https://example.test/sse', headers: { 'X-Key': '${KEY}' } } });
  await writeEntity(source, 'hook', 'guard', { selector: { kind: 'tools', tools: ['$tools.shell'] }, effects: ['observe', 'deny'], handler: { type: 'command', command: 'node', args: ['{path:skills/plain/scripts/run.sh}'], cwd: 'project', timeoutSeconds: 20, onError: 'deny' }, dependencies: ['skill:plain'] });
  await writeEntity(source, 'hook', 'audit');
  await writeEntity(source, 'plugin', 'kit', { components: ['command:run', 'skill:manual', ...scoped ? ['rule:scoped'] : [], 'rule:ondemand', 'mcp:remote', ...sse ? ['mcp:stream'] : []] });
}

test('synthetic profile renders the golden collection byte for byte', async t => {
  const f = await fixture(t);
  const name = 'synthetic';
  const profile = await fakeHarness({ transforms: {
    skill: { fields: { argumentHint: '$skill.argumentHint', automatic: '$skill.invocation.automatic', userInvocable: '$skill.invocation.userInvocable' } },
    agent: { fields: { model: '$agent.model', preloadSkills: '$agent.preloadSkills' } },
    command: { fields: { argumentHint: '$command.argumentHint', model: '$command.model' } },
    rule: { onDemandPath: '.synth/rule-capsules/{name}/RULE.md', fields: { paths: '$rule.activation.paths' } },
  }, mcp: { actions: { env: '${<arg>}' }, transports: {
    stdio: { fields: { command: '$mcp.transport.command', args: '$mcp.transport.args', env: '$mcp.transport.env' } },
    http: { fields: { type: '$mcp.transport.type', url: '$mcp.transport.url', headers: '$mcp.transport.headers' } },
    sse: { fields: { type: '$mcp.transport.type', url: '$mcp.transport.url', headers: '$mcp.transport.headers' } },
  } } });
  await collection(f.source, Boolean(profile.mcp.transports.sse), profile.transforms.rule.supportedActivations?.includes('paths') ?? true);
  const projection = render(select(await loadSource(f.source), [], true), profile, f.target);
  const raw = {
    directories: projection.directories,
    files: projection.files.map(file => ({ path: file.path, executable: file.executable, managedBlock: file.managedBlock ?? false, content: /\/runner\/[^/]+\.js$/.test(file.path) ? '<compiled runner file>' : file.bytes.toString('utf8') })),
    configs: projection.configs, notes: projection.notes,
  };
  // Absolute destinations and `undefined` members are not part of the contract; normalize them.
  const actual = JSON.parse(JSON.stringify(raw).replaceAll(JSON.stringify(f.target).slice(1, -1), '<target>')) as unknown;
  const golden = fileURLToPath(new URL(`../../tests/golden/${name}.json`, import.meta.url));
  if (process.env.UPDATE_GOLDEN) {
    await mkdir(path.dirname(golden), { recursive: true });
    await writeFile(golden, `${JSON.stringify(actual, null, 2)}\n`);
    return;
  }
  assert.deepEqual(actual, JSON.parse(await readFile(golden, 'utf8')) as unknown);
});
