import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stringify } from 'yaml';
import type { DataMap } from '../src/types.js';
import { ProfileChecker, schemaVersionNotes } from '../src/lib/profile-checker.js';
import { harnessKeys } from '../src/lib/contracts.js';
import { canonicalTools } from '../src/lib/tool-catalog.js';
import { fixture } from './helpers.js';

const run = promisify(execFile);
const executable = fileURLToPath(new URL('./fixtures/cli.js', import.meta.url));
const parent = fileURLToPath(new URL('../../tests/fixtures/profiles/synthetic-v2.yaml', import.meta.url));
const operations = Object.fromEntries(canonicalTools().ids().filter(id => !['shell', 'read', 'question'].includes(id)).map(id => [id, { note: 'Not provided by this fixture.' }]));

const KIND_NAMES = ['skill', 'command', 'agent', 'rule', 'mcp', 'bundle'];
/** A schemaVersion 2 definition with every kind present, then `overrides` replaced per kind. */
function definition(overrides: Record<string, DataMap> = {}, extra: DataMap = {}): DataMap {
  const transforms: Record<string, DataMap> = Object.fromEntries(KIND_NAMES.map(kind => [kind, { path: `{dir}/${kind}s/{name}.md` }]));
  return { schemaVersion: 2, name: 'acme', dir: '.acme', sinks: { cfg: { sink: 'merge', path: '{dir}/mcp.json' } }, transforms: { ...transforms, ...overrides }, ...extra };
}
const check = (value: DataMap) => new ProfileChecker(value, '/profiles/acme.yaml');

test('a complete profile has no problems and no notes', () => {
  const checker = check(definition());
  assert.deepEqual(checker.problems(), []);
  assert.deepEqual(checker.notes(), []);
});

test('an unknown sink names the file, the field path, the defined sinks and the fix', () => {
  const found = check(definition({ mcp: { sink: 'cfgg' } })).problems();
  assert.deepEqual(found, ['acme.yaml: transforms.mcp.sink: unknown sink "cfgg"; defined sinks: cfg (built in: file, aggregate, merge). Fix the name or add it under sinks:']);
});

test('an unknown sink inside a variant or an outputs item is located precisely', () => {
  const found = check(definition({ mcp: { variants: { a: { when: "$mcp.transport.type == 'http'", sink: 'nope' } }, outputs: [{ path: 'x' }, { sink: 'bad' }] } })).problems();
  assert.equal(found.length, 2);
  assert.match(found[1], /^acme\.yaml: transforms\.mcp\.variants\.a\.sink: unknown sink "nope"/);
  assert.match(found[0], /^acme\.yaml: transforms\.mcp\.outputs\[1\]\.sink: unknown sink "bad"/);
});

test('a missing kind lists the kinds present and shows the entry to add', () => {
  const { command: _removed, ...rest } = definition().transforms as Record<string, DataMap>;
  const found = check({ ...definition(), transforms: rest }).problems();
  assert.deepEqual(found, ['acme.yaml: no transform entry for kind "command" (kinds present: skill, agent, rule, mcp, bundle). Add under transforms: command: { path: "{dir}/commands/{name}.md" }']);
});

test('an unknown binding lists the declared ones; a declared binding is accepted', () => {
  const agent = (reference: string): DataMap => ({ path: 'a.md', bindings: { TOOLS: { provider: 'effectiveTools' } }, fields: { tools: reference } });
  assert.deepEqual(check(definition({ agent: agent('$agent.TOOLS[].native') })).problems(), []);
  assert.deepEqual(check(definition({ agent: agent('$agent.TOOLSS') })).problems(),
    ['acme.yaml: transforms.agent.fields.tools: unknown binding "$agent.TOOLSS"; known: TOOLS. Declare it under transforms.agent.bindings or fix the name']);
});

test('an unknown path variable lists the allowed ones, in entries, resources, sinks and canonicalPath', () => {
  const found = check(definition({ command: { path: '{dir}/commands/{nme}.md', resources: { path: '{dir}/{kinds}' } } }, { canonicalPath: '{dir}/{kind}/{id}.yaml' })).problems();
  assert.equal(found.length, 3);
  assert.ok(found.includes('acme.yaml: transforms.command.path: unknown variable {nme}; allowed: {dir} {kind} {name} {id}. Fix the spelling or use an allowed variable'));
  assert.ok(found.some(message => message.startsWith('acme.yaml: transforms.command.resources.path: unknown variable {kinds}')));
  assert.ok(found.some(message => message.startsWith('acme.yaml: canonicalPath: unknown variable {id}; allowed: {dir} {kind} {name}.')));
});

test('a variant shadowed by an earlier one is a note, not an error', () => {
  const when = "$rule.activation.mode == 'paths'";
  const checker = check(definition({ rule: { variants: { first: { when, path: 'a' }, second: { when: `${when} && $rule.paths`, path: 'b' }, third: { when: "$rule.activation.mode == 'always'", path: 'c' } } } }));
  assert.deepEqual(checker.problems(), []);
  assert.deepEqual(checker.notes(), ['acme.yaml: transforms.rule.variants.second.when: variant "second" can never match, because earlier variant "first" already matches every item it would. Reorder them, narrow "first", or remove "second"']);
});

test('fields that no output can carry are a note naming the kind', () => {
  const checker = check(definition({ command: { fields: { description: '$command.description' } } }));
  assert.deepEqual(checker.notes(), ['acme.yaml: transforms.command.fields: kind "command" writes fields but no entry or variant has a path or sink, so no output can carry them. Add a path or sink, or remove the fields']);
});

test('a schemaVersion 1 profile is not scanned', () => {
  const checker = check({ ...definition({ mcp: { sink: 'cfgg' } }), schemaVersion: 1 });
  assert.deepEqual(checker.problems(), []);
  assert.deepEqual(checker.notes(), schemaVersionNotes(1));
});

test('the parser key whitelists come from the harness contract', async () => {
  const keys = await harnessKeys();
  assert.ok(['path', 'sink', 'fields', 'append', 'actions'].every(key => keys.output.includes(key)));
  assert.deepEqual([...keys.entry].sort(), ['bindings', 'note', 'outputs', 'resources', 'variants']);
  assert.ok(!keys.entry.some(key => keys.output.includes(key)));
});

test('tools --profile --check reports checker problems from a file, and notes under info on success', async t => {
  const f = await fixture(t);
  const file = path.join(f.root, 'kid.yaml');
  const kid = (transforms: DataMap) => stringify({ schemaVersion: 2, name: 'kid', extends: 'synthetic-v2', tools: { operations }, transforms });
  await writeFile(file, kid({ mcp: { sink: 'cfgg' } }));
  await assert.rejects(run(process.execPath, [executable, 'tools', '--profile', file, '--check', '--register-profile', parent]), (error: { stderr: string }) =>
    /Profile kid\.yaml:/.test(error.stderr) && /kid\.yaml: transforms\.mcp\.sink: unknown sink "cfgg"; defined sinks: cfg/.test(error.stderr));
  const ok = path.join(f.root, 'ok.yaml');
  await writeFile(ok, kid({ command: { fields: {}, path: '{dir}/commands/{name}.md' }, mcp: { variants: { stdio: { when: "$mcp.transport.type == 'stdio'", fields: { command: '$mcp.transport.command' } }, http: { when: "$mcp.transport.type == 'http'", fields: { url: '$mcp.transport.url' } }, sse: { when: "$mcp.transport.type == 'sse'", fields: { url: '$mcp.transport.url' } }, again: { when: "$mcp.transport.type == 'sse'", fields: { url: '$mcp.transport.url' } } } } }));
  const out = JSON.parse((await run(process.execPath, [executable, 'tools', '--profile', ok, '--check', '--register-profile', parent])).stdout) as { covered: boolean; info?: string[] };
  assert.equal(out.covered, true);
  assert.ok(out.info?.some(line => line.startsWith('ok.yaml: transforms.mcp.variants.again.when: variant "again" can never match')));
});

test('schemaVersionNotes flags only schemaVersion 1 as deprecated', () => {
  assert.deepEqual(schemaVersionNotes(1), ['schemaVersion 1 is deprecated and will be removed; migrate to schemaVersion 2']);
  assert.deepEqual(schemaVersionNotes(2), []);
});
