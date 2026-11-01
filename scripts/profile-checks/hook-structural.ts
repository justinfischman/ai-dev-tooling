import { profileCheck as test } from '../profile-check-runner.js';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { HookDefinition, HookEffect, HookSelector } from '../../src/definitions/index.js';
import { createProjectorRegistry } from '../../src/hooks/index.js';
import { StrictCompatibility } from '../../src/hooks/projection/compatibility.js';
import { loadHarness } from '../../src/lib/harness.js';
import { render } from '../../src/lib/render.js';
import { select } from '../../src/lib/selection.js';
import { loadSource } from '../../src/lib/source.js';
import type { DataMap } from '../../src/types.js';
import { fixture, writeEntity } from '../../tests/helpers.js';

type StructuralEvent = 'permission.request' | 'subagent.start' | 'subagent.stop';
interface Cell { event: StructuralEvent; effect: HookEffect }
const ALLOWED: Record<StructuralEvent, HookEffect[]> = { 'permission.request': ['observe', 'deny'], 'subagent.start': ['observe', 'add-context'], 'subagent.stop': ['observe', 'continue-turn'] };
const cells = (): Cell[] => (Object.keys(ALLOWED) as StructuralEvent[]).flatMap(event => ALLOWED[event].map(effect => ({ event, effect })));
/** OpenCode offers permission.hook("evaluate") (observe, deny) and observe-only subagent events from ctx.event.subscribe (child session events, checked live on 2.1.0). */
const isSupported = (client: string, cell: Cell): boolean => client !== 'opencode' || cell.event === 'permission.request' || cell.effect === 'observe';
const NATIVE: Record<StructuralEvent, string> = { 'permission.request': 'PermissionRequest', 'subagent.start': 'SubagentStart', 'subagent.stop': 'SubagentStop' };
const HANDLER_OUTPUT: Partial<Record<HookEffect, string>> = {
  observe: `{schemaVersion:1}`,
  deny: `{schemaVersion:1,decision:'deny',reason:'blocked by policy'}`,
  'add-context': `{schemaVersion:1,additionalContext:'remember the style guide'}`,
  'continue-turn': `{schemaVersion:1,continueTurn:true,reason:'tests still failing'}`,
};
interface NativeEvent { stdin: DataMap; decisionOutputs: Record<string, { stdout?: unknown }> }
interface StructuralFixture { events: Record<StructuralEvent, NativeEvent>; event: { sessionID: string; action: string; resources: string[]; effect: string } }
const fixtureOf = async (name: string): Promise<StructuralFixture> => JSON.parse(await readFile(new URL(`../../../tests/fixtures/hooks/${name}.permission-subagent.json`, import.meta.url), 'utf8')) as StructuralFixture;
const selectorFor = (event: StructuralEvent): HookSelector => event === 'permission.request' ? { kind: 'tools', tools: ['$tools.shell'] } : { kind: 'all' };
const reasonFor = (cell: Cell): string => `effect ${cell.effect} is not supported on ${cell.event} (supported: observe)`;
const definition = (cell: Cell, selector: HookSelector): HookDefinition => ({
  schemaVersion: 1, kind: 'hook', name: 'struct', description: 'Struct', version: '1.0.0',
  events: [{ name: cell.event }], selector, effects: [cell.effect],
  handler: { type: 'command', command: 'node', args: ['x.js'], cwd: 'project', timeoutSeconds: 5, onError: 'allow' }, onUnsupported: 'fail',
});

for (const name of ['claude-code', 'codex', 'opencode']) test(`${name}: every permission and subagent cell is supported or a failing plan with the exact reason`, async () => {
  const profile = (await loadHarness(name)).hookProfile;
  for (const cell of cells()) {
    const result = new StrictCompatibility().check(definition(cell, name === 'opencode' ? { kind: 'all' } : selectorFor(cell.event)), profile);
    if (isSupported(name, cell)) assert.deepEqual(result, { status: 'supported' }, `${name} ${cell.event}/${cell.effect}`);
    else assert.deepEqual(result, { status: 'unsupported', reason: reasonFor(cell) }, `${name} ${cell.event}/${cell.effect}`);
  }
});

test('opencode: permission.request with a tool selector fails planning because permission actions are not tool names', async () => {
  const result = new StrictCompatibility().check(definition({ event: 'permission.request', effect: 'deny' }, selectorFor('permission.request')), (await loadHarness('opencode')).hookProfile);
  assert.deepEqual(result, { status: 'unsupported', reason: 'selector is not representable on permission.request: profile declares no selector mapping for tool selectors' });
});

for (const name of ['claude-code', 'codex', 'opencode']) test(`${name}: unsupported permission and subagent cells fail planning through render`, async t => {
  const harness = await loadHarness(name);
  for (const cell of cells().filter(candidate => !isSupported(name, candidate))) {
    const f = await fixture(t);
    await writeEntity(f.source, 'hook', 'struct', { events: [{ name: cell.event }], effects: [cell.effect], selector: { kind: 'all' } });
    const selected = select(await loadSource(f.source), ['hook:struct']);
    assert.throws(() => render(selected, harness, f.target, createProjectorRegistry()), (error: unknown) => error instanceof Error && error.message.includes(reasonFor(cell)), `${name} ${cell.event}/${cell.effect}`);
  }
});

interface CellOptions { onError?: 'allow' | 'deny'; script?: string; timeoutSeconds?: number }
async function renderCell(t: Parameters<typeof fixture>[0], profile: string, cell: Cell, selector: HookSelector, options: CellOptions = {}): Promise<{ configs: DataMap[]; target: string }> {
  const f = await fixture(t);
  const dir = await writeEntity(f.source, 'hook', 'struct', {
    events: [{ name: cell.event }], selector, effects: [cell.effect],
    handler: { type: 'command', command: process.execPath, args: ['{path:hooks/struct/scripts/handler.js}'], cwd: 'project', timeoutSeconds: options.timeoutSeconds ?? 10, onError: options.onError ?? 'allow' },
  });
  await mkdir(path.join(dir, 'scripts'));
  await writeFile(path.join(dir, 'scripts/handler.js'), options.script ?? `const fs=require('node:fs');let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const e=JSON.parse(s);fs.writeFileSync(${JSON.stringify(path.join(f.target, 'seen.json'))},JSON.stringify({event:e.event,tool:e.tool,continuation:e.continuation,agentType:e.agentType}));console.log(JSON.stringify(${HANDLER_OUTPUT[cell.effect] ?? '{}'}))});`);
  const projection = render(select(await loadSource(f.source), ['hook:struct']), await loadHarness(profile), f.target, createProjectorRegistry());
  for (const file of projection.files) {
    await mkdir(path.dirname(path.join(f.target, file.path)), { recursive: true });
    await writeFile(path.join(f.target, file.path), file.bytes);
  }
  return { configs: projection.configs.map(config => config.entries), target: f.target };
}

const shell = (command: string, stdin: string, cwd: string): Promise<{ code: number | null; stdout: string }> => new Promise(resolve => {
  const child = spawn(command, { shell: true, cwd });
  let stdout = '';
  child.stdout.on('data', (d: Buffer) => { stdout += d.toString(); });
  child.on('close', code => resolve({ code, stdout }));
  child.stdin.end(stdin);
});
interface Group { matcher?: string; hooks: { command: string }[] }
interface Seen { event: string; tool?: { name?: string; nativeName?: string }; continuation?: boolean; agentType?: string }

for (const name of ['claude-code', 'codex']) test(`${name}: every supported permission and subagent cell registers the native event and answers with the fixture's output`, async t => {
  const expected = await fixtureOf(name);
  for (const cell of cells()) {
    const { configs, target } = await renderCell(t, name, cell, selectorFor(cell.event));
    const entries = configs[0] as unknown as Record<string, Group[]>;
    const label = `${name} ${cell.event}/${cell.effect}`;
    assert.deepEqual(Object.keys(entries), [NATIVE[cell.event]], label);
    const group = entries[NATIVE[cell.event]][0];
    assert.equal(group.matcher, cell.event === 'permission.request' ? 'Bash' : '', label);
    const native = expected.events[cell.event];
    const result = await shell(group.hooks[0].command, JSON.stringify({ ...native.stdin, cwd: target }), target);
    assert.equal(result.code, 0, label);
    if (cell.effect === 'observe') assert.equal(result.stdout.trim(), '', label);
    else assert.deepEqual(JSON.parse(result.stdout), native.decisionOutputs[cell.effect].stdout, label);
    const seen = JSON.parse(await readFile(path.join(target, 'seen.json'), 'utf8')) as Seen;
    assert.equal(seen.event, cell.event, label);
    if (cell.event === 'permission.request') { assert.equal(seen.tool?.name, 'shell', label); assert.equal(seen.tool?.nativeName, 'Bash', label); }
    if (cell.event === 'subagent.stop') assert.equal(seen.continuation, true, label);
    if (cell.event !== 'permission.request') assert.equal(seen.agentType, native.stdin.agent_type, label);
  }
});

interface PermissionEvent { sessionID: string; action: string; resources: string[]; effect: string; message?: string }
type PermissionHandler = (event: PermissionEvent) => Promise<void>;
test('opencode: the generated plugin evaluates permissions through the runner and sets effect and message only on deny', async t => {
  const expected = await fixtureOf('opencode-v2');
  for (const effect of ['observe', 'deny'] as const) {
    const { target } = await renderCell(t, 'opencode', { event: 'permission.request', effect }, { kind: 'all' });
    const module = path.join(target, '.opencode/plugins/struct.mjs');
    await writeFile(module, await readFile(path.join(target, '.opencode/plugins/struct.ts'), 'utf8'));
    const plugin = (await import(`${pathToFileURL(module).href}?${effect}`) as { default: { setup(ctx: { permission: { hook(name: string, fn: PermissionHandler): void } }): void } }).default;
    let handler: PermissionHandler | undefined;
    plugin.setup({ permission: { hook: (hookName, fn) => { assert.equal(hookName, 'evaluate'); handler = fn; } } });
    assert.ok(handler);
    const event: PermissionEvent = structuredClone(expected.event);
    await handler(event);
    assert.deepEqual({ effect: event.effect, message: event.message }, effect === 'deny' ? { effect: 'deny', message: 'blocked by policy' } : { effect: expected.event.effect, message: undefined }, effect);
    const seen = JSON.parse(await readFile(path.join(target, 'seen.json'), 'utf8')) as Seen;
    assert.deepEqual({ event: seen.event, tool: seen.tool?.nativeName }, { event: 'permission.request', tool: expected.event.action });
  }
});

const CRASH = 'process.exit(1)';
const HANG = 'setTimeout(() => {}, 30000)';
const FAILURES: [string, CellOptions][] = [['handler crash', { script: CRASH }], ['handler timeout', { script: HANG, timeoutSeconds: 1 }]];
const permission: Cell = { event: 'permission.request', effect: 'deny' };

for (const name of ['claude-code', 'codex']) test(`${name}: permission.request fails closed with a native deny on onError deny and stays silent on onError allow`, async t => {
  const expected = await fixtureOf(name);
  for (const [label, options] of FAILURES) {
    const closed = await renderCell(t, name, permission, selectorFor('permission.request'), { ...options, onError: 'deny' });
    const command = (closed.configs[0] as unknown as Record<string, Group[]>).PermissionRequest[0].hooks[0].command;
    const stdin = JSON.stringify({ ...expected.events['permission.request'].stdin, cwd: closed.target });
    const denied = await shell(command, stdin, closed.target);
    assert.equal(denied.code, 0, label);
    const output = JSON.parse(denied.stdout) as { hookSpecificOutput: { hookEventName: string; decision: { behavior: string; message: string } } };
    assert.deepEqual({ event: output.hookSpecificOutput.hookEventName, behavior: output.hookSpecificOutput.decision.behavior }, { event: 'PermissionRequest', behavior: 'deny' }, label);
    assert.match(output.hookSpecificOutput.decision.message, /^hook error: /, label);
    const open = await renderCell(t, name, permission, selectorFor('permission.request'), { ...options, onError: 'allow' });
    const allowed = await shell((open.configs[0] as unknown as Record<string, Group[]>).PermissionRequest[0].hooks[0].command, stdin, open.target);
    assert.deepEqual({ code: allowed.code, stdout: allowed.stdout }, { code: 0, stdout: '' }, label);
  }
});

async function openCodePermission(t: Parameters<typeof fixture>[0], options: CellOptions, tamper?: (source: string) => string): Promise<PermissionEvent> {
  const expected = await fixtureOf('opencode-v2');
  const { target } = await renderCell(t, 'opencode', permission, { kind: 'all' }, options);
  const module = path.join(target, `.opencode/plugins/struct-${Math.random().toString(36).slice(2)}.mjs`);
  const source = await readFile(path.join(target, '.opencode/plugins/struct.ts'), 'utf8');
  await writeFile(module, tamper ? tamper(source) : source);
  const plugin = (await import(pathToFileURL(module).href) as { default: { setup(ctx: { permission: { hook(name: string, fn: PermissionHandler): void } }): void } }).default;
  let handler: PermissionHandler | undefined;
  plugin.setup({ permission: { hook: (_name, fn) => { handler = fn; } } });
  assert.ok(handler);
  const event: PermissionEvent = structuredClone(expected.event);
  await handler(event);
  return event;
}
/** The runner process itself fails (exit 3), so the generated plugin's own catch path decides. */
const brokenRunner = (source: string): string => source.replace(/const runnerArgv = .*/, 'const runnerArgv = [process.execPath, "-e", "process.exit(3)"]');

test('opencode: permission.request fails closed by setting the deny effect itself, and leaves the effect alone on onError allow', async t => {
  for (const [label, options] of FAILURES) {
    const closed = await openCodePermission(t, { ...options, onError: 'deny' });
    assert.deepEqual({ effect: closed.effect, message: closed.message?.startsWith('hook error: ') }, { effect: 'deny', message: true }, `${label} (runner maps the failure)`);
    const open = await openCodePermission(t, { ...options, onError: 'allow' });
    assert.deepEqual({ effect: open.effect, message: open.message }, { effect: 'ask', message: undefined }, label);
  }
  const closed = await openCodePermission(t, { onError: 'deny' }, brokenRunner);
  assert.deepEqual({ effect: closed.effect, message: closed.message }, { effect: 'deny', message: 'hook runner failed: exit 3' }, 'runner process failure');
  const open = await openCodePermission(t, { onError: 'allow' }, brokenRunner);
  assert.deepEqual({ effect: open.effect, message: open.message }, { effect: 'ask', message: undefined }, 'runner process failure, fail open');
});
