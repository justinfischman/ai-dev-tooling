import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { copyFile, mkdir, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createHookRunner } from '../src/runtime/compose.js';
import { DecisionParser } from '../src/runtime/decision-parser.js';
import { InputMapper } from '../src/runtime/input-mapper.js';
import { parseRunnerConfig } from '../src/runtime/runner-config.js';
import { SpawnProcessHost, type ProcessHost } from '../src/runtime/process-host.js';
import type { Envelope, ProcessResult, ProcessSpec, RunnerConfig, RunnerEnvironment } from '../src/runtime/types.js';
import { fixture } from './helpers.js';

/** Invented-client mapping: native names differ from the canonical ones on purpose. */
const config = (change: Partial<RunnerConfig> = {}): RunnerConfig => ({
  schemaVersion: 1, hookId: 'hook:guard', event: 'tool.before', harness: 'synthetic',
  handler: { command: 'node', args: ['guard.js'], cwd: 'project', timeoutSeconds: 5, onError: 'allow' },
  input: { sessionId: 'sess', cwd: 'where', 'tool.nativeName': 'tool.id', 'tool.input': 'tool.args' },
  output: {
    deny: { exitCode: 0, stdout: { verdict: 'no', why: '$reason' } },
    'rewrite-input': { stdout: { verdict: 'edit', args: '$updatedInput' } },
  },
  tools: {
    names: { CmdRun: 'shell' }, mcp: 'ext::{server}::{operation}',
    io: { shell: {
      input: { command: { paths: ['command'], required: true } },
      result: { output: { paths: ['out.text', 'copy.0'], required: true }, exitCode: { paths: ['out.exit'], required: false } },
    } },
  },
  effects: [], maxInputBytes: 1024 * 1024, ...change,
});
const environment: RunnerEnvironment = { cwd: '/work', packageRoot: '/res', env: { PATH: '/bin' } };
const native = JSON.stringify({ sess: 's1', where: '/work/sub', tool: { id: 'CmdRun', args: { command: 'ls' } }, extra: 1 });
const ok = (over: Partial<ProcessResult> = {}): ProcessResult => ({ exitCode: 0, stdout: '', stderr: '', timedOut: false, stdoutTruncated: false, ...over });

class FakeHost implements ProcessHost {
  readonly specs: ProcessSpec[] = [];
  constructor(private readonly result: ProcessResult) {}
  async run(spec: ProcessSpec): Promise<ProcessResult> { this.specs.push(spec); return this.result; }
}
const run = (cfg: RunnerConfig, result: ProcessResult, stdin = native) => {
  const host = new FakeHost(result);
  return createHookRunner(cfg, environment, host).run(stdin).then(output => ({ output, host }));
};
const json = (value: unknown): string => JSON.stringify({ schemaVersion: 1, ...(value as object) });

test('InputMapper builds the canonical envelope from mapping data and keeps the native payload', () => {
  const envelope = new InputMapper(config(), environment).map(native);
  assert.equal(envelope.schemaVersion, 2);
  assert.equal(envelope.hookId, 'hook:guard');
  assert.equal(envelope.harness, 'synthetic');
  assert.equal(envelope.sessionId, 's1');
  assert.equal(envelope.cwd, '/work/sub');
  assert.equal(envelope.projectRoot, '/work/sub');
  assert.deepEqual(envelope.tool, { name: 'shell', nativeName: 'CmdRun', input: { command: 'ls' }, native: { input: { command: 'ls' } } });
  assert.deepEqual(envelope.native, JSON.parse(native));
  assert.equal(envelope.truncated, undefined);
  assert.equal('prompt' in envelope, false);
  const bare = new InputMapper(config({ input: {} }), { ...environment, env: { HOOK_PROJECT_ROOT: '/proj' } }).map('{}');
  assert.deepEqual([bare.cwd, bare.projectRoot, 'tool' in bare, 'sessionId' in bare], ['/work', '/proj', false, false]);
  assert.throws(() => new InputMapper(config(), environment).map('nope'), /not valid JSON/);
  assert.throws(() => new InputMapper(config(), environment).map('[]'), /not a JSON object/);
});

test('InputMapper truncates oversize input and flags it', () => {
  const big = JSON.stringify({ sess: 's', tool: { id: 'CmdRun', args: { command: 'x'.repeat(4000) } } });
  const mapper = new InputMapper(config({ maxInputBytes: 2048 }), environment);
  const slim: Envelope = mapper.map(big);
  assert.equal(slim.truncated, true);
  assert.equal(slim.native, null);
  assert.deepEqual(slim.tool, { name: 'shell', nativeName: 'CmdRun' });
  const mid = new InputMapper(config({ maxInputBytes: 5000 }), environment).map(big);
  assert.equal(mid.truncated, true);
  assert.deepEqual(mid.tool?.input, { command: 'x'.repeat(4000) });
  assert.equal(mid.tool?.native, undefined);
});

test('runner passes the envelope on stdin, sets env and cwd, and allows with no output on an empty result', async () => {
  const { output, host } = await run(config(), ok());
  assert.deepEqual(output, { exitCode: 0, stdout: '', stderr: '' });
  const [spec] = host.specs;
  assert.equal(spec.command, 'node');
  assert.deepEqual(spec.args, ['guard.js']);
  assert.equal(spec.cwd, '/work/sub');
  assert.equal(spec.env.HOOK_ID, 'hook:guard');
  assert.equal(spec.env.HOOK_PROJECT_ROOT, '/work/sub');
  assert.equal(spec.env.PATH, '/bin');
  assert.equal(spec.timeoutMs, 5000);
  assert.equal((JSON.parse(spec.stdin) as Envelope).schemaVersion, 2);
  const pkg = await run(config({ handler: { ...config().handler, cwd: 'package' } }), ok());
  assert.equal(pkg.host.specs[0].cwd, '/res');
});

test('exit 2 denies with stderr; JSON deny and rewrite go through the output mapping', async () => {
  assert.deepEqual((await run(config({ output: {} }), ok({ exitCode: 2, stderr: 'nope\n' }))).output, { exitCode: 2, stdout: '', stderr: 'nope\n' });
  const exit2 = (await run(config(), ok({ exitCode: 2, stderr: 'nope' }))).output;
  assert.deepEqual([exit2.exitCode, JSON.parse(exit2.stdout)], [0, { verdict: 'no', why: 'nope' }]);
  const deny = (await run(config(), ok({ stdout: json({ decision: 'deny', reason: 'policy' }) }))).output;
  assert.deepEqual(JSON.parse(deny.stdout), { verdict: 'no', why: 'policy' });
  const bare = (await run(config(), ok({ stdout: json({ decision: 'deny' }) }))).output;
  assert.deepEqual(JSON.parse(bare.stdout), { verdict: 'no', why: 'blocked by hook' });
  const rewrite = (await run(config(), ok({ stdout: json({ decision: 'allow', updatedInput: { command: 'ls -a' } }) }))).output;
  assert.deepEqual(JSON.parse(rewrite.stdout), { verdict: 'edit', args: { command: 'ls -a' } });
  assert.equal(rewrite.stderr, '');
  assert.deepEqual((await run(config(), ok({ stdout: json({ decision: 'allow' }) }))).output, { exitCode: 0, stdout: '', stderr: '' });
});

test('output fields the client mapping does not carry are dropped with a diagnostic', async () => {
  const none = (await run(config({ output: {} }), ok({ stdout: json({ updatedInput: { a: 1 } }) }))).output;
  assert.deepEqual([none.exitCode, none.stdout], [0, '']);
  assert.match(none.stderr, /updatedInput.*no input-rewrite mapping; dropped/);
  const extra = (await run(config(), ok({ stdout: json({ decision: 'deny', additionalContext: 'ctx' }) }))).output;
  assert.match(extra.stderr, /additionalContext but this client mapping does not carry it; dropped/);
  const text = (await run(config({ output: { deny: { exitCode: 2, stderr: 'denied: {reason}' } } }), ok({ stdout: json({ decision: 'deny', reason: 'r' }) }))).output;
  assert.deepEqual([text.exitCode, text.stderr], [2, 'denied: r\n']);
});

test('handler errors follow onError: allow logs a diagnostic, deny converts to a deny', async () => {
  const failures: ProcessResult[] = [
    ok({ exitCode: 1 }), ok({ exitCode: null, timedOut: true }), ok({ exitCode: null, spawnError: 'ENOENT' }),
    ok({ stdout: 'not json' }), ok({ stdout: '[]' }), ok({ stdout: '{"decision":"allow"}' }), ok({ stdout: json({ decision: 'maybe' }) }),
    ok({ stdout: json({ updatedInput: 'str' }) }), ok({ stdout: json({ reason: 5 }) }), ok({ stdoutTruncated: true, stdout: 'x' }),
  ];
  for (const failure of failures) {
    const open = (await run(config(), failure)).output;
    assert.deepEqual([open.exitCode, open.stdout], [0, ''], JSON.stringify(failure));
    assert.match(open.stderr, /hook error \(allowed\)/);
    const closed = (await run(config({ handler: { ...config().handler, onError: 'deny' } }), failure)).output;
    assert.match(closed.stdout, /hook error:/, JSON.stringify(failure));
  }
  const bad = await run(config({ handler: { ...config().handler, onError: 'deny' } }), ok(), 'garbage');
  assert.match(bad.output.stdout, /native payload is not valid JSON/);
  assert.equal(bad.host.specs.length, 0);
});

test('parseRunnerConfig accepts a valid file and names every invalid field', () => {
  const valid = JSON.stringify(config());
  assert.equal(parseRunnerConfig(valid).hookId, 'hook:guard');
  assert.equal(parseRunnerConfig(JSON.stringify({ ...config(), maxInputBytes: undefined })).maxInputBytes, 1024 * 1024);
  const bad = (change: object, pattern: RegExp): void => assert.throws(() => parseRunnerConfig(JSON.stringify({ ...config(), ...change })), pattern);
  assert.throws(() => parseRunnerConfig('{'), /not valid JSON/);
  assert.throws(() => parseRunnerConfig('[]'), /expected an object/);
  bad({ schemaVersion: 2 }, /schemaVersion/);
  bad({ hookId: '' }, /hookId/);
  bad({ handler: { ...config().handler, cwd: 'x' } }, /handler\.cwd/);
  bad({ handler: { ...config().handler, onError: 'x' } }, /onError/);
  bad({ handler: { ...config().handler, timeoutSeconds: 0 } }, /timeoutSeconds/);
  bad({ handler: { ...config().handler, args: [1] } }, /args/);
  bad({ input: { evil: 'x' } }, /input\.evil: not a mappable envelope field/);
  bad({ input: { sessionId: '' } }, /input\.sessionId/);
  bad({ output: { wat: {} } }, /output\.wat: unknown action/);
  bad({ output: { deny: { exitCode: 300 } } }, /exitCode/);
  bad({ output: { deny: { extra: 1 } } }, /output\.deny\.extra: unknown field/);
  bad({ maxInputBytes: 10 }, /maxInputBytes/);
});

test('DecisionParser maps exit codes and canonical JSON', () => {
  const parser = new DecisionParser();
  assert.deepEqual(parser.parse(ok({ exitCode: 2, stderr: '' })), { kind: 'decision', decision: { decision: 'deny', reason: 'blocked by hook' } });
  assert.deepEqual(parser.parse(ok({ stdout: json({ decision: 'allow', systemMessage: 'm', updatedOutput: [1] }) })), { kind: 'decision', decision: { decision: 'allow', systemMessage: 'm', updatedOutput: [1] } });
  assert.deepEqual(parser.parse(ok({ stdout: json({ continueTurn: true, reason: 'go on' }) })), { kind: 'decision', decision: { continueTurn: true, reason: 'go on' } });
  for (const body of [{ continueTurn: true }, { continueTurn: true, reason: '  ' }]) assert.deepEqual(parser.parse(ok({ stdout: json(body) })), { kind: 'error', message: 'continueTurn needs a non-empty reason (the continuation text)' });
  assert.deepEqual(parser.parse(ok({ stdout: json({ continueTurn: false }) })), { kind: 'decision', decision: { continueTurn: false } });
  assert.deepEqual(parser.parse(ok({ stdout: json({ continueTurn: 'yes' }) })), { kind: 'error', message: 'continueTurn must be a boolean' });
});

test('end to end: the compiled runner runs a real handler script from a copied runtime directory', async t => {
  const f = await fixture(t);
  const runtime = new URL('../../dist/src/runtime/', import.meta.url).pathname;
  const runnerDir = path.join(f.root, 'res', 'runner');
  await mkdir(runnerDir, { recursive: true });
  for (const name of await readdir(runtime)) if (name.endsWith('.js') || name === 'package.json') await copyFile(path.join(runtime, name), path.join(runnerDir, name));
  const handler = path.join(f.root, 'handler.js');
  await writeFile(handler, `let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const e=JSON.parse(s);
    if (e.tool && e.tool.input.command === 'rm') { console.log(JSON.stringify({schemaVersion:1,decision:'deny',reason:'no rm for '+process.env.HOOK_ID})); }
    else if (e.tool.input.command === 'boom') process.exit(7);
    else console.log(JSON.stringify({schemaVersion:1,decision:'allow',updatedInput:{command:e.tool.input.command+' -v'}}));});`);
  await writeFile(path.join(runnerDir, 'hook.json'), JSON.stringify(config({ handler: { command: process.execPath, args: [handler], cwd: 'project', timeoutSeconds: 10, onError: 'deny' } })));
  const invoke = (payload: unknown): Promise<{ code: number | null; stdout: string; stderr: string }> => new Promise(resolve => {
    const child = spawn(process.execPath, [path.join(runnerDir, 'run.js')], { cwd: f.root });
    let stdout = ''; let stderr = '';
    child.stdout.on('data', (d: Buffer) => { stdout += d.toString(); });
    child.stderr.on('data', (d: Buffer) => { stderr += d.toString(); });
    child.on('close', code => resolve({ code, stdout, stderr }));
    child.stdin.end(JSON.stringify(payload));
  });
  const call = (command: string) => invoke({ sess: 's', tool: { id: 'CmdRun', args: { command } } });
  const denied = await call('rm');
  assert.equal(denied.code, 0);
  assert.deepEqual(JSON.parse(denied.stdout), { verdict: 'no', why: 'no rm for hook:guard' });
  assert.deepEqual(JSON.parse((await call('ls')).stdout), { verdict: 'edit', args: { command: 'ls -v' } });
  assert.match(JSON.parse((await call('boom')).stdout).why as string, /handler exited with code 7/);
  await writeFile(path.join(runnerDir, 'hook.json'), '{');
  const broken = await call('ls');
  assert.equal(broken.code, 1);
  assert.match(broken.stderr, /hook runner failed: hook\.json: not valid JSON/);
});

test('SpawnProcessHost enforces timeout and output bounds without a shell', async () => {
  const host = new SpawnProcessHost();
  const base = { cwd: process.cwd(), env: process.env, stdin: '', maxStdoutBytes: 100, maxStderrBytes: 100 };
  const slow = await host.run({ ...base, command: process.execPath, args: ['-e', 'setTimeout(()=>{},5000)'], timeoutMs: 200 });
  assert.equal(slow.timedOut, true);
  const started = Date.now();
  const orphan = await host.run({ ...base, command: 'sh', args: ['-c', 'sleep 6 & wait'], timeoutMs: 500 });
  assert.equal(orphan.timedOut, true);
  assert.ok(Date.now() - started < 2000, `timeout must bound the run, took ${Date.now() - started} ms`);
  const loud = await host.run({ ...base, command: process.execPath, args: ['-e', 'process.stdout.write("x".repeat(1000))'], timeoutMs: 5000 });
  assert.equal(loud.stdoutTruncated, true);
  assert.equal(loud.stdout.length, 100);
  const literal = await host.run({ ...base, command: process.execPath, args: ['-e', 'process.stdout.write(process.argv[1])', 'a b; $(x)'], timeoutMs: 5000 });
  assert.equal(literal.stdout, 'a b; $(x)');
  const missing = await host.run({ ...base, command: '/no/such/binary', args: [], timeoutMs: 1000 });
  assert.ok(missing.spawnError);
});

const allowing = (change: Partial<RunnerConfig> = {}): RunnerConfig => config({
  event: 'permission.request', effects: ['observe', 'allow'],
  output: { deny: { exitCode: 0, stdout: { verdict: 'no', why: '$reason' } }, allow: { exitCode: 0, stdout: { verdict: 'yes' } } }, ...change,
});

test('allow is mapped only for a hook that declared it, on permission.request', async () => {
  const granted = await run(allowing(), ok({ stdout: json({ decision: 'allow' }) }));
  assert.deepEqual(JSON.parse(granted.output.stdout), { verdict: 'yes' });
  assert.equal(granted.output.exitCode, 0);
});

test('an allow from a hook that did not declare it is a handler error and never auto-approves', async () => {
  const open = await run(allowing({ effects: ['observe'] }), ok({ stdout: json({ decision: 'allow' }) }));
  assert.equal(open.output.stdout, '');
  assert.match(open.output.stderr, /did not declare the allow effect/);
  const closed = await run(allowing({ effects: ['observe'], handler: { ...allowing().handler, onError: 'deny' } }), ok({ stdout: json({ decision: 'allow' }) }));
  assert.deepEqual(JSON.parse(closed.output.stdout), { verdict: 'no', why: 'hook error: handler returned allow but the hook did not declare the allow effect' });
});

test('a bare allow where the profile maps no allow stays a no-op', async () => {
  const result = await run(config(), ok({ stdout: json({ decision: 'allow' }) }));
  assert.deepEqual(result.output, { exitCode: 0, stdout: '', stderr: '' });
});

test('onError allow on permission.request yields no output (the normal prompt), never a native allow', async () => {
  const result = await run(allowing(), ok({ exitCode: 1 }));
  assert.deepEqual(result.output, { exitCode: 0, stdout: '', stderr: 'hook error (allowed): handler exited with code 1\n' });
});

test('deny wins over allow in the same decision when a handler returns both through exit 2', async () => {
  const result = await run(allowing(), ok({ exitCode: 2, stderr: 'no' }));
  assert.deepEqual(JSON.parse(result.output.stdout), { verdict: 'no', why: 'no' });
});

test('InputMapper names tools canonically: catalog id, MCP form, or opaque with nativeName only', () => {
  const mapper = new InputMapper(config(), environment);
  const name = (id: string): unknown => (mapper.map(JSON.stringify({ sess: 's', tool: { id, args: {} } })).tool as { name?: string }).name;
  assert.equal(name('CmdRun'), 'shell');
  assert.equal(name('ext::docs::search.v2'), 'mcp.docs.search.v2');
  assert.equal(name('Unlisted'), undefined);
  assert.equal(new InputMapper(config({ tools: undefined }), environment).map(JSON.stringify({ sess: 's', tool: { id: 'CmdRun' } })).tool?.name, undefined);
});

test('tool input, result and error are canonical; the client values stay in tool.native; an opaque tool has only native', () => {
  const after = JSON.stringify({ tool: { id: 'CmdRun', args: { command: 'ls' }, res: { out: { text: 'ok', exit: 0 }, copy: ['ok'] }, err: { message: 'bad' } } });
  const mapper = new InputMapper(config({ input: { 'tool.nativeName': 'tool.id', 'tool.input': 'tool.args', 'tool.result': 'tool.res', 'tool.error': 'tool.err' } }), environment);
  const tool = mapper.map(after).tool;
  assert.deepEqual(tool?.input, { command: 'ls' });
  assert.deepEqual(tool?.result, { output: 'ok', exitCode: 0 });
  assert.equal(tool?.error, 'bad');
  assert.deepEqual(tool?.native?.result, { out: { text: 'ok', exit: 0 }, copy: ['ok'] });
  const opaque = mapper.map(JSON.stringify({ tool: { id: 'Other', args: { q: 1 }, res: 'x' } })).tool;
  assert.deepEqual(opaque, { nativeName: 'Other', native: { input: { q: 1 }, result: 'x' } });
  const missing = mapper.map(JSON.stringify({ tool: { id: 'CmdRun', args: {}, res: { out: {} } } })).tool;
  assert.equal(missing?.input, undefined);
  assert.equal(missing?.result, undefined);
});

test('a canonical updatedOutput is rebuilt in the client shape, keeping redundant copies consistent', async () => {
  const cfg = config({
    input: { 'tool.nativeName': 'tool.id', 'tool.input': 'tool.args', 'tool.result': 'tool.res' },
    output: { 'rewrite-output': { stdout: { replace: '$updatedOutput' } } },
  });
  const stdin = JSON.stringify({ tool: { id: 'CmdRun', args: { command: 'ls' }, res: { out: { text: 'ok', exit: 0 }, copy: ['ok'], keep: true } } });
  const { output } = await run(cfg, ok({ stdout: json({ updatedOutput: { output: 'redacted' } }) }), stdin);
  assert.deepEqual(JSON.parse(output.stdout), { replace: { out: { text: 'redacted', exit: 0 }, copy: ['redacted'], keep: true } });
  const opaque = await run(cfg, ok({ stdout: json({ updatedOutput: { output: 'x' } }) }), JSON.stringify({ tool: { id: 'Other' } }));
  assert.equal(opaque.output.stdout, '');
  assert.match(opaque.output.stderr, /cannot be rewritten canonically; dropped/);
  const bad = await run(cfg, ok({ stdout: json({ updatedOutput: { nope: 'x' } }) }), stdin);
  assert.match(bad.output.stderr, /updatedOutput\.nope: not a shell result field/);
});
