import { profileCheck as test } from '../profile-check-runner.js';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { HookDefinition, HookEffect, HookOutcome } from '../../src/definitions/index.js';
import { createHookValidator, createProjectorRegistry } from '../../src/hooks/index.js';
import { StrictCompatibility } from '../../src/hooks/projection/compatibility.js';
import { loadHarness } from '../../src/lib/harness.js';
import { render } from '../../src/lib/render.js';
import { select } from '../../src/lib/selection.js';
import { loadSource } from '../../src/lib/source.js';
import { ToolTranslator } from '../../src/runtime/tool-io.js';
import type { JsonValue } from '../../src/runtime/json.js';
import type { DataMap, Projection } from '../../src/types.js';
import { fixture, writeEntity } from '../../tests/helpers.js';

const OUTCOMES: HookOutcome[] = ['success', 'failure', 'any'];
const EFFECTS: HookEffect[] = ['observe', 'rewrite-output', 'add-context'];
type Cell = { outcome: HookOutcome; effect: HookEffect };
const cells = (): Cell[] => OUTCOMES.flatMap(outcome => EFFECTS.map(effect => ({ outcome, effect })));
/** Support matrix from plans/hooks/01-capability-matrix.md plus the live checks in plans/hooks/phase0-results.md: a cell is supported only when its outcome, its effect and the pair are. */
interface Gaps { outcomes: HookOutcome[]; effects: HookEffect[]; effectOutcomes: Partial<Record<HookEffect, HookOutcome[]>> }
const unsupported: Record<string, Gaps> = {
  'claude-code': { outcomes: [], effects: [], effectOutcomes: { 'rewrite-output': ['success'] } },
  codex: { outcomes: ['failure'], effects: ['rewrite-output'], effectOutcomes: {} },
  opencode: { outcomes: [], effects: ['add-context'], effectOutcomes: { 'rewrite-output': ['success'] } },
};
const pairAllowed = (profile: string, cell: Cell): boolean => unsupported[profile].effectOutcomes[cell.effect]?.includes(cell.outcome) ?? true;
const isSupported = (profile: string, cell: Cell): boolean => !unsupported[profile].outcomes.includes(cell.outcome) && !unsupported[profile].effects.includes(cell.effect) && pairAllowed(profile, cell);
const definition = (cell: Cell): HookDefinition => ({
  schemaVersion: 1, kind: 'hook', name: 'after', description: 'After', version: '1.0.0',
  events: [{ name: 'tool.after', outcome: cell.outcome }], selector: { kind: 'tools', tools: ['$tools.shell'] }, effects: [cell.effect],
  handler: { type: 'command', command: 'node', args: ['x.js'], cwd: 'project', timeoutSeconds: 5, onError: 'allow' }, onUnsupported: 'fail',
});
interface AfterFixture { stdin: DataMap; event: ToolEvent; errorEvent: ToolEvent; decisionOutputs: Record<string, { stdout: unknown }> }
interface ToolEvent { tool: string; status: string; sessionID: string; input: Record<string, unknown>; result?: unknown; error?: unknown }
const fixtureOf = async (name: string): Promise<AfterFixture> => JSON.parse(await readFile(new URL(`../../../tests/fixtures/hooks/${name}.tool-after.json`, import.meta.url), 'utf8')) as AfterFixture;

test('tool.after allows observe, rewrite-output and add-context but not tool.before effects', () => {
  const validator = createHookValidator();
  for (const effect of EFFECTS) assert.deepEqual(validator.check(definition({ outcome: 'any', effect })), [], effect);
  assert.match(validator.check({ ...definition({ outcome: 'any', effect: 'observe' }), effects: ['deny'] }).join(';'), /deny/);
  assert.match(validator.check({ ...definition({ outcome: 'any', effect: 'observe' }), effects: ['rewrite-input'] }).join(';'), /rewrite-input/);
  assert.match(validator.check({ ...definition({ outcome: 'any', effect: 'observe' }), events: [{ name: 'tool.before', outcome: 'success' }] }).join(';'), /outcome/);
});

for (const name of ['claude-code', 'codex', 'opencode']) test(`${name}: every tool.after cell is either supported or a failing plan with a named reason`, async () => {
  const profile = (await loadHarness(name)).hookProfile;
  const policy = new StrictCompatibility();
  for (const cell of cells()) {
    const result = policy.check(definition(cell), profile);
    if (isSupported(name, cell)) assert.deepEqual(result, { status: 'supported' }, `${name} ${cell.outcome}/${cell.effect}`);
    else {
      assert.equal(result.status, 'unsupported', `${name} ${cell.outcome}/${cell.effect}`);
      const reason = result.status === 'unsupported' ? result.reason : '';
      if (unsupported[name].outcomes.includes(cell.outcome)) assert.match(reason, new RegExp(`outcome ${cell.outcome} is not supported on tool\\.after`));
      if (unsupported[name].effects.includes(cell.effect)) assert.match(reason, new RegExp(`effect ${cell.effect} is not supported on tool\\.after`));
      if (!unsupported[name].effects.includes(cell.effect) && !pairAllowed(name, cell)) assert.match(reason, new RegExp(`effect ${cell.effect} is not supported with outcome ${cell.outcome} on tool\\.after`));
    }
  }
});

const HANDLERS: Record<HookEffect, string> = {
  observe: `{schemaVersion:1}`,
  'rewrite-output': `{schemaVersion:1,updatedOutput:{output:'redacted'}}`,
  'add-context': `{schemaVersion:1,additionalContext:'tests ran'}`,
  deny: `{schemaVersion:1}`,
  'rewrite-input': `{schemaVersion:1}`,
  'continue-turn': `{schemaVersion:1}`,
  allow: `{schemaVersion:1}`,
};
async function renderCell(t: Parameters<typeof fixture>[0], profile: string, cell: Cell): Promise<{ projection: Projection; target: string }> {
  const f = await fixture(t);
  const dir = await writeEntity(f.source, 'hook', 'after', {
    events: [{ name: 'tool.after', outcome: cell.outcome }], selector: { kind: 'tools', tools: ['$tools.shell'] }, effects: [cell.effect],
    handler: { type: 'command', command: process.execPath, args: ['{path:hooks/after/scripts/handler.js}'], cwd: 'project', timeoutSeconds: 10, onError: 'allow' },
  });
  await mkdir(path.join(dir, 'scripts'));
  await writeFile(path.join(dir, 'scripts/handler.js'), `let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{JSON.parse(s);console.log(JSON.stringify(${HANDLERS[cell.effect]}))});`);
  const projection = render(select(await loadSource(f.source), ['hook:after']), await loadHarness(profile), f.target, createProjectorRegistry());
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
interface Group { matcher?: string; hooks: { command: string }[] }
const NATIVE: Record<string, Record<HookOutcome, string[]>> = {
  'claude-code': { success: ['PostToolUse'], failure: ['PostToolUseFailure'], any: ['PostToolUse', 'PostToolUseFailure'] },
  codex: { success: ['PostToolUse'], failure: [], any: ['PostToolUse'] },
};

for (const name of ['claude-code', 'codex']) test(`${name}: every supported tool.after cell renders native registrations that answer with the fixture's output`, async t => {
  const expected = await fixtureOf(name);
  const stdin = expected.stdin;
  for (const cell of cells().filter(candidate => isSupported(name, candidate))) {
    const { projection, target } = await renderCell(t, name, cell);
    const entries = projection.configs.find(entry => entry.merge === 'groups')?.entries as unknown as Record<string, Group[]>;
    assert.deepEqual(Object.keys(entries).sort(), [...NATIVE[name][cell.outcome]].sort(), `${name} ${cell.outcome}/${cell.effect}`);
    for (const groups of Object.values(entries)) {
      assert.equal(groups[0].matcher, 'Bash');
      const result = await shell(groups[0].hooks[0].command, JSON.stringify({ ...stdin, cwd: target }), target);
      assert.equal(result.code, 0);
      const outputs = expected.decisionOutputs;
      if (cell.effect === 'observe') assert.equal(result.stdout.trim(), '');
      else {
        // The hook answers canonically ({output}); the runner rebuilds the client's own result from the original one.
        const wanted = structuredClone(outputs[cell.effect].stdout) as { hookSpecificOutput: { updatedToolOutput?: unknown } };
        if (cell.effect === 'rewrite-output') wanted.hookSpecificOutput.updatedToolOutput = { ...(stdin.tool_response as object), stdout: 'redacted' };
        assert.deepEqual(JSON.parse(result.stdout), wanted, `${name} ${cell.outcome}/${cell.effect}`);
      }
    }
  }
});

type ToolHandler = (event: ToolEvent) => Promise<void>;
test('opencode: every supported tool.after cell filters on status and rewrites the result of completed calls and never the error', async t => {
  const expected = await fixtureOf('opencode-v2');
  for (const cell of cells().filter(candidate => isSupported('opencode', candidate))) {
    const { projection, target } = await renderCell(t, 'opencode', cell);
    assert.ok(projection.files.some(file => file.path === '.opencode/plugins/after.ts'));
    const module = path.join(target, '.opencode/plugins/after.mjs');
    await writeFile(module, await readFile(path.join(target, '.opencode/plugins/after.ts'), 'utf8'));
    const plugin = (await import(`${pathToFileURL(module).href}?${cell.outcome}-${cell.effect}`) as { default: { setup(ctx: { tool: { hook(name: string, fn: ToolHandler): void } }): void } }).default;
    let handler: ToolHandler | undefined;
    plugin.setup({ tool: { hook: (name, fn) => { if (name === 'execute.before') return; /* wrapper-call tracker, covered in hook-opencode-gaps.test.ts */ assert.equal(name, 'execute.after'); handler = fn; } } });
    assert.ok(handler);
    const completed = structuredClone(expected.event);
    const failed = structuredClone(expected.errorEvent);
    await handler(completed);
    await handler(failed);
    const rewrites = cell.effect === 'rewrite-output';
    const redacted = structuredClone(expected.event.result) as { output: { output: string }; content: { text: string }[] };
    redacted.output.output = 'redacted';
    redacted.content[0].text = 'redacted';
    assert.deepEqual(completed.result, rewrites ? redacted : expected.event.result, `${cell.outcome}/${cell.effect} result`);
    assert.deepEqual(failed.error, expected.errorEvent.error, `${cell.outcome}/${cell.effect} error`);
  }
});

for (const name of ['claude-code', 'codex', 'opencode']) test(`${name}: unsupported tool.after cells fail planning through render`, async t => {
  const harness = await loadHarness(name);
  for (const cell of cells().filter(candidate => !isSupported(name, candidate))) {
    const f = await fixture(t);
    await writeEntity(f.source, 'hook', 'after', { events: [{ name: 'tool.after', outcome: cell.outcome }], effects: [cell.effect], selector: { kind: 'tools', tools: ['$tools.shell'] } });
    const selected = select(await loadSource(f.source), ['hook:after']);
    assert.throws(() => render(selected, harness, f.target, createProjectorRegistry()), /not supported (?:on|with outcome \w+ on) tool\.after/, `${name} ${cell.outcome}/${cell.effect}`);
  }
});


test('opencode: captured read translates raw file text and rewrites every display copy while preserving metadata', async () => {
  const capture = JSON.parse(await readFile(new URL('../../../plans/results/opencode-2.2.5-read-rewrite.json', import.meta.url), 'utf8')) as {
    before: JsonValue; canonical: JsonValue; after: JsonValue; modelReply: string;
  };
  const translator = new ToolTranslator((await loadHarness('opencode')).toolCatalog.nativeNames());
  assert.deepEqual(translator.result('read', capture.before), capture.canonical);
  assert.equal(translator.canRewrite('read'), true);
  const rewritten = translator.nativeResult('read', { text: capture.modelReply }, capture.before);
  assert.deepEqual(rewritten, capture.after);
  assert.deepEqual(translator.result('read', rewritten), { text: capture.modelReply });
});


for (const scenario of ['ADT_GREP_MATCH_REWRITTEN', 'ADT_GREP_EMPTY_REWRITTEN']) test(`opencode: captured grep ${scenario} rewrites without stale structured matches`, async () => {
  const capture = JSON.parse(await readFile(new URL('../../../plans/results/opencode-2.2.5-grep-rewrite.json', import.meta.url), 'utf8')) as {
    cases: { input: JsonValue; before: JsonValue; canonical: JsonValue; after: JsonValue; marker: string }[];
  };
  const example = capture.cases.find(entry => entry.marker === scenario);
  assert.ok(example);
  const translator = new ToolTranslator((await loadHarness('opencode')).toolCatalog.nativeNames());
  assert.deepEqual(translator.input('grep', example.input), example.input);
  assert.deepEqual(translator.result('grep', example.before), example.canonical);
  assert.deepEqual(translator.nativeResult('grep', {}, example.before), example.before);
  const result = translator.nativeResult('grep', { text: example.marker }, example.before);
  assert.deepEqual(result, example.after);
  assert.deepEqual(translator.result('grep', result), { text: example.marker });
  assert.ok(typeof result === 'object' && result !== null && !('output' in result));
});


test('opencode: captured delegation translates and rewrites both response copies while preserving session metadata', async () => {
  const capture = JSON.parse(await readFile(new URL('../../../plans/results/opencode-2.2.5-delegation-rewrite.json', import.meta.url), 'utf8')) as {
    input: JsonValue; before: JsonValue; canonical: JsonValue; after: JsonValue; modelReply: string;
  };
  const translator = new ToolTranslator((await loadHarness('opencode')).toolCatalog.nativeNames());
  assert.deepEqual(translator.input('delegate_agent', capture.input), capture.input);
  assert.deepEqual(translator.result('delegate_agent', capture.before), capture.canonical);
  assert.equal(translator.canRewrite('delegate_agent'), true);
  assert.deepEqual(translator.nativeResult('delegate_agent', {}, capture.before), capture.before);
  const rewritten = translator.nativeResult('delegate_agent', { text: capture.modelReply }, capture.before);
  assert.deepEqual(rewritten, capture.after);
  assert.deepEqual(translator.result('delegate_agent', rewritten), { text: capture.modelReply });
});
