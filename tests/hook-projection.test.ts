import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { HookDefinition } from '../src/definitions/index.js';
import { createHookProjector, createProjectorRegistry } from '../src/hooks/index.js';
import { SkipAwareCompatibility, StrictCompatibility, type CompatibilityPolicy } from '../src/hooks/projection/compatibility.js';
import { EmitterRegistry, type EmitContext, type HookEmitter, type HookMode } from '../src/hooks/projection/hook-emitter.js';
import { HookProjector } from '../src/hooks/projection/hook-projector.js';
import { ProjectorRegistry, type KindProjector } from '../src/hooks/projection/kind-projector.js';
import type { OutputSink } from '../src/hooks/projection/output-sink.js';
import type { ProjectionContext } from '../src/hooks/projection/projection-context.js';
import { RegistrationBuilder } from '../src/hooks/projection/registration-builder.js';
import type { HookRegistration } from '../src/hooks/projection/hook-registration.js';
import { ResourceRunnerLocator } from '../src/hooks/projection/runner-locator.js';
import { parseHarnessDefinition } from '../src/lib/harness.js';
import { render } from '../src/lib/render.js';
import { applyPlan, planSnapshot } from '../src/lib/installation.js';
import { parseRunnerConfig } from '../src/runtime/runner-config.js';
import { ToolTranslator } from '../src/runtime/tool-io.js';
import { select } from '../src/lib/selection.js';
import { loadSource } from '../src/lib/source.js';
import { yamlMap } from '../src/lib/validation.js';
import { Harness } from '../src/models/harness.js';
import type { ConfigOutput, DataMap, EntityPackage } from '../src/types.js';
import { fakeHarness, fixture, writeEntity } from './helpers.js';

const hook = (changes: Partial<HookDefinition> = {}): HookDefinition => ({
  schemaVersion: 1, kind: 'hook', name: 'guard', description: 'Guard', version: '1.0.0',
  events: [{ name: 'tool.before' }], selector: { kind: 'all' }, effects: ['observe'],
  handler: { type: 'command', command: 'node', args: ['guard.js'], cwd: 'project', timeoutSeconds: 12, onError: 'allow' },
  onUnsupported: 'fail', ...changes,
});
const tools = (...names: string[]): HookDefinition['selector'] => ({ kind: 'tools', tools: names });

async function syntheticRaw(): Promise<DataMap> {
  return yamlMap(await readFile(new URL('../../tests/fixtures/profiles/synthetic.yaml', import.meta.url), 'utf8'), 'synthetic');
}
const synthetic = async (change: (raw: DataMap) => DataMap = raw => raw): Promise<Harness> => new Harness(await parseHarnessDefinition(change(await syntheticRaw()), 'synthetic'), 'test');
const noHooks = (raw: DataMap): DataMap => ({ ...raw, hooks: { mode: 'none', notes: 'No hook support.' } });

interface Recorded { files: { target: string; text: string; executable: boolean }[]; configs: ConfigOutput[]; notes: string[] }
function fakeSink(): OutputSink & Recorded {
  const recorded: Recorded = { files: [], configs: [], notes: [] };
  return Object.assign(recorded, {
    addFile: (target: string, bytes: Buffer, options?: { executable?: boolean }) => { recorded.files.push({ target, text: bytes.toString('utf8'), executable: options?.executable ?? false }); },
    addConfig: (output: ConfigOutput) => { recorded.configs.push(output); },
    addNote: (text: string) => { recorded.notes.push(text); },
  });
}
class RecordingEmitter implements HookEmitter {
  readonly calls: { registrations: readonly HookRegistration[]; context: EmitContext }[] = [];
  emit(registrations: readonly HookRegistration[], context: EmitContext): void { this.calls.push({ registrations, context }); }
}
const entityFor = (definition: HookDefinition): EntityPackage => ({
  id: `hook:${definition.name}`, definition, entryPath: `hooks/${definition.name}/HOOK.yaml`, resourceBase: `hooks/${definition.name}`,
  dependencies: [], resources: [], digest: 'digest',
});
const contextFor = (harness: Harness): ProjectionContext => ({ hookProfile: harness.hookProfile, harnessName: harness.name, tools: harness.toolCatalog.registry, resolvePath: reference => `/install/${reference}`, outputPath: reference => `out/${reference}` });

test('StrictCompatibility accepts what the profile can honour', async () => {
  const profile = (await synthetic()).hookProfile;
  const strict = new StrictCompatibility();
  assert.deepEqual(strict.check(hook(), profile), { status: 'supported' });
  assert.deepEqual(strict.check(hook({ effects: ['observe', 'deny'], selector: tools('$tools.shell') }), profile), { status: 'supported' });
});

test('StrictCompatibility names every unsupported event, effect, selector and mode', async () => {
  const profile = (await synthetic()).hookProfile;
  const strict = new StrictCompatibility();
  const event = strict.check(hook({ events: [{ name: 'session.start' }] }), profile);
  assert.equal(event.status, 'unsupported');
  assert.match(event.status === 'unsupported' ? event.reason : '', /event session\.start is not supported \(supported: tool\.before\)/);
  const effect = strict.check(hook({ effects: ['rewrite-input'] }), profile);
  assert.match(effect.status === 'unsupported' ? effect.reason : '', /effect rewrite-input is not supported on tool\.before \(supported: observe, deny\)/);
  const selector = strict.check(hook({ selector: tools('$tools.question') }), profile);
  assert.match(selector.status === 'unsupported' ? selector.reason : '', /selector is not representable on tool\.before: selector maps to no native tool/);
  const none = strict.check(hook(), (await synthetic(noHooks)).hookProfile);
  assert.deepEqual(none, { status: 'unsupported', reason: 'this profile cannot run hooks (No hook support.)' });
  const several = strict.check(hook({ events: [{ name: 'tool.before' }, { name: 'turn.end' }], effects: ['rewrite-input'] }), profile);
  assert.match(several.status === 'unsupported' ? several.reason : '', /rewrite-input.*; event turn\.end/);
});

test('SkipAwareCompatibility only converts unsupported, and only for onUnsupported: skip', async () => {
  const profile = (await synthetic()).hookProfile;
  const policy = new SkipAwareCompatibility(new StrictCompatibility());
  assert.equal(policy.check(hook({ effects: ['rewrite-input'] }), profile).status, 'unsupported');
  const skipped = policy.check(hook({ effects: ['rewrite-input'], onUnsupported: 'skip' }), profile);
  assert.equal(skipped.status, 'skipped');
  assert.match(skipped.status === 'skipped' ? skipped.note : '', /^hook:guard: skipped, effect rewrite-input is not supported/);
  assert.equal(policy.check(hook({ onUnsupported: 'skip' }), profile).status, 'supported');
  const stub: CompatibilityPolicy = { check: () => ({ status: 'skipped', note: 'inner' }) };
  assert.deepEqual(new SkipAwareCompatibility(stub).check(hook(), profile), { status: 'skipped', note: 'inner' });
});

test('RegistrationBuilder resolves native event, matcher, timeout and runner command from the synthetic profile', async () => {
  const profile = (await synthetic()).hookProfile;
  const builder = new RegistrationBuilder(new ResourceRunnerLocator());
  const notes: string[] = [];
  const [registration, ...rest] = builder.build(hook({ selector: tools('$tools.read', '$tools.shell', '$tools.mcp.docs.search') }), profile, '/install/res/', notes);
  assert.deepEqual(rest, []);
  assert.equal(registration.hookName, 'guard');
  assert.equal(registration.canonicalEvent, 'tool.before');
  assert.equal(registration.nativeEvent, 'BeforeInvoke');
  assert.equal(registration.matcher.text(), 'FileFetch,CmdRun,CmdRunAlt,ext::docs::search');
  assert.equal(registration.timeoutSeconds, 12);
  assert.equal(registration.command, 'node "/install/res/runner/run.js"');
  const [all] = builder.build(hook(), profile, '/r');
  assert.equal(all.matcher.isAll(), true);
});

test('RegistrationBuilder uses each supplied profile native names and matcher separators', async () => {
  const builder = new RegistrationBuilder(new ResourceRunnerLocator());
  for (const [name, join] of [['alpha', '|'], ['beta', ',']]) {
    const profile = (await fakeHarness({ name, tools: { operations: { shell: { native: ['InvokeCommand'] }, edit: { native: ['ChangeFile'] } } }, hooks: { events: { 'tool.before': { matcherJoin: join } } } })).hookProfile;
    const [registration] = builder.build(hook({ selector: tools('$tools.shell', '$tools.edit'), effects: ['deny'] }), profile, '/r');
    assert.equal(registration.matcher.text(), ['InvokeCommand', 'ChangeFile'].join(join));
    assert.equal(registration.nativeEvent, 'BeforeInvoke');
  }
});

test('selector ids come from the profile, and a tool the profile cannot name fails compatibility', async () => {
  const profile = (await synthetic()).hookProfile;
  const [registration] = new RegistrationBuilder(new ResourceRunnerLocator()).build(hook({ selector: tools('$tools.shell', '$tools.read') }), profile, '/r');
  assert.equal(registration.matcher.text(), 'CmdRun,CmdRunAlt,FileFetch');
  const result = new StrictCompatibility().check(hook({ selector: tools('$tools.write') }), profile);
  assert.match(result.status === 'unsupported' ? result.reason : '', /selector is not representable on tool\.before: .*Unmapped value: \$tools\.write/);
});

const withAfter = (io?: DataMap) => (raw: DataMap): DataMap => {
  const hooks = raw.hooks as DataMap;
  const events = { ...(hooks.events as DataMap), 'tool.after': { native: 'AfterInvoke', outcomes: { success: ['AfterInvoke'], failure: ['AfterInvoke'], any: ['AfterInvoke'] }, effects: ['observe', 'rewrite-output'], matcherJoin: ',', selector: { $from: '$hook.selector.tools[].native.default[]', $unique: true } } };
  return { ...raw, ...io ? { tools: { ...(raw.tools as DataMap), io } } : {}, hooks: { ...hooks, events } };
};

test('rewrite-output needs a result mapping for every selected tool; planning names the tool that has none', async () => {
  const after = (selector: HookDefinition['selector']): HookDefinition => hook({ events: [{ name: 'tool.after', outcome: 'success' }], effects: ['rewrite-output'], selector });
  const strict = new StrictCompatibility();
  const io = { shell: { input: { command: 'cmd' }, result: { output: 'out' } }, read: { input: { path: 'p' }, unmapped: ['result'] } };
  const profile = (await synthetic(withAfter(io))).hookProfile;
  assert.deepEqual(strict.check(after(tools('$tools.shell')), profile), { status: 'supported' });
  const mixed = strict.check(after(tools('$tools.shell', '$tools.read')), profile);
  assert.match(mixed.status === 'unsupported' ? mixed.reason : '', /rewrite-output on tool\.after needs a result mapping for \$tools\.read/);
  const none = strict.check(after(tools('$tools.shell')), (await synthetic(withAfter())).hookProfile);
  assert.match(none.status === 'unsupported' ? none.reason : '', /needs a result mapping for \$tools\.shell/);
});

test('RegistrationBuilder requires compatibility to have passed; the runner locator refuses unquotable paths', async () => {
  const profile = (await synthetic()).hookProfile;
  assert.throws(() => new RegistrationBuilder(new ResourceRunnerLocator()).build(hook({ events: [{ name: 'turn.end' }] }), profile, '/r'), /event turn\.end has no binding/);
  const locator = new ResourceRunnerLocator('x.js');
  for (const bad of ['/a"b', '/a$b', '/a`b', '/a\nb', '/a%b']) assert.throws(() => locator.commandFor(bad), /cannot be quoted safely/);
  assert.equal(locator.commandFor('/with space'), 'node "/with space/x.js"');
});

test('HookProjector supported path: builds registrations and hands them to the mode emitter', async () => {
  const harness = await synthetic();
  const emitter = new RecordingEmitter();
  const projector = createHookProjector(new EmitterRegistry(new Map<HookMode, HookEmitter>([['config', emitter]])));
  const sink = fakeSink();
  projector.project(entityFor(hook({ selector: tools('$tools.shell') })), contextFor(harness), sink);
  assert.equal(emitter.calls.length, 1);
  const [{ registrations, context }] = emitter.calls;
  assert.equal(registrations.length, 1);
  assert.equal(registrations[0].matcher.text(), 'CmdRun,CmdRunAlt');
  assert.equal(context.resourceRoot, '/install/hooks/guard');
  assert.equal(context.resourceDirectory, 'out/hooks/guard');
  assert.equal(context.harness, 'synthetic');
  assert.equal(context.sink, sink);
  assert.equal(context.definition.name, 'guard');
  assert.deepEqual(sink.notes, ['hook:guard: Synthetic clients require a manual trust step.']);
});

test('HookProjector forwards selector notes, skips with a note, throws for unsupported and for a missing emitter', async () => {
  const harness = await synthetic();
  const emitter = new RecordingEmitter();
  const projector = createHookProjector(new EmitterRegistry(new Map<HookMode, HookEmitter>([['config', emitter]])));
  const sink = fakeSink();
  projector.project(entityFor(hook({ effects: ['rewrite-input'], onUnsupported: 'skip' })), contextFor(harness), sink);
  assert.equal(emitter.calls.length, 0);
  assert.match(sink.notes[0], /^hook:guard: skipped, effect rewrite-input is not supported/);
  assert.throws(() => projector.project(entityFor(hook({ effects: ['rewrite-input'] })), contextFor(harness), fakeSink()), /^Error: hook:guard: effect rewrite-input is not supported/);
  const noHooksContext = contextFor(await synthetic(noHooks));
  assert.throws(() => projector.project(entityFor(hook()), noHooksContext, fakeSink()), /hook:guard: this profile cannot run hooks/);
  assert.throws(() => createHookProjector(new EmitterRegistry()).project(entityFor(hook()), contextFor(harness), fakeSink()), /hook:guard: hook rendering is not implemented yet: no emitter registered for mode config/);
  const wrongKind = { ...entityFor(hook()), definition: { ...hook(), kind: 'rule' } } as unknown as EntityPackage;
  assert.throws(() => projector.project(wrongKind, contextFor(harness), fakeSink()), /received a rule/);
});

test('HookProjector delegates every decision to its injected collaborators', async () => {
  const harness = await synthetic();
  const seen: string[] = [];
  const policy: CompatibilityPolicy = { check: () => { seen.push('policy'); return { status: 'supported' }; } };
  const builder = new RegistrationBuilder(new ResourceRunnerLocator());
  const emitter: HookEmitter = { emit: () => { seen.push('emit'); } };
  new HookProjector(policy, builder, new EmitterRegistry(new Map<HookMode, HookEmitter>([['config', emitter]]))).project(entityFor(hook()), contextFor(harness), fakeSink());
  assert.deepEqual(seen, ['policy', 'emit']);
});

test('ProjectorRegistry finds a projector by kind and rejects duplicates', () => {
  const projector: KindProjector = { kind: 'hook', resourceTemplate: () => undefined, project: () => undefined };
  const registry = new ProjectorRegistry([projector]);
  assert.equal(registry.find('hook'), projector);
  assert.equal(registry.find('skill'), undefined);
  assert.throws(() => new ProjectorRegistry([projector, projector]), /duplicate projector for kind: hook/);
  assert.equal(createProjectorRegistry().find('hook')?.kind, 'hook');
  assert.equal(createProjectorRegistry().find('agent'), undefined);
});

test('render routes hook items through the registry, relocating resources and writing through the sink', async t => {
  const f = await fixture(t);
  const directory = await writeEntity(f.source, 'hook', 'guard', { selector: { kind: 'tools', tools: ['$tools.shell'] } });
  await mkdir(path.join(directory, 'scripts'));
  await writeFile(path.join(directory, 'scripts/guard.js'), 'console.log(1);\n');
  const selected = select(await loadSource(f.source), ['hook:guard']);
  const emitter: HookEmitter = {
    emit(registrations, context) {
      context.sink.addFile('.synth/generated.txt', Buffer.from(registrations.map(r => `${r.nativeEvent} ${r.matcher.text()} ${r.command}`).join('\n')), { executable: true });
      context.sink.addConfig({ path: '.synth/hooks.json', format: 'json', section: 'triggers', entries: { BeforeInvoke: [] } });
      context.sink.addNote('emitted');
    },
  };
  const projectors = createProjectorRegistry(new EmitterRegistry(new Map<HookMode, HookEmitter>([['config', emitter]])));
  const projection = render(selected, await synthetic(), f.target, projectors);
  const generated = projection.files.find(file => file.path === '.synth/generated.txt');
  assert.equal(generated?.executable, true);
  assert.equal(generated?.bytes.toString('utf8'), `BeforeInvoke CmdRun,CmdRunAlt node "${path.resolve(f.target, '.synth/hook-resources/guard')}/runner/run.js"`);
  assert.ok(projection.files.some(file => file.path === '.synth/hook-resources/guard/scripts/guard.js'));
  assert.ok(projection.directories.includes('.synth/hook-resources/guard/scripts'));
  assert.deepEqual(projection.configs.map(config => config.path), ['.synth/hooks.json']);
  assert.ok(projection.notes.includes('emitted'));
});

test('render reports sink collisions and a skipped hook installs no resources', async t => {
  const f = await fixture(t);
  const directory = await writeEntity(f.source, 'hook', 'guard', { onUnsupported: 'skip' });
  await mkdir(path.join(directory, 'scripts'));
  await writeFile(path.join(directory, 'scripts/guard.js'), 'x\n');
  const selected = select(await loadSource(f.source), ['hook:guard']);
  const noHooksHarness = await synthetic(noHooks);
  const projection = render(selected, noHooksHarness, f.target);
  assert.deepEqual(projection.files.filter(file => file.path.includes('guard.js')), []);
  assert.match(projection.notes.join('\n'), /hook:guard: skipped, this profile cannot run hooks/);
  await writeEntity(f.source, 'hook', 'strict');
  const strict = select(await loadSource(f.source), ['hook:strict']);
  assert.throws(() => render(strict, noHooksHarness, f.target), /hook:strict: this profile cannot run hooks/);
  const twice: HookEmitter = { emit: (_registrations, context) => { context.sink.addFile('a.txt', Buffer.from('1')); context.sink.addFile('a.txt', Buffer.from('2')); } };
  const registry = createProjectorRegistry(new EmitterRegistry(new Map<HookMode, HookEmitter>([['config', twice]])));
  const configHarness = await synthetic();
  assert.throws(() => render(strict, configHarness, f.target, registry), /Harness output collision: a\.txt/);
  const configClash: HookEmitter = { emit: (_registrations, context) => { context.sink.addFile('c.json', Buffer.from('{}')); context.sink.addConfig({ path: 'c.json', format: 'json', section: 's', entries: {} }); } };
  const clashRegistry = createProjectorRegistry(new EmitterRegistry(new Map<HookMode, HookEmitter>([['config', configClash]])));
  assert.throws(() => render(strict, configHarness, f.target, clashRegistry), /Harness config collision: c\.json/);
});

test('render with an empty emitter registry rejects a supported hook with a named reason', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'hook', 'guard');
  const selected = select(await loadSource(f.source), ['hook:guard']);
  const profiles: Record<string, Harness> = {};
  profiles.alpha = await synthetic();
  profiles.beta = await synthetic(raw => {
    const { config: _config, ...hooks } = raw.hooks as DataMap;
    return { ...raw, hooks: { ...hooks, mode: 'file', file: { path: '.synth/plugins/{name}.js', encoding: 'text', template: '// {name}' } } };
  });
  for (const name of Object.keys(profiles)) {
    assert.throws(() => render(selected, profiles[name], f.target, createProjectorRegistry(new EmitterRegistry())), /hook:guard: hook rendering is not implemented yet: no emitter registered for mode (config|file)/, name);
  }
});


test('install carries only selected MCP descriptors into the copied runner and enforces rewrite compatibility', async t => {
  const f = await fixture(t);
  const shape = { description: 'Lookup.', input: { query: { type: 'string', description: 'Query.' } }, result: { text: { type: 'string', description: 'Answer.' } } };
  await writeEntity(f.source, 'mcp', 'lookup', { tools: { find: shape } });
  await writeEntity(f.source, 'mcp', 'unused', { tools: { find: shape } });
  await writeEntity(f.source, 'hook', 'guard', {
    dependencies: ['mcp:lookup'], events: [{ name: 'tool.after', outcome: 'success' }],
    selector: tools('$tools.mcp.lookup.find'), effects: ['rewrite-output'],
  });
  const harness = await synthetic(raw => {
    const after = withAfter()(raw);
    const names = after.tools as DataMap;
    return { ...after, tools: { ...names, mcp: { ...(names.mcp as DataMap), io: { inputRoot: ['args'], result: { text: 'blocks[*].value' }, resultOmit: ['structured', 'meta.total'] } } } };
  });
  const collection = await loadSource(f.source);
  const selected = select(collection, ['hook:guard']);
  const plan = await planSnapshot(f.home, {
    schemaVersion: 4, mode: 'artifact', harness: harness.name, profileDigest: harness.digest,
    roots: selected.roots, items: new Map(selected.items.map(entity => [entity.id, { entity, source: collection.source }])), outputs: [],
  }, null, harness);
  assert.deepEqual(plan.conflicts, []);
  await applyPlan(plan);
  const config = parseRunnerConfig(await readFile(path.join(f.home, '.synth/hook-resources/guard/runner/hook.json'), 'utf8'));
  assert.deepEqual(Object.keys(config.tools?.mcpTools ?? {}), ['lookup.find']);
  const translator = new ToolTranslator(config.tools);
  assert.deepEqual(translator.input('mcp.lookup.find', { args: { query: 'hello' } }), { query: 'hello' });
  assert.deepEqual(translator.result('mcp.lookup.find', { blocks: [{ value: 'answer' }] }), { text: 'answer' });
  assert.deepEqual(translator.nativeResult('mcp.lookup.find', { text: 'changed' }, { blocks: [{ value: 'answer', keep: true }] }), { blocks: [{ value: 'changed', keep: true }] });
  assert.equal(translator.result('mcp.unused.find', { blocks: [{ value: 'hidden' }] }), undefined);
  const installed: typeof import('../src/runtime/tool-io.js') = await import(pathToFileURL(path.join(f.home, '.synth/hook-resources/guard/runner/tool-io.js')).href);
  const copied = new installed.ToolTranslator(config.tools);
  assert.deepEqual(config.tools?.mcpIo?.resultOmit, ['structured', 'meta.total']);
  assert.deepEqual(copied.nativeResult('mcp.lookup.find', { text: 'changed' }, { blocks: [{ value: 'answer' }], structured: [{ value: 'old' }], meta: { total: 1, keep: true } }), { blocks: [{ value: 'changed' }], meta: { keep: true } });
  const withoutMapping = await synthetic(withAfter());
  assert.throws(() => render(selected, withoutMapping, f.target), /needs a result mapping/);
});
