import { profileCheck as test } from '../profile-check-runner.js';
import assert from 'node:assert/strict';
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { HookEffect, HookEventName } from '../../src/definitions/index.js';
import { createProjectorRegistry } from '../../src/hooks/index.js';
import { loadHarness } from '../../src/lib/harness.js';
import { render } from '../../src/lib/render.js';
import { select } from '../../src/lib/selection.js';
import { loadSource } from '../../src/lib/source.js';
import type { DataMap } from '../../src/types.js';
import { fixture, writeEntity } from '../../tests/helpers.js';

/** Regression tests for the OpenCode 2.1.0 capture gaps; native events come from real captured payloads. */
interface NativeToolEvent { tool: string; sessionID: string; agent: string; id: string; input: Record<string, unknown>; status?: string; result?: unknown; error?: unknown }
interface PromptEvent { sessionID: string; prompt: { text: string; files: unknown[] } }
interface Seen { event: string; sessionId?: string; agent?: string; cwd: string; projectRoot: string; tool?: { name: string; callId?: string; wrapper?: string }; processCwd: string }
type ToolHandler = (event: NativeToolEvent) => Promise<void>;
interface Ctx {
  location: { directory: string };
  tool: { hook(name: string, fn: ToolHandler): void };
  session: { hook(name: string, fn: (event: PromptEvent) => Promise<void>): void };
}
interface Plugin { setup(ctx: Ctx): void }
interface Installed { plugin: Plugin; project: string; seen(): Promise<Seen[]> }

const native = async <T>(name: string): Promise<T> => JSON.parse(await readFile(new URL(`../../../tests/fixtures/envelopes/opencode/${name}.json`, import.meta.url), 'utf8')) as T;

let counter = 0;
async function install(t: Parameters<typeof fixture>[0], event: HookEventName, effects: HookEffect[], reply: string, selector: DataMap = { kind: 'all' }): Promise<Installed> {
  const f = await fixture(t);
  const log = path.join(f.root, 'seen.jsonl');
  const dir = await writeEntity(f.source, 'hook', 'gap', {
    events: [{ name: event }], selector, effects,
    handler: { type: 'command', command: process.execPath, args: ['{path:hooks/gap/scripts/handler.js}'], cwd: 'project', timeoutSeconds: 10, onError: 'allow' },
  });
  await mkdir(path.join(dir, 'scripts'));
  await writeFile(path.join(dir, 'scripts/handler.js'), `const fs=require('node:fs');let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const e=JSON.parse(s);fs.appendFileSync(${JSON.stringify(log)},JSON.stringify({event:e.event,sessionId:e.sessionId,agent:e.agent,cwd:e.cwd,projectRoot:e.projectRoot,tool:e.tool,processCwd:process.cwd()})+'\\n');console.log(${JSON.stringify(reply)})});`);
  await mkdir(f.target, { recursive: true });
  const projection = render(select(await loadSource(f.source), ['hook:gap']), await loadHarness('opencode'), f.target, createProjectorRegistry());
  for (const file of projection.files) {
    await mkdir(path.dirname(path.join(f.target, file.path)), { recursive: true });
    await writeFile(path.join(f.target, file.path), file.bytes);
  }
  const module = path.join(f.target, '.opencode/plugins/gap.mjs');
  await writeFile(module, await readFile(path.join(f.target, '.opencode/plugins/gap.ts'), 'utf8'));
  const plugin = (await import(`${pathToFileURL(module).href}?${counter++}`) as { default: Plugin }).default;
  const seen = async (): Promise<Seen[]> => (await readFile(log, 'utf8').catch(() => '')).split('\n').filter(Boolean).map(line => JSON.parse(line) as Seen);
  return { plugin, project: f.target, seen };
}

/** A fake ctx collecting handlers per native event name; `directory` is what OpenCode reports for the project. */
function context(directory: string): { ctx: Ctx; tools: Map<string, ToolHandler[]>; prompt: ((event: PromptEvent) => Promise<void>)[] } {
  const tools = new Map<string, ToolHandler[]>();
  const prompt: ((event: PromptEvent) => Promise<void>)[] = [];
  const ctx: Ctx = {
    location: { directory },
    tool: { hook: (name, fn) => { tools.set(name, [...(tools.get(name) ?? []), fn]); } },
    session: { hook: (name, fn) => { assert.equal(name, 'prompt'); prompt.push(fn); } },
  };
  return { ctx, tools, prompt };
}
const fire = async (handlers: ToolHandler[] | undefined, event: NativeToolEvent): Promise<void> => { for (const handler of handlers ?? []) await handler(event); };

test('opencode: session.start installs, adds context once per session on its first prompt and documents nothing else', async t => {
  const reply = '{"schemaVersion":1,"additionalContext":"CONTEXT-ONCE"}';
  const { plugin, project, seen } = await install(t, 'session.start', ['add-context'], reply);
  const { ctx, prompt } = context(project);
  plugin.setup(ctx);
  assert.equal(prompt.length, 1);
  const fixtureEvent = await native<PromptEvent>('session-prompt-hook');
  const first = structuredClone(fixtureEvent);
  const second = structuredClone(fixtureEvent);
  const other = { ...structuredClone(fixtureEvent), sessionID: 'other-session' };
  await prompt[0](first);
  await prompt[0](second);
  await prompt[0](other);
  assert.equal(first.prompt.text, `${fixtureEvent.prompt.text}\n\nCONTEXT-ONCE`);
  assert.equal(second.prompt.text, fixtureEvent.prompt.text);
  assert.match(other.prompt.text, /CONTEXT-ONCE$/);
  const calls = await seen();
  assert.deepEqual(calls.map(call => [call.event, call.sessionId]), [['session.start', fixtureEvent.sessionID], ['session.start', 'other-session']]);
});

test('opencode: $tools.write selects the write tool as well as edit', async t => {
  const { plugin, project, seen } = await install(t, 'tool.before', ['observe'], '{"schemaVersion":1}', { kind: 'tools', tools: ['$tools.write'] });
  const source = await readFile(path.join(project, '.opencode/plugins/gap.ts'), 'utf8');
  assert.match(source, /const matcherNames = \["write","edit"\]/);
  const { ctx, tools } = context(project);
  plugin.setup(ctx);
  await fire(tools.get('execute.before'), await native<NativeToolEvent>('tool-before-write'));
  assert.deepEqual((await seen()).map(call => call.tool?.name), ['write']);
});

test('opencode: the native call id, the agent and the project directory reach the canonical envelope', async t => {
  const { plugin, project, seen } = await install(t, 'tool.before', ['observe'], '{"schemaVersion":1}');
  const { ctx, tools } = context(project);
  plugin.setup(ctx);
  const event = await native<NativeToolEvent>('tool-before-write');
  await fire(tools.get('execute.before'), event);
  const [call] = await seen();
  const real = await realpath(project);
  assert.equal(call.tool?.callId, event.id);
  assert.equal(call.agent, event.agent);
  assert.equal(call.cwd, project);
  assert.equal(call.projectRoot, project);
  assert.equal(await realpath(call.processCwd), real, 'cwd: project runs the handler in the project directory, not the plugin process directory');
  assert.notEqual(await realpath(process.cwd()), real);
});

for (const phase of ['tool.before', 'tool.after'] as const) test(`opencode: ${phase} marks the inner call of a code-mode execute wrapper that shares its call id`, async t => {
  const { plugin, project, seen } = await install(t, phase, ['observe'], '{"schemaVersion":1}');
  const { ctx, tools } = context(project);
  plugin.setup(ctx);
  const before = [await native<NativeToolEvent>('tool-before-execute-codemode'), await native<NativeToolEvent>('tool-before-capstub_echo_big')];
  const after = [await native<NativeToolEvent>('tool-after-capstub_echo_big'), await native<NativeToolEvent>('tool-after-execute-codemode')];
  assert.equal(before[0].id, before[1].id);
  const name = phase === 'tool.before' ? 'execute.before' : 'execute.after';
  // OpenCode order: the wrapper's before, the inner before, the inner after, the wrapper's after.
  for (const event of before) await fire(tools.get('execute.before'), event);
  if (phase === 'tool.after') for (const event of after) await fire(tools.get(name), event);
  const calls = (await seen()).map(call => call.tool);
  assert.deepEqual(calls.map(call => [call?.name, call?.callId === before[0].id, call?.wrapper]), phase === 'tool.before'
    ? [['discover_tools', true, undefined], ['mcp.capstub.echo_big', true, 'execute']]
    : [['mcp.capstub.echo_big', true, 'execute'], ['discover_tools', true, undefined]]);
});

test('opencode: handler output without schemaVersion stays allowed but is reported on stderr', async t => {
  const { plugin, project } = await install(t, 'tool.before', ['observe'], '{"decision":"allow"}');
  const { ctx, tools } = context(project);
  plugin.setup(ctx);
  const written: string[] = [];
  const original = process.stderr.write.bind(process.stderr);
  process.stderr.write = ((chunk: string | Uint8Array): boolean => { written.push(String(chunk)); return true; }) as typeof process.stderr.write;
  try {
    await fire(tools.get('execute.before'), await native<NativeToolEvent>('tool-before-write'));
  } finally {
    process.stderr.write = original;
  }
  assert.match(written.join(''), /\[ai-dev-tooling gap\].*handler output needs schemaVersion 1/s);
});
