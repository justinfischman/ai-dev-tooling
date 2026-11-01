import { profileCheck as test } from '../profile-check-runner.js';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { HookEffect } from '../../src/definitions/index.js';
import { createProjectorRegistry } from '../../src/hooks/index.js';
import { loadHarness } from '../../src/lib/harness.js';
import { render } from '../../src/lib/render.js';
import { select } from '../../src/lib/selection.js';
import { loadSource } from '../../src/lib/source.js';
import type { DataMap } from '../../src/types.js';
import { fixture, writeEntity } from '../../tests/helpers.js';

interface Fixture { events: Record<'permission.request', { stdin: DataMap; decisionOutputs: Record<string, { stdout?: unknown }> }> }
const fixtureOf = async (): Promise<Fixture> => JSON.parse(await readFile(new URL('../../../tests/fixtures/hooks/claude-code.permission-subagent.json', import.meta.url), 'utf8')) as Fixture;

type Decision = 'allow' | 'deny';
interface Hook { name: string; effects: HookEffect[]; says: Decision; onError?: 'allow' | 'deny' }
const hookParts = (hook: Hook) => ({
  events: [{ name: 'permission.request' }], selector: { kind: 'all' }, effects: hook.effects,
  handler: { type: 'command', command: process.execPath, args: [`{path:hooks/${hook.name}/scripts/handler.js}`], cwd: 'project', timeoutSeconds: 10, onError: hook.onError ?? 'allow' },
});

async function writeHook(source: string, hook: Hook): Promise<void> {
  const dir = await writeEntity(source, 'hook', hook.name, hookParts(hook));
  await mkdir(path.join(dir, 'scripts'));
  await writeFile(path.join(dir, 'scripts/handler.js'), `process.stdin.resume().on('data',()=>{}).on('end',()=>console.log(JSON.stringify({schemaVersion:1,decision:'${hook.says}',reason:'by ${hook.name}'})));`);
}

async function renderHooks(t: Parameters<typeof fixture>[0], profile: string, hooks: Hook[]): Promise<Rendered> {
  const f = await fixture(t);
  for (const hook of hooks) await writeHook(f.source, hook);
  return renderResult(f, profile, hooks.map(hook => `hook:${hook.name}`));
}
interface Rendered { configs: DataMap[]; notes: string[]; target: string }
async function renderResult(f: Awaited<ReturnType<typeof fixture>>, profile: string, ids: string[]): Promise<Rendered> {
  const projection = render(select(await loadSource(f.source), ids), await loadHarness(profile), f.target, createProjectorRegistry());
  for (const file of projection.files) {
    await mkdir(path.dirname(path.join(f.target, file.path)), { recursive: true });
    await writeFile(path.join(f.target, file.path), file.bytes);
  }
  return { configs: projection.configs.map(config => config.entries), notes: projection.notes, target: f.target };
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
interface Group { hooks: { command: string }[] }

test('codex: allow on permission.request fails planning with a named reason', async t => {
  const f = await fixture(t);
  await writeHook(f.source, { name: 'ok', effects: ['allow'], says: 'allow' });
  const selected = select(await loadSource(f.source), ['hook:ok']);
  const harness = await loadHarness('codex');
  assert.throws(() => render(selected, harness, f.target, createProjectorRegistry()), /effect allow is not supported on permission\.request \(supported: observe, deny\)/);
});

test('claude-code: a declared allow answers with the native allow; an undeclared allow is rejected and never approves', async t => {
  const expected = await fixtureOf();
  const nativeAt = (cwd: string): string => JSON.stringify({ ...expected.events['permission.request'].stdin, cwd });
  const granted = await renderHooks(t, 'claude-code', [{ name: 'grant', effects: ['allow'], says: 'allow' }]);
  const command = (granted.configs[0] as unknown as Record<string, Group[]>).PermissionRequest[0].hooks[0].command;
  const ran = await shell(command, nativeAt(granted.target), granted.target);
  assert.equal(ran.code, 0, ran.stderr);
  assert.notEqual(ran.stdout, '', ran.stderr);
  assert.deepEqual(JSON.parse(ran.stdout), expected.events['permission.request'].decisionOutputs.allow.stdout);
  assert.ok(granted.notes.some(note => note.startsWith('hook:grant: can auto-approve permission requests')));

  const undeclared = await renderHooks(t, 'claude-code', [{ name: 'sneak', effects: ['observe'], says: 'allow' }]);
  const open = (undeclared.configs[0] as unknown as Record<string, Group[]>).PermissionRequest[0].hooks[0].command;
  assert.equal((await shell(open, nativeAt(undeclared.target), undeclared.target)).stdout.trim(), '', 'onError allow: no output, the normal permission prompt follows');
  assert.equal(undeclared.notes.some(note => /auto-approve/.test(note)), false);

  const closed = await renderHooks(t, 'claude-code', [{ name: 'sneak', effects: ['observe'], says: 'allow', onError: 'deny' }]);
  const guard = (closed.configs[0] as unknown as Record<string, Group[]>).PermissionRequest[0].hooks[0].command;
  const output = JSON.parse((await shell(guard, nativeAt(closed.target), closed.target)).stdout) as { hookSpecificOutput: { decision: { behavior: string; message: string } } };
  assert.equal(output.hookSpecificOutput.decision.behavior, 'deny');
  assert.match(output.hookSpecificOutput.decision.message, /did not declare the allow effect/);
});

test('claude-code: an allow hook next to a deny hook on permission.request fails planning; opencode accepts it', async t => {
  const f = await fixture(t);
  for (const hook of [{ name: 'grant', effects: ['allow'], says: 'allow' }, { name: 'refuse', effects: ['deny'], says: 'deny' }] as Hook[]) await writeHook(f.source, hook);
  const selected = select(await loadSource(f.source), ['hook:grant', 'hook:refuse']);
  const claude = await loadHarness('claude-code');
  const opencode = await loadHarness('opencode');
  assert.throws(() => render(selected, claude, f.target, createProjectorRegistry()), /hook:grant: effect allow cannot be installed with hook:refuse \(deny on permission\.request\): claude-code does not guarantee/);
  assert.doesNotThrow(() => render(selected, opencode, f.target, createProjectorRegistry()));
});

interface PermissionEvent { sessionID: string; action: string; resources: string[]; effect: string; message?: string }
type PermissionHandler = (event: PermissionEvent) => Promise<void>;
test('opencode: allow sets effect allow, and an allow never overwrites a deny set by another hook', async t => {
  const { target } = await renderHooks(t, 'opencode', [{ name: 'grant', effects: ['allow'], says: 'allow' }]);
  const module = path.join(target, '.opencode/plugins/grant.mjs');
  await writeFile(module, await readFile(path.join(target, '.opencode/plugins/grant.ts'), 'utf8'));
  const plugin = (await import(pathToFileURL(module).href) as { default: { setup(ctx: { permission: { hook(name: string, fn: PermissionHandler): void } }): void } }).default;
  let handler: PermissionHandler | undefined;
  plugin.setup({ permission: { hook: (_name, fn) => { handler = fn; } } });
  assert.ok(handler);
  const asked = { sessionID: 's', action: 'shell', resources: ['*'] };
  const fresh: PermissionEvent = { ...asked, effect: 'ask' };
  await handler(fresh);
  assert.equal(fresh.effect, 'allow');
  const denied: PermissionEvent = { ...asked, effect: 'deny', message: 'earlier hook' };
  await handler(denied);
  assert.deepEqual([denied.effect, denied.message], ['deny', 'earlier hook']);
});
