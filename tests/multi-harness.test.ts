import test from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync } from 'node:fs';
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';
import { completeCollection, fixture, writeEntity } from './helpers.js';
import { loadSource } from '../src/lib/source.js';
import {
  applyPlan, checkUpdates, installationStatus, installationStatuses, listInstallations, planInstall, planRemove, planSnapshot, planUpdate, readInstallation,
} from '../src/lib/installation.js';
import { recoverInstallation } from '../src/lib/storage.js';
import { loadHarness } from '../src/lib/harness.js';
import type { Harness } from '../src/models/harness.js';

async function install(source: string, root: string, harness: string): Promise<void> {
  await applyPlan(await planInstall(await loadSource(source), ['plugin:review-kit'], { root, harness }));
}
const exists = (file: string): Promise<boolean> => readFile(file).then(() => true, () => false);
const stateDirectory = (root: string): string => path.join(root, '.ai-dev-tooling/state');

test('two harnesses share one root with separate state, status, update and removal', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'claude-code');
  await install(f.source, f.home, 'codex');
  assert.deepEqual((await readdir(stateDirectory(f.home))).sort(), ['claude-code.yaml', 'codex.yaml']);
  assert.equal(await exists(path.join(f.home, '.ai-dev-tooling/state.yaml')), false);
  assert.deepEqual((await listInstallations(f.home)).map(state => [state.harness, state.schemaVersion]), [['claude-code', 4], ['codex', 4]]);
  assert.deepEqual((await installationStatuses(f.home)).map(status => status.installed && status.harness), ['claude-code', 'codex']);
  await assert.rejects(readInstallation(f.home), /claude-code, codex/);
  await assert.rejects(planUpdate(f.home), /specify --harness/);
  await assert.rejects(installationStatus(f.home), /specify --harness/);
  assert.deepEqual((await checkUpdates(f.home, 'codex')).updates, []);
  assert.equal((await planUpdate(f.home, 'claude-code')).changes.length, 0);

  const codexOutputs = (await readInstallation(f.home, 'codex'))!.outputs.filter(output => output.kind !== 'directory').map(output => output.path);
  await applyPlan(await planRemove(f.home, [], true, 'claude-code'));
  assert.equal(await exists(path.join(stateDirectory(f.home), 'claude-code.yaml')), false, 'a harness with nothing left drops its state file');
  assert.deepEqual((await installationStatuses(f.home)).map(status => status.installed && status.harness), ['codex']);
  assert.deepEqual((await installationStatus(f.home, 'codex')).drift, []);
  for (const output of codexOutputs) assert.equal(await exists(path.join(f.home, output)), true, output);
});

test('a single state is inferred when no harness is given', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'codex');
  assert.equal((await readInstallation(f.home))!.harness, 'codex');
  assert.equal((await planUpdate(f.home)).next.harness, 'codex');
  assert.equal((await installationStatus(f.home)).installed, true);
});

test('a path owned by another harness state is a conflict naming that harness', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'codex');
  const states = stateDirectory(f.home);
  const text = (await readFile(path.join(states, 'codex.yaml'), 'utf8')).replace('harness: codex', 'harness: other-tool');
  await rm(path.join(states, 'codex.yaml'));
  await writeFile(path.join(states, 'other-tool.yaml'), text);
  const plan = await planInstall(await loadSource(f.source), ['plugin:review-kit'], { root: f.home, harness: 'codex' });
  assert.ok(plan.conflicts.some(conflict => conflict === 'Path owned by harness other-tool: .codex/agents/reviewer.toml'), plan.conflicts.join('\n'));
  await assert.rejects(applyPlan(plan), /Conflicts/);
});

test('an interrupted second-harness install recovers without touching the first harness', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'codex');
  const state = await readFile(path.join(stateDirectory(f.home), 'codex.yaml'));
  const plan = await planInstall(await loadSource(f.source), ['plugin:review-kit'], { root: f.home, harness: 'claude-code' });
  assert.deepEqual(plan.conflicts, []);
  await assert.rejects(applyPlan(plan, { failAfter: plan.changes.length - 1, simulateCrash: true }), /Injected/);
  assert.equal(await recoverInstallation(f.home), true);
  assert.equal(await readInstallation(f.home, 'claude-code'), null);
  assert.deepEqual(await readFile(path.join(stateDirectory(f.home), 'codex.yaml')), state);
  assert.deepEqual((await installationStatus(f.home, 'codex')).drift, []);
  await install(f.source, f.home, 'claude-code');
  assert.equal((await listInstallations(f.home)).length, 2);
});

/** Rewrite a fresh codex install as a schema 3 root: whole-block ownership, no section delimiters, state.yaml. */
async function legacyRoot(source: string, root: string): Promise<void> {
  await install(source, root, 'codex');
  const current = path.join(stateDirectory(root), 'codex.yaml');
  const state = parseYaml(await readFile(current, 'utf8')) as { schemaVersion: number; outputs: Record<string, unknown>[] };
  const instructions = path.join(root, 'AGENTS.md');
  const text = await readFile(instructions, 'utf8');
  const bodies = text.slice(text.indexOf('<!-- ai-dev-tooling:begin -->\n') + 30, text.indexOf('<!-- ai-dev-tooling:end -->')).split('<!--adt-->\n').slice(1);
  const content = `\n${bodies.join('\n').trim()}\n`;
  await writeFile(instructions, `<!-- ai-dev-tooling:begin -->${content}<!-- ai-dev-tooling:end -->`);
  state.schemaVersion = 3;
  state.outputs = state.outputs.map(output => output.kind === 'block' ? { kind: 'block', path: output.path, digest: 'a'.repeat(64), content } : output);
  await writeFile(path.join(root, '.ai-dev-tooling/state.yaml'), stringifyYaml(state), { mode: 0o600 });
  await rm(stateDirectory(root), { recursive: true });
}

test('a legacy state is read for its harness and migrated by the next install of that harness', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await legacyRoot(f.source, f.home);
  assert.equal((await readInstallation(f.home, 'codex'))!.schemaVersion, 4);
  assert.equal(await readInstallation(f.home, 'claude-code'), null);
  assert.equal((await installationStatus(f.home, 'codex')).installed, true);
  assert.equal((await installationStatus(f.home)).installed, true);
  const plan = await planInstall(await loadSource(f.source), ['plugin:review-kit'], { root: f.home, harness: 'codex' });
  assert.ok(plan.changes.some(change => change.path === '.ai-dev-tooling/state/codex.yaml' && change.before === null));
  assert.ok(plan.changes.some(change => change.path === '.ai-dev-tooling/state.yaml' && change.after === null));
  await applyPlan(plan);
  assert.equal(await exists(path.join(f.home, '.ai-dev-tooling/state.yaml')), false);
  assert.match(await readFile(path.join(stateDirectory(f.home), 'codex.yaml'), 'utf8'), /schemaVersion: 4/);
  assert.deepEqual((await installationStatus(f.home, 'codex')).drift, []);
});

test('removing the last selection of a legacy state deletes both state files', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await legacyRoot(f.source, f.home);
  await applyPlan(await planRemove(f.home, [], true, 'codex'));
  assert.equal(await exists(path.join(f.home, '.ai-dev-tooling/state.yaml')), false);
  assert.equal(await readInstallation(f.home, 'codex'), null);
  assert.deepEqual(await listInstallations(f.home), []);
});

test('a different harness refuses to install over a legacy state and names the legacy harness', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await legacyRoot(f.source, f.home);
  await assert.rejects(planInstall(await loadSource(f.source), ['plugin:review-kit'], { root: f.home, harness: 'claude-code' }), /legacy installation for codex/);
  assert.equal(await exists(path.join(f.home, '.ai-dev-tooling/state.yaml')), true);
});

test('the reader rejects unknown schema versions and mismatched state file names', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'codex');
  const file = path.join(stateDirectory(f.home), 'codex.yaml');
  const text = await readFile(file, 'utf8');
  await writeFile(file, text.replace('schemaVersion: 4', 'schemaVersion: 5'));
  await assert.rejects(readInstallation(f.home, 'codex'), /Unsupported installer state/);
  await writeFile(file, text.replace('schemaVersion: 4', 'schemaVersion: 3'));
  await assert.rejects(readInstallation(f.home, 'codex'), /Unsupported installer state/);
  await writeFile(file, text);
  await mkdir(stateDirectory(f.home), { recursive: true });
  await rename(file, path.join(stateDirectory(f.home), 'claude-code.yaml'));
  await assert.rejects(readInstallation(f.home, 'claude-code'), /does not match its harness/);
});

async function installRoots(source: string, root: string, harness: string, roots: string[]): Promise<void> {
  await applyPlan(await planInstall(await loadSource(source), roots, { root, harness }));
}
const instructionsOf = (root: string): Promise<string> => readFile(path.join(root, 'AGENTS.md'), 'utf8');
const sectionNames = (text: string): string[] => [...text.matchAll(/<!--adt-->\n## (\S+)/g)].map(match => match[1]);

test('two harnesses installing the same rule share one section and the block does not grow', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'codex');
  const first = await instructionsOf(f.home);
  assert.deepEqual(sectionNames(first), ['quality']);
  await install(f.source, f.home, 'opencode');
  assert.equal(await instructionsOf(f.home), first);
  assert.deepEqual((await installationStatuses(f.home)).map(status => status.drift), [[], []]);
  await applyPlan(await planRemove(f.home, [], true, 'opencode'));
  assert.equal(await instructionsOf(f.home), first, 'the shared rule stays while codex lists it');
  assert.deepEqual((await installationStatus(f.home, 'codex')).drift, []);
  await applyPlan(await planRemove(f.home, [], true, 'codex'));
  assert.equal(await exists(path.join(f.home, 'AGENTS.md')), false, 'the last owner removes the block and the file it created');
});

test('removing the first owner keeps the shared section for the remaining harness', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'codex');
  await install(f.source, f.home, 'opencode');
  const before = await instructionsOf(f.home);
  await applyPlan(await planRemove(f.home, [], true, 'codex'));
  assert.equal(await instructionsOf(f.home), before);
  assert.deepEqual((await installationStatus(f.home, 'opencode')).drift, []);
  await applyPlan(await planUpdate(f.home, 'opencode'));
  await applyPlan(await planRemove(f.home, [], true, 'opencode'));
  assert.equal(await exists(path.join(f.home, 'AGENTS.md')), false);
});

test('rules unique to one harness appear once and leave with it; order is by rule name whatever the install order', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await writeEntity(f.source, 'rule', 'alpha'); await writeEntity(f.source, 'rule', 'zeta');
  const other = path.join(f.root, 'reverse');
  await installRoots(f.source, f.home, 'codex', ['plugin:review-kit', 'rule:zeta']);
  await installRoots(f.source, f.home, 'opencode', ['plugin:review-kit', 'rule:alpha']);
  await installRoots(f.source, other, 'opencode', ['plugin:review-kit', 'rule:alpha']);
  await installRoots(f.source, other, 'codex', ['plugin:review-kit', 'rule:zeta']);
  const text = await instructionsOf(f.home);
  assert.deepEqual(sectionNames(text), ['alpha', 'quality', 'zeta']);
  assert.equal(await instructionsOf(other), text);
  await applyPlan(await planRemove(f.home, [], true, 'codex'));
  assert.deepEqual(sectionNames(await instructionsOf(f.home)), ['alpha', 'quality']);
  assert.deepEqual((await installationStatus(f.home, 'opencode')).drift, []);
});

test('an edited section is a conflict for every harness that lists it', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'codex');
  await install(f.source, f.home, 'opencode');
  const instructions = path.join(f.home, 'AGENTS.md');
  await writeFile(instructions, (await instructionsOf(f.home)).replace('Verify observable behavior.', 'Personal changed rule.'));
  for (const harness of ['codex', 'opencode']) {
    const [message] = (await planRemove(f.home, [], true, harness)).conflicts;
    assert.equal(message, 'Modified or unmanaged instruction block: AGENTS.md (section quality was edited (listed by codex, opencode); restore the section text or delete the section from the block, then retry)');
    assert.deepEqual((await installationStatus(f.home, harness)).drift, ['AGENTS.md']);
  }
});

test('an interrupted shared-block install recovers to the first harness block', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await writeEntity(f.source, 'rule', 'alpha');
  await install(f.source, f.home, 'codex');
  const first = await instructionsOf(f.home);
  const plan = await planInstall(await loadSource(f.source), ['plugin:review-kit', 'rule:alpha'], { root: f.home, harness: 'opencode' });
  assert.deepEqual(plan.conflicts, []);
  await assert.rejects(applyPlan(plan, { failAfter: plan.changes.length - 1, simulateCrash: true }), /Injected/);
  assert.equal(await recoverInstallation(f.home), true);
  assert.equal(await instructionsOf(f.home), first);
  assert.equal(await readInstallation(f.home, 'opencode'), null);
});

test('a legacy whole-block state is read and migrated to per-rule ownership on the next write', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await legacyRoot(f.source, f.home);
  assert.deepEqual((await installationStatus(f.home, 'codex')).drift, []);
  await applyPlan(await planUpdate(f.home, 'codex'));
  assert.deepEqual(sectionNames(await instructionsOf(f.home)), ['quality']);
  const block = (await readInstallation(f.home, 'codex'))!.outputs.find(output => output.kind === 'block');
  assert.ok(block && block.kind === 'block' && block.content === undefined && block.sections.map(section => section.name).join() === 'quality');
  await install(f.source, f.home, 'opencode');
  assert.deepEqual((await installationStatuses(f.home)).map(status => status.drift), [[], []]);
});

test('config entries owned by another harness state are a conflict, other entries are not', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'codex');
  const states = stateDirectory(f.home);
  const text = (await readFile(path.join(states, 'codex.yaml'), 'utf8')).replace('harness: codex', 'harness: other-tool');
  await rm(path.join(states, 'codex.yaml'));
  await writeFile(path.join(states, 'other-tool.yaml'), text);
  const plan = await planInstall(await loadSource(f.source), ['plugin:review-kit'], { root: f.home, harness: 'codex' });
  assert.ok(plan.conflicts.includes('Configuration entries owned by harness other-tool: .codex/config.toml:search'), plan.conflicts.join('\n'));
  const reduced = parseYaml(text) as { outputs: { kind: string; entries?: Record<string, unknown> }[] };
  for (const output of reduced.outputs) if (output.kind === 'config') output.entries = { unrelated: output.entries?.search };
  await writeFile(path.join(states, 'other-tool.yaml'), stringifyYaml(reduced));
  const again = await planInstall(await loadSource(f.source), ['plugin:review-kit'], { root: f.home, harness: 'codex' });
  assert.ok(!again.conflicts.some(conflict => conflict.startsWith('Configuration entries owned')), again.conflicts.join('\n'));
});

test('the composed block adds at most 30 bytes per rule and does not grow with a second harness', async t => {
  const f = await fixture(t);
  const bundled = await loadSource(fileURLToPath(new URL('../../bundled/', import.meta.url)));
  const rules = [...bundled.items.values()].filter(item => item.definition.kind === 'rule' && item.definition.activation.mode === 'always').map(item => item.id);
  assert.ok(rules.length >= 10);
  await installRoots(fileURLToPath(new URL('../../bundled/', import.meta.url)), f.home, 'codex', rules);
  const text = await instructionsOf(f.home);
  const inner = text.slice(text.indexOf('<!-- ai-dev-tooling:begin -->') + '<!-- ai-dev-tooling:begin -->'.length, text.indexOf('<!-- ai-dev-tooling:end -->'));
  const sections = inner.slice(1).split('<!--adt-->\n').slice(1);
  assert.equal(sections.length, rules.length);
  const overhead = inner.length - sections.reduce((sum, section) => sum + section.length, 0);
  assert.ok(overhead <= 30 * rules.length, `overhead ${overhead} bytes for ${rules.length} rules`);
  await installRoots(fileURLToPath(new URL('../../bundled/', import.meta.url)), f.home, 'opencode', rules);
  assert.equal((await instructionsOf(f.home)).length, text.length);
});

test('removing a harness re-renders a shared section from the one remaining contributor', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await writeEntity(f.source, 'rule', 'linked', { dependencies: ['skill:inspect'] });
  const linked = async (root: string, dir: string): Promise<boolean> => (await instructionsOf(root)).includes(`${dir}/skills/inspect/SKILL.md`);
  await installRoots(f.source, f.home, 'codex', ['plugin:review-kit', 'rule:linked']);
  await installRoots(f.source, f.home, 'opencode', ['plugin:review-kit', 'rule:linked']);
  assert.equal(await linked(f.home, '.agents'), true, 'the first owner text wins while two harnesses list the rule');
  assert.equal(await linked(f.home, '.opencode'), false);
  await applyPlan(await planRemove(f.home, [], true, 'codex'));
  assert.equal(await linked(f.home, '.opencode'), true);
  assert.equal(await linked(f.home, '.agents'), false);
  assert.deepEqual((await installationStatus(f.home, 'opencode')).drift, []);
  assert.deepEqual((await planUpdate(f.home, 'opencode')).conflicts, []);
});

test('the primary contributor (first harness by name) refreshes a shared section; install order does not change the block', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await writeEntity(f.source, 'rule', 'linked', { dependencies: ['skill:inspect'] });
  const roots = ['plugin:review-kit', 'rule:linked'];
  const reversed = path.join(f.root, 'reversed');
  await installRoots(f.source, f.home, 'codex', roots); await installRoots(f.source, f.home, 'opencode', roots);
  await installRoots(f.source, reversed, 'opencode', roots); await installRoots(f.source, reversed, 'codex', roots);
  const block = await instructionsOf(f.home);
  assert.equal(await instructionsOf(reversed), block, 'codex is primary whichever harness installed first');
  assert.match(block, /\.agents\/skills\/inspect\/SKILL\.md/);
  assert.deepEqual((await installationStatuses(reversed)).map(status => status.drift), [[], []]);

  assert.deepEqual((await planUpdate(f.home, 'opencode')).notes.filter(note => note.includes('is shared')), [], 'only rewritten links differ, so no note');
  await writeEntity(f.source, 'rule', 'linked', { dependencies: ['skill:inspect'], instructions: 'Changed shared text.' });
  const secondary = await planUpdate(f.home, 'opencode');
  assert.ok(secondary.notes.includes('rule linked is shared; update --harness codex to refresh it'), secondary.notes.join('\n'));
  await applyPlan(secondary);
  assert.equal(await instructionsOf(f.home), block, 'a non-primary update keeps the section text');
  const primary = await planUpdate(f.home, 'codex');
  assert.ok(!primary.notes.some(note => note.includes('is shared')));
  await applyPlan(primary);
  const refreshed = await instructionsOf(f.home);
  assert.match(refreshed, /Changed shared text\./);
  assert.deepEqual((await installationStatuses(f.home)).map(status => status.drift), [[], []], 'other contributors are rebased in the same change set');
});

test('a concurrent edit to a state that planning would rewrite fails the plan', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await writeEntity(f.source, 'rule', 'linked', { dependencies: ['skill:inspect'] });
  const roots = ['plugin:review-kit', 'rule:linked'];
  await installRoots(f.source, f.home, 'codex', roots); await installRoots(f.source, f.home, 'opencode', roots);
  const previous = (await readInstallation(f.home, 'codex'))!;
  const profile = await loadHarness('codex');
  const racing = Object.assign(Object.create(profile) as Harness, {
    forScope: (scope: Parameters<Harness['forScope']>[0]) => { appendFileSync(path.join(stateDirectory(f.home), 'opencode.yaml'), '# edited elsewhere\n'); return profile.forScope(scope); },
  });
  await assert.rejects(planSnapshot(f.home, { ...previous, roots: [], items: new Map() }, previous, racing), /state changed during planning: \.ai-dev-tooling\/state\/opencode\.yaml/);
});

test('stray or misnamed files in the state directory are reported by name with a fix', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'codex');
  const states = stateDirectory(f.home);
  await writeFile(path.join(states, 'notes.txt'), 'hello');
  await assert.rejects(listInstallations(f.home), /\.ai-dev-tooling\/state\/notes\.txt.*move or delete it/);
  await rm(path.join(states, 'notes.txt'));
  await writeFile(path.join(states, 'broken.yaml'), 'schemaVersion: [');
  await assert.rejects(listInstallations(f.home), /state\/broken\.yaml.*Fix or remove that file/);
  await rm(path.join(states, 'broken.yaml'));
  await rename(path.join(states, 'codex.yaml'), path.join(states, 'misnamed.yaml'));
  await assert.rejects(listInstallations(f.home), /state\/misnamed\.yaml.*rename it to \.ai-dev-tooling\/state\/codex\.yaml/);
});

test('a missing or foreign section is named in the conflict', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'codex');
  const text = await instructionsOf(f.home);
  await writeFile(path.join(f.home, 'AGENTS.md'), text.replace('<!--adt-->\n## quality', 'my own heading\n<!--adt-->\n## quality'));
  assert.match((await planRemove(f.home, [], true, 'codex')).conflicts[0], /AGENTS\.md \(the block holds text that is not a rule section.*then retry\)$/);
  await writeFile(path.join(f.home, 'AGENTS.md'), text.replace(/<!--adt-->\n## quality[\s\S]*<!-- ai-dev-tooling:end -->/, '<!--adt-->\n## other\nx\n<!-- ai-dev-tooling:end -->'));
  assert.match((await planRemove(f.home, [], true, 'codex')).conflicts[0], /section other was edited \(listed by no harness\); section quality is missing \(listed by codex\); restore/);
});
