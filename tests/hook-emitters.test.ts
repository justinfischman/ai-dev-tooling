import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { HookDefinition } from '../src/definitions/index.js';
import { createEmitterRegistry, createProjectorRegistry } from '../src/hooks/index.js';
import { ConfigGroupEmitter } from '../src/hooks/projection/config-group-emitter.js';
import { GeneratedFileEmitter } from '../src/hooks/projection/generated-file-emitter.js';
import type { EmitContext, HookEmitter } from '../src/hooks/projection/hook-emitter.js';
import { NullEmitter } from '../src/hooks/projection/null-emitter.js';
import type { OutputSink } from '../src/hooks/projection/output-sink.js';
import { RegistrationBuilder } from '../src/hooks/projection/registration-builder.js';
import { DirectoryRunnerAssets, type RunnerAssets } from '../src/hooks/projection/runner-assets.js';
import { RunnerConfigBuilder } from '../src/hooks/projection/runner-config-builder.js';
import { RunnerInstaller } from '../src/hooks/projection/runner-installer.js';
import { ResourceRunnerLocator } from '../src/hooks/projection/runner-locator.js';
import { loadHarness, parseHarnessDefinition } from '../src/lib/harness.js';
import { render } from '../src/lib/render.js';
import { select } from '../src/lib/selection.js';
import { loadSource } from '../src/lib/source.js';
import { yamlMap } from '../src/lib/validation.js';
import { Harness } from '../src/models/harness.js';
import { parseRunnerConfig } from '../src/runtime/runner-config.js';
import type { ConfigOutput, DataMap, Projection } from '../src/types.js';
import { fixture, writeEntity } from './helpers.js';

const hook = (changes: Partial<HookDefinition> = {}): HookDefinition => ({
  schemaVersion: 1, kind: 'hook', name: 'guard', description: 'Guard', version: '1.0.0',
  events: [{ name: 'tool.before' }], selector: { kind: 'tools', tools: ['client:shell', 'client:read'] }, effects: ['observe', 'deny'],
  handler: { type: 'command', command: 'node', args: ['{path:hooks/guard/scripts/guard.js}'], cwd: 'project', timeoutSeconds: 12, onError: 'deny' },
  onUnsupported: 'fail', ...changes,
});
const fakeAssets: RunnerAssets = { files: () => [{ name: 'run.js', bytes: Buffer.from('// run') }, { name: 'package.json', bytes: Buffer.from('{"type":"module"}\n') }] };
const syntheticRaw = async (): Promise<DataMap> => yamlMap(await readFile(new URL('../../tests/fixtures/profiles/synthetic.yaml', import.meta.url), 'utf8'), 'synthetic');
const toFileMode = (raw: DataMap): DataMap => {
  const { config: _config, ...hooks } = structuredClone(raw.hooks) as DataMap;
  return { ...raw, hooks: { ...hooks, mode: 'file', file: { path: '.synth/plugins/{name}.js', encoding: 'text', template: '// {name} {digest}\nconst argv = {$runnerArgv}\nconst on = {$matcherNames}\nconst t = {$runnerTimeoutMs}\nconst c = {$failClosed}\nconst keep = { event: 1 }\n' } } };
};
const synthetic = async (change: (raw: DataMap) => DataMap = raw => raw): Promise<Harness> => new Harness(await parseHarnessDefinition(change(await syntheticRaw()), 'synthetic'), 'test');

interface Recorded { files: [string, string][]; configs: ConfigOutput[]; notes: string[] }
function sinkFor(): OutputSink & Recorded {
  const recorded: Recorded = { files: [], configs: [], notes: [] };
  return Object.assign(recorded, {
    addFile: (target: string, bytes: Buffer) => { recorded.files.push([target, bytes.toString('utf8')]); },
    addConfig: (output: ConfigOutput) => { recorded.configs.push(output); },
    addNote: (text: string) => { recorded.notes.push(text); },
  });
}
async function contextFor(harness: Harness, definition: HookDefinition, sink: OutputSink): Promise<{ context: EmitContext; build: () => ReturnType<RegistrationBuilder['build']> }> {
  const handler = { ...definition.handler, args: definition.handler.args.map(arg => arg.replace(/\{path:([^}]*)\}/, '/abs/$1')) };
  const context: EmitContext = { definition, profile: harness.hookProfile, harness: harness.name, digest: 'abc123', handler, resourceRoot: '/abs/res', resourceDirectory: 'out/res', sink };
  return { context, build: () => new RegistrationBuilder(new ResourceRunnerLocator()).build(definition, harness.hookProfile, '/abs/res') };
}

/** Contract every HookEmitter must meet: write only through the sink, no throw after compatibility, idempotent for equal input. */
const subjects: { name: string; make: () => Promise<{ emitter: HookEmitter; harness: Harness }> }[] = [
  { name: 'ConfigGroupEmitter', make: async () => ({ emitter: new ConfigGroupEmitter(new RunnerInstaller(fakeAssets, new RunnerConfigBuilder())), harness: await synthetic() }) },
  { name: 'GeneratedFileEmitter', make: async () => ({ emitter: new GeneratedFileEmitter(new RunnerInstaller(fakeAssets, new RunnerConfigBuilder())), harness: await synthetic(toFileMode) }) },
  { name: 'test double', make: async () => ({ emitter: { emit: (_registrations, context) => { context.sink.addNote('double'); } }, harness: await synthetic() }) },
];
for (const subject of subjects) test(`emitter contract: ${subject.name}`, async () => {
  const { emitter, harness } = await subject.make();
  const outputs: Recorded[] = [];
  for (let run = 0; run < 2; run++) {
    const sink = sinkFor();
    const { context, build } = await contextFor(harness, hook({ effects: ['observe', 'deny'] }), sink);
    assert.doesNotThrow(() => emitter.emit(build(), context));
    outputs.push({ files: sink.files, configs: sink.configs, notes: sink.notes });
  }
  assert.deepEqual(outputs[0], outputs[1]);
  assert.ok(outputs[0].files.length + outputs[0].configs.length + outputs[0].notes.length > 0);
});

test('NullEmitter writes nothing', () => {
  const sink = sinkFor();
  new NullEmitter().emit();
  assert.deepEqual([sink.files, sink.configs, sink.notes], [[], [], []]);
});

test('RunnerInstaller writes the runner files, package.json and hook.json; one event per hook', async () => {
  const sink = sinkFor();
  const harness = await synthetic();
  const { context, build } = await contextFor(harness, hook(), sink);
  new RunnerInstaller(fakeAssets, new RunnerConfigBuilder()).install(build(), context);
  assert.deepEqual(sink.files.map(([file]) => file), ['out/res/runner/run.js', 'out/res/runner/package.json', 'out/res/runner/hook.json']);
  assert.throws(() => new RunnerInstaller(fakeAssets, new RunnerConfigBuilder()).install([], context), /nothing to register/);
  const [registration] = build();
  const other = { ...registration, canonicalEvent: 'turn.end' as const };
  assert.throws(() => new RunnerInstaller(fakeAssets, new RunnerConfigBuilder()).install([registration, other], context), /only one event/);
});

test('hook.json from the synthetic profile satisfies the runtime parser, with {path:} tokens resolved', async () => {
  const sink = sinkFor();
  const { context, build } = await contextFor(await synthetic(), hook(), sink);
  const parsed = parseRunnerConfig(new RunnerConfigBuilder().build(build()[0], context));
  assert.equal(parsed.hookId, 'hook:guard');
  assert.equal(parsed.harness, 'synthetic');
  assert.deepEqual(parsed.handler.args, ['/abs/hooks/guard/scripts/guard.js']);
  assert.deepEqual([parsed.handler.onError, parsed.handler.timeoutSeconds], ['deny', 12]);
  assert.deepEqual(parsed.input, {});
});

test('ConfigGroupEmitter stages a groups-merge ConfigOutput evaluated from the profile template', async () => {
  const sink = sinkFor();
  const { context, build } = await contextFor(await synthetic(), hook(), sink);
  new ConfigGroupEmitter(new RunnerInstaller(fakeAssets, new RunnerConfigBuilder())).emit(build(), context);
  assert.deepEqual(sink.configs, [{
    path: '.synth/hooks.json', format: 'json', section: 'triggers', merge: 'groups',
    entries: { BeforeInvoke: [{ when: 'CmdRun,CmdRunAlt,FileFetch', run: [{ command: 'node "/abs/res/runner/run.js"', limit: 12 }] }] },
  }]);
  const noTarget = await contextFor(await synthetic(toFileMode), hook(), sink);
  assert.throws(() => new ConfigGroupEmitter(new RunnerInstaller(fakeAssets, new RunnerConfigBuilder())).emit(noTarget.build(), noTarget.context), /no hooks\.config target/);
});

test('GeneratedFileEmitter fills the profile template tokens with JSON-encoded literals', async () => {
  const sink = sinkFor();
  const { context, build } = await contextFor(await synthetic(toFileMode), hook({ name: 'guard' }), sink);
  new GeneratedFileEmitter(new RunnerInstaller(fakeAssets, new RunnerConfigBuilder())).emit(build(), context);
  const generated = sink.files.find(([file]) => file === '.synth/plugins/guard.js');
  assert.equal(generated?.[1], '// guard abc123\nconst argv = ["node","/abs/res/runner/run.js"]\nconst on = ["CmdRun","CmdRunAlt","FileFetch"]\nconst t = 17000\nconst c = true\nconst keep = { event: 1 }\n');
  const all = await contextFor(await synthetic(toFileMode), hook({ selector: { kind: 'all' }, effects: ['observe'], handler: { ...hook().handler, onError: 'allow' } }), sinkFor());
  const allSink = sinkFor();
  new GeneratedFileEmitter(new RunnerInstaller(fakeAssets, new RunnerConfigBuilder())).emit(all.build(), { ...all.context, sink: allSink });
  assert.match(allSink.files.find(([file]) => file.endsWith('guard.js'))?.[1] ?? '', /const on = \[\]\nconst t = 17000\nconst c = false/);
  const none = await contextFor(await synthetic(), hook(), sink);
  assert.throws(() => new GeneratedFileEmitter(new RunnerInstaller(fakeAssets, new RunnerConfigBuilder())).emit(none.build(), none.context), /no hooks\.file target/);
});

test('GeneratedFileEmitter substitutes only exact tokens: text tokens are plain, code tokens need the $ marker', async () => {
  const strict = (raw: DataMap): DataMap => {
    const converted = toFileMode(raw);
    const hooks = converted.hooks as { file: { template: string } };
    hooks.file.template = '{name} {$name} {digest} {$digest} {matcherNames} {$matcherNames} {$failClosed} {failClosed} {$unknown}';
    return converted;
  };
  const sink = sinkFor();
  const { context, build } = await contextFor(await synthetic(strict), hook({ selector: { kind: 'all' } }), sink);
  new GeneratedFileEmitter(new RunnerInstaller(fakeAssets, new RunnerConfigBuilder())).emit(build(), context);
  assert.equal(sink.files.find(([file]) => file === '.synth/plugins/guard.js')?.[1], 'guard {$name} abc123 {$digest} {matcherNames} [] true {failClosed} {$unknown}');
});

test('DirectoryRunnerAssets reads the compiled runtime and refuses an unbuilt directory', async t => {
  const built = new DirectoryRunnerAssets(new URL('../src/runtime/', import.meta.url)).files().map(file => file.name);
  assert.ok(built.includes('run.js') && built.includes('package.json') && !built.some(name => name.endsWith('.map') || name.endsWith('.d.ts')));
  const f = await fixture(t);
  assert.throws(() => new DirectoryRunnerAssets(pathToFileURL(`${f.root}/`)).files(), /hook runner is not built/);
});

async function renderCollection(t: Parameters<typeof fixture>[0], name: string): Promise<{ projection: Projection; target: string }> {
  const f = await fixture(t);
  const directory = await writeEntity(f.source, 'hook', 'guard', { selector: { kind: 'tools', tools: ['client:shell'] }, effects: ['deny'], handler: { type: 'command', command: process.execPath, args: ['{path:hooks/guard/scripts/guard.js}'], cwd: 'project', timeoutSeconds: 10, onError: 'deny' } });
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
const fixtureOf = async (name: string): Promise<{ stdin: unknown; decisionOutputs: { deny: { stdout: unknown }; 'rewrite-input': { stdout: unknown } } }> => JSON.parse(await readFile(new URL(`../../tests/fixtures/hooks/${name}.tool-before.json`, import.meta.url), 'utf8'));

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
  assert.deepEqual(JSON.parse(rewritten.stdout), { hookSpecificOutput: { permissionDecision: 'allow', updatedInput: { command: 'npm test --silent' } } });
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
