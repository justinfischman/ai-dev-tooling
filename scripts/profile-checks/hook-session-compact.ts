import { profileCheck as test } from '../profile-check-runner.js';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { HookDefinition, HookEventName } from '../../src/definitions/index.js';
import { createProjectorRegistry } from '../../src/hooks/index.js';
import { StrictCompatibility } from '../../src/hooks/projection/compatibility.js';
import { loadHarness } from '../../src/lib/harness.js';
import { render } from '../../src/lib/render.js';
import { select } from '../../src/lib/selection.js';
import { loadSource } from '../../src/lib/source.js';
import type { DataMap } from '../../src/types.js';
import { fixture, writeEntity } from '../../tests/helpers.js';

type SessionEvent = 'session.end' | 'compact.before' | 'compact.after';
const EVENTS: SessionEvent[] = ['session.end', 'compact.before', 'compact.after'];
interface NativeEvent { stdin: DataMap; reason: string }
interface ClientFixture { nativeEvents: Record<SessionEvent, string>; unconfirmed: string[]; events: Record<SessionEvent, NativeEvent> }
const fixtureOf = async (name: string): Promise<ClientFixture> => JSON.parse(await readFile(new URL(`../../../tests/fixtures/hooks/${name}.session-compact.json`, import.meta.url), 'utf8')) as ClientFixture;

const definition = (event: HookEventName, effects: HookDefinition['effects']): HookDefinition => ({
  schemaVersion: 1, kind: 'hook', name: 'sc', description: 'Sc', version: '1.0.0',
  events: [{ name: event }], selector: { kind: 'all' }, effects,
  handler: { type: 'command', command: 'node', args: ['x.js'], cwd: 'project', timeoutSeconds: 5, onError: 'allow' }, onUnsupported: 'fail',
});

async function renderEvent(t: Parameters<typeof fixture>[0], profile: string, event: SessionEvent): Promise<{ configs: DataMap[]; target: string }> {
  const f = await fixture(t);
  const dir = await writeEntity(f.source, 'hook', 'sc', {
    events: [{ name: event }], selector: { kind: 'all' }, effects: ['observe'],
    handler: { type: 'command', command: process.execPath, args: ['{path:hooks/sc/scripts/handler.js}'], cwd: 'project', timeoutSeconds: 10, onError: 'allow' },
  });
  await mkdir(path.join(dir, 'scripts'));
  await writeFile(path.join(dir, 'scripts/handler.js'), `const fs=require('node:fs');let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const e=JSON.parse(s);fs.writeFileSync(${JSON.stringify(path.join(f.target, 'seen.json'))},JSON.stringify({event:e.event,reason:e.reason,sessionId:e.sessionId}));console.log('{"schemaVersion":1}')});`);
  const projection = render(select(await loadSource(f.source), ['hook:sc']), await loadHarness(profile), f.target, createProjectorRegistry());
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
interface Group { hooks: { command: string }[] }

for (const name of ['claude-code', 'codex']) test(`${name}: session.end and compact.* register the native event and hand the reason to the handler`, async t => {
  const expected = await fixtureOf(name);
  assert.ok(expected.unconfirmed.length > 0 || name === 'claude-code');
  for (const event of EVENTS) {
    const { configs, target } = await renderEvent(t, name, event);
    const entries = configs[0] as unknown as Record<string, Group[]>;
    assert.deepEqual(Object.keys(entries), [expected.nativeEvents[event]], `${name} ${event}`);
    const result = await shell(entries[expected.nativeEvents[event]][0].hooks[0].command, JSON.stringify({ ...expected.events[event].stdin, cwd: target }), target);
    assert.equal(result.code, 0, `${name} ${event}`);
    const seen = JSON.parse(await readFile(path.join(target, 'seen.json'), 'utf8')) as { event: string; reason: string; sessionId: string };
    assert.deepEqual({ event: seen.event, reason: seen.reason, sessionId: seen.sessionId }, { event, reason: expected.events[event].reason, sessionId: expected.events[event].stdin.session_id }, `${name} ${event}`);
  }
});

test('compact.before and the other new events reject every effect but observe, on every client', async () => {
  for (const name of ['claude-code', 'codex', 'opencode']) {
    const profile = (await loadHarness(name)).hookProfile;
    for (const event of EVENTS) for (const effect of ['deny', 'add-context', 'continue-turn'] as const) {
      const result = new StrictCompatibility().check(definition(event, [effect]), profile);
      assert.equal(result.status, 'unsupported', `${name} ${event}/${effect}`);
    }
  }
});

test('opencode: session.end fails planning with a named reason; compact.* is observe-only and supported', async t => {
  const harness = await loadHarness('opencode');
  const f = await fixture(t);
  await writeEntity(f.source, 'hook', 'sc', { events: [{ name: 'session.end' }], effects: ['observe'], selector: { kind: 'all' } });
  const selected = select(await loadSource(f.source), ['hook:sc']);
  assert.throws(() => render(selected, harness, f.target, createProjectorRegistry()), /event session\.end is not supported \(supported: .*compact\.after, compact\.before/);
  for (const event of ['compact.before', 'compact.after'] as const) assert.deepEqual(new StrictCompatibility().check(definition(event, ['observe']), harness.hookProfile), { status: 'supported' }, event);
});

interface StreamEvent { type: string; data: { sessionID: string; reason?: string } }
interface OpenCodeFixture { stream: StreamEvent[]; expected: Record<'compact.before' | 'compact.after', { sessionId: string; reason?: string }[]> }
for (const event of ['compact.before', 'compact.after'] as const) test(`opencode: ${event} observes the compaction events and hands only its own to the runner`, async t => {
  const expected = JSON.parse(await readFile(new URL('../../../tests/fixtures/hooks/opencode-v2.session-compact.json', import.meta.url), 'utf8')) as OpenCodeFixture;
  const { target } = await renderEvent(t, 'opencode', event);
  const module = path.join(target, '.opencode/plugins/sc.mjs');
  await writeFile(module, await readFile(path.join(target, '.opencode/plugins/sc.ts'), 'utf8'));
  const plugin = (await import(pathToFileURL(module).href) as { default: { setup(ctx: { event: { subscribe(options: { signal: AbortSignal }): AsyncIterable<StreamEvent> } }): void } }).default;
  let finished!: () => void;
  const done = new Promise<void>(resolve => { finished = resolve; });
  plugin.setup({ event: { subscribe: () => (async function* () { try { yield* expected.stream; } finally { finished(); } })() } });
  await done;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const seen = await readFile(path.join(target, 'seen.json'), 'utf8').catch(() => '');
    if (seen) break;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  const seen = JSON.parse(await readFile(path.join(target, 'seen.json'), 'utf8')) as { event: string; reason?: string; sessionId: string };
  assert.deepEqual({ event: seen.event, sessionId: seen.sessionId, ...(seen.reason === undefined ? {} : { reason: seen.reason }) }, { event, ...expected.expected[event][0] });
});
