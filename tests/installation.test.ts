import test from 'node:test';
import assert from 'node:assert/strict';
import { chmod, lstat, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parse as parseJsonc } from 'jsonc-parser';
import { parse as parseToml } from 'smol-toml';
import { completeCollection, fakeProfileData, fixture, harnessFromData, installationWith, primaryOutput, writeEntity } from './helpers.js';
import type { DataMap } from '../src/types.js';
import { loadSource } from '../src/lib/source.js';
import { lifecycleDefinitions, lifecycleProfiles } from './fixtures/profile-variants.js';
const profiles = lifecycleProfiles();
const { applyPlan, checkUpdates, installationStatus, planConnect, planInstall, planRemove, planSnapshot, planUpdate, readInstallation } = installationWith(profiles);
import { AgenticDevItem } from '../src/models/agentic-dev-item.js';
import { atomic, commit, recoverInstallation, withLock } from '../src/lib/storage.js';

async function install(source: string, home: string, harness = 'beta', roots = ['bundle:review-kit']) {
  const plan = await planInstall(await loadSource(source), roots, { root: home, harness });
  await applyPlan(plan); return plan;
}

test('planning is read-only, installation is idempotent, shared dependency pruning is exact', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  const collection = await loadSource(f.source);
  const plan = await planInstall(collection, ['bundle:review-kit', 'skill:inspect'], { root: f.home, harness: 'beta' });
  await assert.rejects(lstat(f.home), { code: 'ENOENT' });
  await applyPlan(plan);
  assert.equal((await installationStatus(f.home)).items.length, 6);
  assert.equal((await planInstall(collection, ['bundle:review-kit', 'skill:inspect'], { root: f.home, harness: 'beta' })).changes.length, 0);
  await applyPlan(await planRemove(f.home, ['bundle:review-kit']));
  const status = await installationStatus(f.home);
  assert.deepEqual(status.items.map(item => item.id), ['skill:inspect']);
  assert.deepEqual(status.drift, []);
  await assert.rejects(readFile(path.join(f.home, '.beta/config.toml')), { code: 'ENOENT' });
});

for (const harness of ['beta', 'alpha', 'gamma']) test(`${harness}: connect preserves personal settings; disconnect preserves later additions`, async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, harness);
  await mkdir(f.target);
  await writeFile(path.join(f.target, 'AGENTS.md'), 'Personal project instructions.\n');
  const configuration = harness === 'beta' ? '.beta/config.toml' : harness === 'alpha' ? '.alpha-mcp.json' : 'gamma.json';
  await mkdir(path.dirname(path.join(f.target, configuration)), { recursive: true });
  await writeFile(path.join(f.target, configuration), harness === 'beta' ? 'model = "personal-model"\n\n[mcp_servers.personal]\ncommand = "mine"\n' :
    JSON.stringify({ theme: 'personal', ...(harness === 'alpha' ? { mcpServers: { personal: { command: 'mine' } } } : { mcp: { servers: { personal: { command: 'mine' } }, timeout: { catalog: 12345 } } }) }));
  const preview = await planConnect(f.home, f.target);
  assert.deepEqual(preview.conflicts, []);
  await applyPlan(preview);
  assert.equal((await installationStatus(f.target)).mode, 'connected');
  assert.equal((await planConnect(f.home, f.target)).changes.length, 0);
  assert.match(await readFile(path.join(f.target, configuration), 'utf8'), /personal/);
  if (harness !== 'alpha') {
    const instructions = path.join(f.target, 'AGENTS.md');
    await writeFile(instructions, `${await readFile(instructions, 'utf8')}\nNew personal instruction.\n`);
  }
  await applyPlan(await planRemove(f.target, [], true));
  const config = await readFile(path.join(f.target, configuration), 'utf8');
  assert.match(config, /personal/); assert.doesNotMatch(config, /search-mcp/);
  const instructions = await readFile(path.join(f.target, 'AGENTS.md'), 'utf8');
  assert.match(instructions, /Personal project instructions/); assert.doesNotMatch(instructions, /Verify observable/);
  if (harness !== 'alpha') assert.match(instructions, /New personal instruction/);
});

test('unmanaged files/config keys block the whole transaction, including state', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await mkdir(path.join(f.home, '.beta/agents'), { recursive: true });
  await writeFile(path.join(f.home, '.beta/agents/reviewer.toml'), 'personal');
  const plan = await planInstall(await loadSource(f.source), ['bundle:review-kit'], { root: f.home, harness: 'beta' });
  assert.ok(plan.conflicts.some(conflict => conflict.includes('Unmanaged file')));
  await assert.rejects(applyPlan(plan), /Conflicts/);
  assert.equal(await readInstallation(f.home), null);
  assert.equal(await readFile(path.join(f.home, '.beta/agents/reviewer.toml'), 'utf8'), 'personal');
});

test('local drift in managed files, modes, configs and instruction blocks blocks removal', async t => {
  const f = await fixture(t); await completeCollection(f.source); await install(f.source, f.home);
  const agent = path.join(f.home, '.beta/agents/reviewer.toml');
  await chmod(agent, 0o755);
  assert.ok((await installationStatus(f.home)).drift.includes('.beta/agents/reviewer.toml'));
  assert.ok((await planRemove(f.home, [], true)).conflicts.length);
  await chmod(agent, 0o644);
  const config = path.join(f.home, '.beta/config.toml');
  await writeFile(config, (await readFile(config, 'utf8')).replace('search-mcp', 'personal-edit'));
  assert.ok((await planRemove(f.home, [], true)).conflicts.some(message => message.includes('configuration')));
  await assert.rejects(applyPlan(await planRemove(f.home, [], true)), /Conflicts/);
});

test('updates detect content changes even with the same version and prune stale dependencies', async t => {
  const f = await fixture(t); await completeCollection(f.source); await install(f.source, f.home);
  await writeEntity(f.source, 'command', 'review', { prompt: 'New behavior.', dependencies: ['skill:inspect'] });
  const check = await checkUpdates(f.home);
  assert.deepEqual(check.updates, [{ id: 'command:review', installed: '1.0.0', available: '1.0.0' }]);
  const plan = await planUpdate(f.home);
  assert.equal(plan.next.items.size, 3);
  await applyPlan(plan);
  assert.match(await readFile(path.join(f.home, '.shared/skills/review/SKILL.md'), 'utf8'), /New behavior/);
  assert.deepEqual((await checkUpdates(f.home)).updates, []);
  assert.equal((await planUpdate(f.home)).changes.length, 0);
});

test('updates preserve explicitly selected dependencies and require source replacement authorization', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'beta', ['bundle:review-kit', 'agent:reviewer']);
  await writeEntity(f.source, 'bundle', 'review-kit', { components: ['skill:inspect'] });
  await applyPlan(await planUpdate(f.home));
  assert.ok((await readInstallation(f.home))?.items.has('agent:reviewer'));
  const other = path.join(f.root, 'other'); await mkdir(other); await completeCollection(other);
  await assert.rejects(planInstall(await loadSource(other), ['bundle:review-kit'], { root: f.home, harness: 'beta' }), /different source/);
  const second = await planInstall(await loadSource(f.source), ['bundle:review-kit'], { root: f.home, harness: 'gamma' });
  assert.deepEqual(second.conflicts, [], 'a second harness may share the root');
  assert.equal(second.next.harness, 'gamma');
});

test('multiple independent collection sources install and update together', async t => {
  const f = await fixture(t); await writeEntity(f.source, 'skill', 'first');
  await install(f.source, f.home, 'beta', ['skill:first']);
  const second = path.join(f.root, 'second'); await mkdir(second); await writeEntity(second, 'skill', 'second');
  await install(second, f.home, 'beta', ['skill:second']);
  await writeEntity(second, 'skill', 'second', { version: '2.0.0', instructions: 'New second instructions.' });
  await applyPlan(await planUpdate(f.home));
  const status = await installationStatus(f.home);
  assert.equal(status.items.length, 2);
  assert.equal(status.items.find(item => item.id === 'skill:second')?.version, '2.0.0');
});

test('updated artifact connections require --update and resolve paths against their target', async t => {
  const f = await fixture(t); await writeEntity(f.source, 'skill', 'one');
  await install(f.source, f.home, 'beta', ['skill:one']);
  await applyPlan(await planConnect(f.home, f.target));
  await writeEntity(f.source, 'skill', 'one', { version: '2.0.0', instructions: 'New instructions.' });
  await applyPlan(await planUpdate(f.home));
  await assert.rejects(planConnect(f.home, f.target), /--update/);
  await applyPlan(await planConnect(f.home, f.target, true));
  assert.match(await readFile(path.join(f.target, '.shared/skills/one/SKILL.md'), 'utf8'), /New instructions/);
  await assert.rejects(planConnect(f.home, f.home), /must differ/);
});

test('stale plans fail; ordinary failures restore bytes and interrupted operations recover', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  const plan = await planInstall(await loadSource(f.source), ['bundle:review-kit'], { root: f.home, harness: 'beta' });
  await assert.rejects(applyPlan(plan, { failAfter: 2 }), /Injected/);
  assert.equal(await readInstallation(f.home), null);
  await assert.rejects(applyPlan(plan, { failAfter: 3, simulateCrash: true }), /Injected/);
  assert.equal(await recoverInstallation(f.home), true);
  assert.equal(await readInstallation(f.home), null);
  await applyPlan(plan);
  const stale = await planRemove(f.home, [], true);
  await writeFile(path.join(f.home, '.beta/agents/reviewer.toml'), 'User changed after planning.');
  await assert.rejects(applyPlan(stale), /Destination changed/);
});

test('rollback never discards edits made after an interrupted transaction', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  const plan = await planInstall(await loadSource(f.source), ['bundle:review-kit'], { root: f.home, harness: 'beta' });
  const firstIndex = plan.changes.findIndex(change => change.kind !== 'directory');
  await assert.rejects(applyPlan(plan, { failAfter: firstIndex + 1, simulateCrash: true }), /Injected/);
  const first = plan.changes[firstIndex];
  await writeFile(path.join(f.home, first.path), 'Personal edit after crash.');
  await assert.rejects(recoverInstallation(f.home), /Modified destination blocks recovery/);
  assert.equal(await readFile(path.join(f.home, first.path), 'utf8'), 'Personal edit after crash.');
});

test('destination symlinks and malformed journals cannot redirect writes or deletes', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await mkdir(f.home); await mkdir(path.join(f.root, 'personal'));
  await symlink(path.join(f.root, 'personal'), path.join(f.home, '.beta'));
  await assert.rejects(planInstall(await loadSource(f.source), ['bundle:review-kit'], { root: f.home, harness: 'beta' }), /symlink/);
  await rm(path.join(f.home, '.beta'));
  await atomic(f.home, '.ai-dev-tooling/journal.json', Buffer.from(JSON.stringify({ schemaVersion: 1, committed: false, changes: [
    { path: '../personal', before: null, after: null, beforeMode: null, afterMode: null },
  ] })));
  await assert.rejects(recoverInstallation(f.home), /Unsafe relative path/);
});

test('exclusive locks reject concurrent operations and recover refuses a live lock', async t => {
  const f = await fixture(t);
  await withLock(f.home, async () => {
    await assert.rejects(withLock(f.home, async () => undefined), /holds the installer lock/);
    await assert.rejects(recoverInstallation(f.home), /still running/);
  });
  await writeFile(path.join(f.home, '.ai-dev-tooling/lock'), JSON.stringify({ pid: 2147483647 }));
  assert.equal(await recoverInstallation(f.home), false);
});

test('state survives rollback after its own replacement', async t => {
  const f = await fixture(t); await completeCollection(f.source); await install(f.source, f.home);
  const state = await readFile(path.join(f.home, '.ai-dev-tooling/state/beta.yaml'));
  const plan = await planRemove(f.home, [], true);
  await assert.rejects(applyPlan(plan, { failAfter: plan.changes.length }), /Injected/);
  assert.deepEqual(await readFile(path.join(f.home, '.ai-dev-tooling/state/beta.yaml')), state);
  assert.deepEqual((await installationStatus(f.home)).drift, []);
});

test('configuration no-op preserves comments and byte formatting', async t => {
  const f = await fixture(t); await completeCollection(f.source); await install(f.source, f.home);
  const file = path.join(f.home, '.beta/config.toml');
  const bytes = `# Personal comment\n${await readFile(file, 'utf8')}`;
  await writeFile(file, bytes);
  const plan = await planUpdate(f.home);
  assert.equal(plan.changes.length, 0);
  await applyPlan(plan);
  assert.equal(await readFile(file, 'utf8'), bytes);
  assert.ok(parseToml(bytes).mcp_servers);
});

test('transaction input validation rejects duplicate paths before writing', async t => {
  const f = await fixture(t);
  const operation = { path: 'safe', before: null, after: Buffer.from('new').toString('base64'), beforeMode: null, afterMode: 0o644 };
  await assert.rejects(commit(f.home, [operation, operation]), /Duplicate/);
  await assert.rejects(lstat(f.home), { code: 'ENOENT' });
});

test('resource executable-bit updates work without changing resource bytes', async t => {
  const f = await fixture(t);
  const skill = await writeEntity(f.source, 'skill', 'runner');
  await mkdir(path.join(skill, 'scripts'));
  const script = path.join(skill, 'scripts/run.sh'); await writeFile(script, '#!/bin/sh\nexit 0\n', { mode: 0o644 });
  await install(f.source, f.home, 'beta', ['skill:runner']);
  await chmod(script, 0o755);
  const plan = await planUpdate(f.home);
  assert.ok(plan.changes.some(change => change.path.endsWith('run.sh')));
  await applyPlan(plan);
  assert.equal((await lstat(path.join(f.home, '.shared/skills/runner/scripts/run.sh'))).mode & 0o111, 0o111);
  assert.deepEqual((await installationStatus(f.home)).drift, []);
});

test('removal wildcards match explicit selections and retain other selections dependencies', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'beta', ['bundle:review-kit', 'skill:inspect']);
  await applyPlan(await planRemove(f.home, ['skill:*']));
  const state = await readInstallation(f.home);
  assert.deepEqual(state?.roots, ['bundle:review-kit']);
  assert.ok(state?.items.has('skill:inspect'));
});

test('a stale state snapshot cannot be used to overwrite a newer installation during planning', async t => {
  const f = await fixture(t); await completeCollection(f.source); await install(f.source, f.home);
  const stale = (await readInstallation(f.home))!;
  await writeEntity(f.source, 'skill', 'additional');
  await install(f.source, f.home, 'beta', ['skill:additional']);
  await assert.rejects(planSnapshot(f.home, stale, stale, await profiles.load('beta')), /state changed during planning/);
  assert.ok((await readInstallation(f.home))?.items.has('skill:additional'));
});

test('unmanaged MCP keys and edits within the instruction block block connection', async t => {
  const f = await fixture(t); await completeCollection(f.source); await install(f.source, f.home);
  await mkdir(path.join(f.target, '.beta'), { recursive: true });
  const configuration = path.join(f.target, '.beta/config.toml');
  await writeFile(configuration, '[mcp_servers.search]\ncommand = "personal-search"\n');
  const plan = await planConnect(f.home, f.target);
  assert.ok(plan.conflicts.some(message => message.includes('Unmanaged configuration')));
  await assert.rejects(applyPlan(plan), /Conflicts/);
  await rm(configuration);
  await applyPlan(await planConnect(f.home, f.target));
  const instructions = path.join(f.target, 'AGENTS.md');
  await writeFile(instructions, (await readFile(instructions, 'utf8')).replace('Verify observable behavior.', 'Personal changed rule.'));
  assert.ok((await planRemove(f.target, [], true)).conflicts.some(message => message.includes('instruction block')));
});

test('nested JSON fixture V2 manages nested servers in existing JSONC without losing comments or sibling settings', async t => {
  const f = await fixture(t); await completeCollection(f.source); await install(f.source, f.home, 'gamma');
  await mkdir(f.target);
  const filename = path.join(f.target, 'gamma.jsonc');
  await writeFile(filename, `{
  // Keep my environment settings.
  "model": "personal/model",
  "mcp": {
    "timeout": { "catalog": 12345 },
    "servers": {
      // This server is mine.
      "personal": { "type": "local", "command": ["personal"] },
    },
  },
}\n`);
  await applyPlan(await planConnect(f.home, f.target));
  await assert.rejects(lstat(path.join(f.target, 'gamma.json')), { code: 'ENOENT' });
  const connected = await readFile(filename, 'utf8');
  assert.match(connected, /Keep my environment settings/);
  assert.match(connected, /This server is mine/);
  const document = parseJsonc(connected);
  assert.deepEqual(document.mcp.timeout, { catalog: 12345 });
  assert.deepEqual(document.mcp.servers.search.command, ['search-mcp']);
  assert.equal(document.mcp.search, undefined);
  assert.equal((await planConnect(f.home, f.target)).changes.length, 0);
  assert.deepEqual((await installationStatus(f.target)).drift, []);
  await writeFile(filename, connected.replace('search-mcp', 'edited-mcp'));
  assert.ok((await installationStatus(f.target)).drift.includes('gamma.jsonc:search'));
  assert.ok((await planRemove(f.target, [], true)).conflicts.length);
  await writeFile(filename, connected);
  await applyPlan(await planRemove(f.target, [], true));
  const removed = await readFile(filename, 'utf8');
  assert.match(removed, /This server is mine/);
  assert.deepEqual(parseJsonc(removed).mcp, { timeout: { catalog: 12345 }, servers: { personal: { type: 'local', command: ['personal'] } } });
});

test('nested JSON fixture rejects malformed nested sections and ambiguous JSON/JSONC destinations', async t => {
  const f = await fixture(t); await completeCollection(f.source); await install(f.source, f.home, 'gamma');
  await mkdir(f.target);
  const filename = path.join(f.target, 'gamma.jsonc');
  await writeFile(filename, '{"mcp":{"servers":[]}}');
  await assert.rejects(planConnect(f.home, f.target), /configuration.mcp.servers/);
  await writeFile(filename, '{"mcp":{"servers":{"search":{"type":"local","command":["mine"]}}}}');
  assert.ok((await planConnect(f.home, f.target)).conflicts.some(value => value.includes('Unmanaged configuration')));
  await writeFile(path.join(f.target, 'gamma.json'), '{}');
  await assert.rejects(planConnect(f.home, f.target), /Ambiguous configuration/);
});

/** The gamma lifecycle profile's raw data, for tests that edit it and load the variant. */
async function gammaData(): Promise<DataMap> {
  return fakeProfileData({ ...lifecycleDefinitions().gamma, name: 'gamma' });
}

test('nested JSON fixture updates owned V1 MCP entries to V2 without adopting personal legacy servers', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  const preview = await planInstall(await loadSource(f.source), ['bundle:review-kit'], { root: f.home, harness: 'gamma' });
  const harness = await profiles.load('gamma');
  await applyPlan(await planSnapshot(f.home, preview.next, null, await harnessFromData({ ...await gammaData(), mcp: { ...(await gammaData()).mcp as DataMap, section: 'mcp' } }, harness.digest)));
  const filename = path.join(f.home, 'gamma.json');
  const original = JSON.parse(await readFile(filename, 'utf8'));
  original.mcp.personal = { type: 'local', command: ['mine'] };
  original.mcp.timeout = { catalog: 12345 };
  await writeFile(filename, JSON.stringify(original));
  await applyPlan(await planUpdate(f.home));
  const updated = JSON.parse(await readFile(filename, 'utf8'));
  assert.equal(updated.mcp.search, undefined);
  assert.deepEqual(updated.mcp.servers.search.command, ['search-mcp']);
  assert.deepEqual(updated.mcp.personal.command, ['mine']);
  assert.deepEqual(updated.mcp.timeout, { catalog: 12345 });
  assert.deepEqual((await installationStatus(f.home)).drift, []);
  assert.equal((await planUpdate(f.home)).changes.length, 0);
});

test('aggregate ownership follows a profile-defined instruction path', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  const harness = await profiles.load('gamma');
  const data = await gammaData();
  const rule = (data.transforms as DataMap).rule as DataMap;
  const custom = await harnessFromData({ ...data, transforms: { ...data.transforms as DataMap, rule: { ...rule, path: '.custom/INSTRUCTIONS.txt' } } }, harness.digest);
  await mkdir(path.join(f.home, '.custom'), { recursive: true });
  const filename = path.join(f.home, '.custom/INSTRUCTIONS.txt');
  await writeFile(filename, 'Personal instructions.\n');
  const preview = await planInstall(await loadSource(f.source), ['rule:quality'], { root: f.home, harness: 'gamma' });
  await applyPlan(await planSnapshot(f.home, preview.next, null, custom));
  const connected = await readFile(filename, 'utf8');
  assert.match(connected, /Personal instructions/);
  assert.match(connected, /Verify observable behavior/);
  const installation = (await readInstallation(f.home))!;
  const empty = { ...installation, roots: [], items: new Map() };
  await applyPlan(await planSnapshot(f.home, empty, installation, custom));
  assert.match(await readFile(filename, 'utf8'), /Personal instructions/);
  assert.doesNotMatch(await readFile(filename, 'utf8'), /Verify observable behavior/);
});

test('section migration refuses a personal legacy entry occupying the new container name', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  const preview = await planInstall(await loadSource(f.source), ['mcp:search'], { root: f.home, harness: 'gamma' });
  const harness = await profiles.load('gamma');
  await applyPlan(await planSnapshot(f.home, preview.next, null, await harnessFromData({ ...await gammaData(), mcp: { ...(await gammaData()).mcp as DataMap, section: 'mcp' } }, harness.digest)));
  const filename = path.join(f.home, 'gamma.json');
  const document = JSON.parse(await readFile(filename, 'utf8'));
  document.mcp.servers = { type: 'local', command: ['personal-server'] };
  await writeFile(filename, JSON.stringify(document));
  await assert.rejects(planUpdate(f.home), /contains non-entry values/);
  assert.deepEqual(JSON.parse(await readFile(filename, 'utf8')), document);
});

for (const harness of ['beta', 'alpha', 'gamma']) test(`${harness}: an agent without capabilities installs, updates and removes`, async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'agent', 'minimal');
  await install(f.source, f.home, harness, ['agent:minimal']);
  assert.deepEqual((await installationStatus(f.home)).drift, []);
  const restored = (await readInstallation(f.home))!.items.get('agent:minimal')!.entity;
  assert.ok(restored instanceof AgenticDevItem);
  assert.equal(restored.deriveValue('$agent.name'), 'minimal');
  assert.equal((await planUpdate(f.home)).changes.length, 0);
  await applyPlan(await planRemove(f.home, [], true));
  assert.equal(await readInstallation(f.home), null, 'a fully removed installation leaves no state file');
  const nativePath = primaryOutput(await profiles.load(harness), 'agent').path!.replace('{name}', 'minimal');
  await assert.rejects(lstat(path.join(f.home, nativePath)), { code: 'ENOENT' });
});
