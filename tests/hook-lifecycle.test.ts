import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { HookDefinition, HookEffect, HookEventName } from '../src/definitions/index.js';
import { createProjectorRegistry } from '../src/hooks/index.js';
import { StrictCompatibility } from '../src/hooks/projection/compatibility.js';
import { loadHarness } from '../src/lib/harness.js';
import { render } from '../src/lib/render.js';
import { select } from '../src/lib/selection.js';
import { loadSource } from '../src/lib/source.js';
import type { DataMap } from '../src/types.js';
import { fixture, writeEntity } from './helpers.js';

type LifecycleEvent = 'prompt.submit' | 'session.start' | 'turn.end';
interface Cell { event: LifecycleEvent; effect: HookEffect }
/** Effects the event catalog allows per event; every one of them is either supported or a failing plan on each client. */
const ALLOWED: Record<LifecycleEvent, HookEffect[]> = { 'prompt.submit': ['observe', 'deny', 'add-context'], 'session.start': ['observe', 'add-context'], 'turn.end': ['observe', 'continue-turn'] };
const cells = (): Cell[] => (Object.keys(ALLOWED) as LifecycleEvent[]).flatMap(event => ALLOWED[event].map(effect => ({ event, effect })));
/** Support matrix from plans/hooks/01-capability-matrix.md sections 1 and 3, narrowed to what research verifies for OpenCode. */
const OPENCODE_SUPPORTED: Cell[] = [{ event: 'prompt.submit', effect: 'observe' }, { event: 'turn.end', effect: 'observe' }];
const isSupported = (client: string, cell: Cell): boolean => client !== 'opencode' || OPENCODE_SUPPORTED.some(entry => entry.event === cell.event && entry.effect === cell.effect);
const NATIVE: Record<LifecycleEvent, string> = { 'prompt.submit': 'UserPromptSubmit', 'session.start': 'SessionStart', 'turn.end': 'Stop' };
const HANDLER_OUTPUT: Record<HookEffect, string> = {
  observe: `{schemaVersion:1}`,
  deny: `{schemaVersion:1,decision:'deny',reason:'blocked by policy'}`,
  'add-context': `{schemaVersion:1,additionalContext:'remember the style guide'}`,
  'continue-turn': `{schemaVersion:1,continueTurn:true,reason:'tests still failing'}`,
  'rewrite-input': `{schemaVersion:1}`,
  'rewrite-output': `{schemaVersion:1}`,
  allow: `{schemaVersion:1}`,
};

interface NativeEvent { stdin: DataMap; decisionOutputs: Record<string, { stdout?: unknown; exitCode?: number; stderr?: string }> }
interface LifecycleFixture { events: Record<LifecycleEvent, NativeEvent>; event: { sessionID: string; prompt: { text: string } } }
const fixtureOf = async (name: string): Promise<LifecycleFixture> => JSON.parse(await readFile(new URL(`../../tests/fixtures/hooks/${name}.prompt-session-turn.json`, import.meta.url), 'utf8')) as LifecycleFixture;

const definition = (cell: Cell): HookDefinition => ({
  schemaVersion: 1, kind: 'hook', name: 'life', description: 'Life', version: '1.0.0',
  events: [{ name: cell.event }], selector: { kind: 'all' }, effects: [cell.effect],
  handler: { type: 'command', command: 'node', args: ['x.js'], cwd: 'project', timeoutSeconds: 5, onError: 'allow' }, onUnsupported: 'fail',
});

/** The exact planning reason for an unsupported OpenCode cell (the only client with any). */
const expectedReason = (client: string, cell: Cell): string => {
  assert.equal(client, 'opencode');
  if (cell.event !== 'session.start') return `effect ${cell.effect} is not supported on ${cell.event} (supported: observe)`;
  return `event ${cell.event} is not supported (supported: compact.after, compact.before, permission.request, prompt.submit, subagent.start, subagent.stop, tool.after, tool.before, turn.end)`;
};

for (const name of ['claude-code', 'codex', 'opencode']) test(`${name}: every prompt, session and turn cell is supported or a failing plan with a named reason`, async () => {
  const profile = (await loadHarness(name)).hookProfile;
  for (const cell of cells()) {
    const result = new StrictCompatibility().check(definition(cell), profile);
    if (isSupported(name, cell)) assert.deepEqual(result, { status: 'supported' }, `${name} ${cell.event}/${cell.effect}`);
    else {
      assert.equal(result.status, 'unsupported', `${name} ${cell.event}/${cell.effect}`);
      const reason = result.status === 'unsupported' ? result.reason : '';
      assert.equal(reason, expectedReason(name, cell), `${name} ${cell.event}/${cell.effect}`);
    }
  }
});

for (const name of ['claude-code', 'codex', 'opencode']) test(`${name}: unsupported prompt, session and turn cells fail planning through render`, async t => {
  const harness = await loadHarness(name);
  for (const cell of cells().filter(candidate => !isSupported(name, candidate))) {
    const f = await fixture(t);
    await writeEntity(f.source, 'hook', 'life', { events: [{ name: cell.event }], effects: [cell.effect], selector: { kind: 'all' } });
    const selected = select(await loadSource(f.source), ['hook:life']);
    assert.throws(() => render(selected, harness, f.target, createProjectorRegistry()), (error: unknown) => error instanceof Error && error.message.includes(expectedReason(name, cell)), `${name} ${cell.event}/${cell.effect}`);
  }
});

async function renderCell(t: Parameters<typeof fixture>[0], profile: string, cell: Cell): Promise<{ configs: DataMap[]; target: string }> {
  const f = await fixture(t);
  const dir = await writeEntity(f.source, 'hook', 'life', {
    events: [{ name: cell.event }], selector: { kind: 'all' }, effects: [cell.effect],
    handler: { type: 'command', command: process.execPath, args: ['{path:hooks/life/scripts/handler.js}'], cwd: 'project', timeoutSeconds: 10, onError: 'allow' },
  });
  await mkdir(path.join(dir, 'scripts'));
  await writeFile(path.join(dir, 'scripts/handler.js'), `const fs=require('node:fs');let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const e=JSON.parse(s);fs.writeFileSync(${JSON.stringify(path.join(f.target, 'seen.json'))},JSON.stringify({event:e.event,prompt:e.prompt,source:e.source,sessionId:e.sessionId,continuation:e.continuation}));console.log(JSON.stringify(${HANDLER_OUTPUT[cell.effect]}))});`);
  const projection = render(select(await loadSource(f.source), ['hook:life']), await loadHarness(profile), f.target, createProjectorRegistry());
  for (const file of projection.files) {
    await mkdir(path.dirname(path.join(f.target, file.path)), { recursive: true });
    await writeFile(path.join(f.target, file.path), file.bytes);
  }
  return { configs: projection.configs.map(config => config.entries), target: f.target };
}

const shell = (command: string, stdin: string, cwd: string): Promise<{ code: number | null; stdout: string; stderr: string }> => new Promise(resolve => {
  const child = spawn(command, { shell: true, cwd });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (d: Buffer) => { stdout += d.toString(); });
  child.stderr.on('data', (d: Buffer) => { stderr += d.toString(); });
  child.on('close', code => resolve({ code, stdout, stderr }));
  child.stdin.end(stdin);
});
interface Group { matcher?: string; hooks: { command: string }[] }

for (const name of ['claude-code', 'codex']) test(`${name}: every supported prompt, session and turn cell registers the native event and answers with the fixture's output`, async t => {
  const expected = await fixtureOf(name);
  for (const cell of cells().filter(candidate => isSupported(name, candidate))) {
    const { configs, target } = await renderCell(t, name, cell);
    const seen = path.join(target, 'seen.json');
    const entries = configs[0] as unknown as Record<string, Group[]>;
    assert.deepEqual(Object.keys(entries), [NATIVE[cell.event]], `${name} ${cell.event}`);
    const group = entries[NATIVE[cell.event]][0];
    assert.ok(!group.matcher, 'a selector-less event registers without a matcher');
    const native = expected.events[cell.event];
    const result = await shell(group.hooks[0].command, JSON.stringify({ ...native.stdin, cwd: target }), target);
    const outputs = native.decisionOutputs[cell.effect];
    const label = `${name} ${cell.event}/${cell.effect}`;
    if (cell.effect === 'observe') { assert.equal(result.code, 0, label); assert.equal(result.stdout.trim(), '', label); }
    else if (cell.effect === 'deny') { assert.equal(result.code, outputs.exitCode, label); assert.match(result.stderr, new RegExp(outputs.stderr ?? ''), label); }
    else assert.deepEqual(JSON.parse(result.stdout), outputs.stdout, label);
    const envelope = JSON.parse(await readFile(seen, 'utf8')) as { event: string; prompt?: string; source?: string; sessionId?: string; continuation?: boolean };
    assert.equal(envelope.event, cell.event, label);
    assert.equal(envelope.sessionId, native.stdin.session_id, label);
    if (cell.event === 'prompt.submit') assert.equal(envelope.prompt, native.stdin.prompt, label);
    if (cell.event === 'session.start') assert.equal(envelope.source, native.stdin.source, label);
    if (cell.event === 'turn.end') assert.equal(envelope.continuation, native.stdin.stop_hook_active, label);
  }
});

type PromptHandler = (event: { sessionID: string; prompt: { text: string } }) => Promise<void>;
test('opencode: the generated plugin registers session.hook("prompt") and hands the prompt text to the runner', async t => {
  const expected = await fixtureOf('opencode-v2');
  const cell: Cell = { event: 'prompt.submit', effect: 'observe' };
  const { target } = await renderCell(t, 'opencode', cell);
  const module = path.join(target, '.opencode/plugins/life.mjs');
  await writeFile(module, await readFile(path.join(target, '.opencode/plugins/life.ts'), 'utf8'));
  const plugin = (await import(pathToFileURL(module).href) as { default: { setup(ctx: { session: { hook(name: string, fn: PromptHandler): void } }): void } }).default;
  let handler: PromptHandler | undefined;
  plugin.setup({ session: { hook: (hookName, fn) => { assert.equal(hookName, 'prompt'); handler = fn; } } });
  assert.ok(handler);
  await handler(expected.event);
  const envelope = JSON.parse(await readFile(path.join(target, 'seen.json'), 'utf8')) as { event: string; prompt: string; sessionId: string };
  assert.deepEqual({ event: envelope.event, prompt: envelope.prompt, sessionId: envelope.sessionId }, { event: 'prompt.submit', prompt: expected.event.prompt.text, sessionId: expected.event.sessionID });
});
