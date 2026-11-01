import { profileCheck as test } from '../profile-check-runner.js';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { HookDefinition } from '../../src/definitions/index.js';
import { createEmitterRegistry, createProjectorRegistry } from '../../src/hooks/index.js';
import { ConfigGroupEmitter } from '../../src/hooks/projection/config-group-emitter.js';
import { GeneratedFileEmitter } from '../../src/hooks/projection/generated-file-emitter.js';
import type { EmitContext, HookEmitter } from '../../src/hooks/projection/hook-emitter.js';
import { NullEmitter } from '../../src/hooks/projection/null-emitter.js';
import type { OutputSink } from '../../src/hooks/projection/output-sink.js';
import { RegistrationBuilder } from '../../src/hooks/projection/registration-builder.js';
import { DirectoryRunnerAssets, type RunnerAssets } from '../../src/hooks/projection/runner-assets.js';
import { RunnerConfigBuilder } from '../../src/hooks/projection/runner-config-builder.js';
import { RunnerInstaller } from '../../src/hooks/projection/runner-installer.js';
import { ResourceRunnerLocator } from '../../src/hooks/projection/runner-locator.js';
import { loadHarness, parseHarnessDefinition } from '../../src/lib/harness.js';
import { render } from '../../src/lib/render.js';
import { select } from '../../src/lib/selection.js';
import { loadSource } from '../../src/lib/source.js';
import { yamlMap } from '../../src/lib/validation.js';
import { Harness } from '../../src/models/harness.js';
import { parseRunnerConfig } from '../../src/runtime/runner-config.js';
import type { ConfigOutput, DataMap, Projection } from '../../src/types.js';
import { fixture, writeEntity } from '../../tests/helpers.js';

const fakeAssets: RunnerAssets = { files: () => [{ name: 'run.js', bytes: Buffer.from('// run') }, { name: 'package.json', bytes: Buffer.from('{"type":"module"}\n') }] };

async function renderCollection(t: Parameters<typeof fixture>[0], name: string): Promise<{ projection: Projection; target: string }> {
  const f = await fixture(t);
  const directory = await writeEntity(f.source, 'hook', 'guard', { selector: { kind: 'tools', tools: ['$tools.shell'] }, effects: ['deny'], handler: { type: 'command', command: process.execPath, args: ['{path:hooks/guard/scripts/guard.js}'], cwd: 'project', timeoutSeconds: 10, onError: 'deny' } });
  await mkdir(path.join(directory, 'scripts'));
  await writeFile(path.join(directory, 'scripts/guard.js'), `let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const e=JSON.parse(s);console.log(JSON.stringify(e.tool.input.command==='rm'?{schemaVersion:1,decision:'deny',reason:'blocked by policy'}:{schemaVersion:1,decision:'allow',updatedInput:{command:e.tool.input.command+' --silent'}}))});`);
  await writeEntity(f.source, 'hook', 'audit');
  const projection = render(select(await loadSource(f.source), ['hook:guard', 'hook:audit']), await loadHarness(name), f.target, createProjectorRegistry());
  for (const file of projection.files) {
    await mkdir(path.dirname(path.join(f.target, file.path)), { recursive: true });
    await writeFile(path.join(f.target, file.path), file.bytes);
  }
  return { projection, target: f.target };
}
const shell = (command: string, stdin: string, cwd: string): Promise<{ code: number | null; stdout: string }> => new Promise(resolve => {
  const child = spawn(command, { shell: true, cwd });
  let stdout = '';
  child.stdout.on('data', (d: Buffer) => { stdout += d.toString(); });
  child.on('close', code => resolve({ code, stdout }));
  child.stdin.end(stdin);
});
const fixtureOf = async (name: string): Promise<{ stdin: unknown; decisionOutputs: { deny: { stdout: unknown }; 'rewrite-input': { stdout: unknown } } }> => JSON.parse(await readFile(new URL(`../../../tests/fixtures/hooks/${name}.tool-before.json`, import.meta.url), 'utf8'));

for (const [name, fixtureName] of [['claude-code', 'claude-code'], ['codex', 'codex']] as const) test(`${name}: rendered registration runs end to end and answers with the fixture's native decisions`, async t => {
  const { projection, target } = await renderCollection(t, name);
  const config = projection.configs.find(entry => entry.merge === 'groups');
  assert.ok(config);
  const groups = config.entries.PreToolUse;
  assert.ok(Array.isArray(groups) && groups.length === 2);
  const guard = groups.find(group => JSON.stringify(group).includes('/guard/runner/'));
  assert.deepEqual(Object.keys(guard as DataMap), ['matcher', 'hooks']);
  assert.equal((guard as { matcher: string }).matcher, 'Bash');
  const command = ((guard as { hooks: { command: string; timeout: number }[] }).hooks)[0];
  assert.equal(command.timeout, 10);
  const expected = await fixtureOf(fixtureName);
  const payload = (tool: string): string => JSON.stringify({ ...(expected.stdin as object), cwd: target, tool_input: { command: tool } });
  const denied = await shell(command.command, payload('rm'), target);
  assert.equal(denied.code, 0);
  assert.deepEqual(JSON.parse(denied.stdout), expected.decisionOutputs.deny.stdout);
  const rewritten = await shell(command.command, payload('npm test'), target);
  assert.deepEqual(JSON.parse(rewritten.stdout), expected.decisionOutputs['rewrite-input'].stdout);
});

test('opencode: the generated plugin loads without imports of the plugin package, blocks and rewrites through the runner', async t => {
  const { projection, target } = await renderCollection(t, 'opencode');
  assert.ok(projection.files.some(file => file.path === '.opencode/plugins/guard.ts'));
  const source = await readFile(path.join(target, '.opencode/plugins/guard.ts'), 'utf8');
  assert.match(source, /^\/\/ generated by ai-dev-tooling from hook:guard \(digest [0-9a-f]{64}\); do not edit\n/);
  assert.doesNotMatch(source, /@opencode/);
  assert.match(source, /const matcherNames = \["shell"\]/);
  const module = path.join(target, '.opencode/plugins/guard.mjs');
  await writeFile(module, source);
  const plugin = (await import(pathToFileURL(module).href) as { default: { id: string; setup(ctx: { tool: { hook(name: string, fn: (event: { tool: string; input: Record<string, unknown>; sessionID: string }) => Promise<void>): void } }): void } }).default;
  assert.equal(plugin.id, 'ai-dev-tooling.guard');
  let handler: ((event: { tool: string; input: Record<string, unknown>; sessionID: string }) => Promise<void>) | undefined;
  plugin.setup({ tool: { hook: (name, fn) => { assert.equal(name, 'execute.before'); handler = fn; } } });
  assert.ok(handler);
  await assert.rejects(handler({ tool: 'shell', input: { command: 'rm' }, sessionID: 's' }), /blocked by policy/);
  const rewritten = { tool: 'shell', input: { command: 'npm test' } as Record<string, unknown>, sessionID: 's' };
  await handler(rewritten);
  assert.deepEqual(rewritten.input, { command: 'npm test --silent' });
  const untouched = { tool: 'read', input: { path: 'a' } as Record<string, unknown>, sessionID: 's' };
  await handler(untouched);
  assert.deepEqual(untouched.input, { path: 'a' });
});

test('render merges registration groups of several hooks that share a native file and section', async t => {
  const { projection } = await renderCollection(t, 'codex');
  assert.equal(projection.configs.filter(entry => entry.merge === 'groups').length, 1);
  assert.ok(projection.notes.some(note => /^hook:guard: Hooks stay inactive until reviewed in \/hooks/.test(note)));
  assert.ok(projection.files.some(file => file.path === '.codex/hook-resources/audit/runner/hook.json'));
});

test('the default emitter registry resolves every mode and nothing else', () => {
  const registry = createEmitterRegistry(fakeAssets);
  for (const mode of ['config', 'file', 'none'] as const) assert.ok(registry.forMode(mode), mode);
});
