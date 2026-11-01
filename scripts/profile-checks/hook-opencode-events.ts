import { profileCheck as test } from '../profile-check-runner.js';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createProjectorRegistry } from '../../src/hooks/index.js';
import { loadHarness } from '../../src/lib/harness.js';
import { render } from '../../src/lib/render.js';
import { select } from '../../src/lib/selection.js';
import { loadSource } from '../../src/lib/source.js';
import { fixture, writeEntity } from '../../tests/helpers.js';

type Observed = 'turn.end' | 'subagent.start' | 'subagent.stop';
interface StreamEvent { type: string; data: { sessionID: string; parentID?: string; agent?: string } }
interface SessionEventsFixture { stream: StreamEvent[]; expected: Record<Observed, { sessionId: string; agentType?: string }[]> }
const fixtureOf = async (): Promise<SessionEventsFixture> => JSON.parse(await readFile(new URL('../../../tests/fixtures/hooks/opencode-v2.session-events.json', import.meta.url), 'utf8')) as SessionEventsFixture;

interface Plugin { setup(ctx: { event: { subscribe(options: { signal: AbortSignal }): AsyncIterable<StreamEvent> } }): void }

for (const event of ['turn.end', 'subagent.start', 'subagent.stop'] as const) test(`opencode: ${event} observes the event stream and hands only its own events to the runner`, async t => {
  const expected = await fixtureOf();
  const f = await fixture(t);
  const log = path.join(f.target, 'seen.jsonl');
  const dir = await writeEntity(f.source, 'hook', 'obs', {
    events: [{ name: event }], selector: { kind: 'all' }, effects: ['observe'],
    handler: { type: 'command', command: process.execPath, args: ['{path:hooks/obs/scripts/handler.js}'], cwd: 'project', timeoutSeconds: 10, onError: 'allow' },
  });
  await mkdir(path.join(dir, 'scripts'));
  await writeFile(path.join(dir, 'scripts/handler.js'), `const fs=require('node:fs');let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const e=JSON.parse(s);fs.appendFileSync(${JSON.stringify(log)},JSON.stringify({event:e.event,sessionId:e.sessionId,agentType:e.agentType})+'\\n');console.log('{"schemaVersion":1}')});`);
  const projection = render(select(await loadSource(f.source), ['hook:obs']), await loadHarness('opencode'), f.target, createProjectorRegistry());
  for (const file of projection.files) {
    await mkdir(path.dirname(path.join(f.target, file.path)), { recursive: true });
    await writeFile(path.join(f.target, file.path), file.bytes);
  }
  const module = path.join(f.target, '.opencode/plugins/obs.mjs');
  await writeFile(module, await readFile(path.join(f.target, '.opencode/plugins/obs.ts'), 'utf8'));
  const plugin = (await import(pathToFileURL(module).href) as { default: Plugin }).default;
  let finished!: () => void;
  const done = new Promise<void>(resolve => { finished = resolve; });
  plugin.setup({ event: { subscribe: () => (async function* () { try { yield* expected.stream; } finally { finished(); } })() } });
  await done;
  await new Promise(resolve => setImmediate(resolve));
  const lines = (await readFile(log, 'utf8').catch(() => '')).split('\n').filter(Boolean).map(line => JSON.parse(line) as { event: string; sessionId: string; agentType?: string });
  assert.deepEqual(lines.map(({ event: name, ...rest }) => ({ name, ...rest })), expected.expected[event].map(entry => ({ name: event, ...entry })));
});
