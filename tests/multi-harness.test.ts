import test from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync } from 'node:fs';
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';
import { completeCollection, fixture, installationWith, writeEntity } from './helpers.js';
import { loadSource } from '../src/lib/source.js';
import { lifecycleProfiles } from './fixtures/profile-variants.js';
const profiles = lifecycleProfiles();
const {
  applyPlan, checkUpdates, installationStatus, installationStatuses, listInstallations, planInstall, planRemove, planSnapshot, planUpdate, readInstallation,
} = installationWith(profiles);
import { recoverInstallation } from '../src/lib/storage.js';
import type { Harness } from '../src/models/harness.js';

async function install(source: string, root: string, harness: string): Promise<void> {
  await applyPlan(await planInstall(await loadSource(source), ['bundle:review-kit'], { root, harness }));
}
const exists = (file: string): Promise<boolean> => readFile(file).then(() => true, () => false);
const stateDirectory = (root: string): string => path.join(root, '.ai-dev-tooling/state');

test('two harnesses share one root with separate state, status, update and removal', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'alpha');
  await install(f.source, f.home, 'beta');
  assert.deepEqual((await readdir(stateDirectory(f.home))).sort(), ['alpha.yaml', 'beta.yaml']);
  assert.equal(await exists(path.join(f.home, '.ai-dev-tooling/state.yaml')), false);
  assert.deepEqual((await listInstallations(f.home)).map(state => [state.harness, state.schemaVersion]), [['alpha', 4], ['beta', 4]]);
  assert.deepEqual((await installationStatuses(f.home)).map(status => status.installed && status.harness), ['alpha', 'beta']);
  await assert.rejects(readInstallation(f.home), /alpha, beta/);
  await assert.rejects(planUpdate(f.home), /specify --harness/);
  await assert.rejects(installationStatus(f.home), /specify --harness/);
  assert.deepEqual((await checkUpdates(f.home, 'beta')).updates, []);
  assert.equal((await planUpdate(f.home, 'alpha')).changes.length, 0);

  const betaOutputs = (await readInstallation(f.home, 'beta'))!.outputs.filter(output => output.kind !== 'directory').map(output => output.path);
  await applyPlan(await planRemove(f.home, [], true, 'alpha'));
  assert.equal(await exists(path.join(stateDirectory(f.home), 'alpha.yaml')), false, 'a harness with nothing left drops its state file');
  assert.deepEqual((await installationStatuses(f.home)).map(status => status.installed && status.harness), ['beta']);
  assert.deepEqual((await installationStatus(f.home, 'beta')).drift, []);
  for (const output of betaOutputs) assert.equal(await exists(path.join(f.home, output)), true, output);
});

test('a single state is inferred when no harness is given', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'beta');
  assert.equal((await readInstallation(f.home))!.harness, 'beta');
  assert.equal((await planUpdate(f.home)).next.harness, 'beta');
  assert.equal((await installationStatus(f.home)).installed, true);
});

test('a path owned by another harness state is a conflict naming that harness', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'beta');
  const states = stateDirectory(f.home);
  const text = (await readFile(path.join(states, 'beta.yaml'), 'utf8')).replace('harness: beta', 'harness: other-tool');
  await rm(path.join(states, 'beta.yaml'));
  await writeFile(path.join(states, 'other-tool.yaml'), text);
  const plan = await planInstall(await loadSource(f.source), ['bundle:review-kit'], { root: f.home, harness: 'beta' });
  assert.ok(plan.conflicts.some(conflict => conflict === 'Path owned by harness other-tool: .beta/agents/reviewer.toml'), plan.conflicts.join('\n'));
  await assert.rejects(applyPlan(plan), /Conflicts/);
});

test('an interrupted second-harness install recovers without touching the first harness', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'beta');
  const state = await readFile(path.join(stateDirectory(f.home), 'beta.yaml'));
  const plan = await planInstall(await loadSource(f.source), ['bundle:review-kit'], { root: f.home, harness: 'alpha' });
  assert.deepEqual(plan.conflicts, []);
  await assert.rejects(applyPlan(plan, { failAfter: plan.changes.length - 1, simulateCrash: true }), /Injected/);
  assert.equal(await recoverInstallation(f.home), true);
  assert.equal(await readInstallation(f.home, 'alpha'), null);
  assert.deepEqual(await readFile(path.join(stateDirectory(f.home), 'beta.yaml')), state);
  assert.deepEqual((await installationStatus(f.home, 'beta')).drift, []);
  await install(f.source, f.home, 'alpha');
  assert.equal((await listInstallations(f.home)).length, 2);
});

/** Rewrite a fresh beta install as a schema 3 root: whole-block ownership, no section delimiters, state.yaml. */
async function legacyRoot(source: string, root: string): Promise<void> {
  await install(source, root, 'beta');
  const current = path.join(stateDirectory(root), 'beta.yaml');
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
  assert.equal((await readInstallation(f.home, 'beta'))!.schemaVersion, 4);
  assert.equal(await readInstallation(f.home, 'alpha'), null);
  assert.equal((await installationStatus(f.home, 'beta')).installed, true);
  assert.equal((await installationStatus(f.home)).installed, true);
  const plan = await planInstall(await loadSource(f.source), ['bundle:review-kit'], { root: f.home, harness: 'beta' });
  assert.ok(plan.changes.some(change => change.path === '.ai-dev-tooling/state/beta.yaml' && change.before === null));
  assert.ok(plan.changes.some(change => change.path === '.ai-dev-tooling/state.yaml' && change.after === null));
  await applyPlan(plan);
  assert.equal(await exists(path.join(f.home, '.ai-dev-tooling/state.yaml')), false);
  assert.match(await readFile(path.join(stateDirectory(f.home), 'beta.yaml'), 'utf8'), /schemaVersion: 4/);
  assert.deepEqual((await installationStatus(f.home, 'beta')).drift, []);
});

test('removing the last selection of a legacy state deletes both state files', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await legacyRoot(f.source, f.home);
  await applyPlan(await planRemove(f.home, [], true, 'beta'));
  assert.equal(await exists(path.join(f.home, '.ai-dev-tooling/state.yaml')), false);
  assert.equal(await readInstallation(f.home, 'beta'), null);
  assert.deepEqual(await listInstallations(f.home), []);
});

test('a different harness refuses to install over a legacy state and names the legacy harness', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await legacyRoot(f.source, f.home);
  await assert.rejects(planInstall(await loadSource(f.source), ['bundle:review-kit'], { root: f.home, harness: 'alpha' }), /legacy installation for beta/);
  assert.equal(await exists(path.join(f.home, '.ai-dev-tooling/state.yaml')), true);
});

test('the reader rejects unknown schema versions and mismatched state file names', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'beta');
  const file = path.join(stateDirectory(f.home), 'beta.yaml');
  const text = await readFile(file, 'utf8');
  await writeFile(file, text.replace('schemaVersion: 4', 'schemaVersion: 5'));
  await assert.rejects(readInstallation(f.home, 'beta'), /Unsupported installer state/);
  await writeFile(file, text.replace('schemaVersion: 4', 'schemaVersion: 3'));
  await assert.rejects(readInstallation(f.home, 'beta'), /Unsupported installer state/);
  await writeFile(file, text);
  await mkdir(stateDirectory(f.home), { recursive: true });
  await rename(file, path.join(stateDirectory(f.home), 'alpha.yaml'));
  await assert.rejects(readInstallation(f.home, 'alpha'), /does not match its harness/);
});

async function installRoots(source: string, root: string, harness: string, roots: string[]): Promise<void> {
  await applyPlan(await planInstall(await loadSource(source), roots, { root, harness }));
}
const instructionsOf = (root: string): Promise<string> => readFile(path.join(root, 'AGENTS.md'), 'utf8');
const sectionNames = (text: string): string[] => [...text.matchAll(/<!--adt-->\n## (\S+)/g)].map(match => match[1]);

test('two harnesses installing the same rule share one section and the block does not grow', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'beta');
  const first = await instructionsOf(f.home);
  assert.deepEqual(sectionNames(first), ['quality']);
  await install(f.source, f.home, 'gamma');
  assert.equal(await instructionsOf(f.home), first);
  assert.deepEqual((await installationStatuses(f.home)).map(status => status.drift), [[], []]);
  await applyPlan(await planRemove(f.home, [], true, 'gamma'));
  assert.equal(await instructionsOf(f.home), first, 'the shared rule stays while beta lists it');
  assert.deepEqual((await installationStatus(f.home, 'beta')).drift, []);
  await applyPlan(await planRemove(f.home, [], true, 'beta'));
  assert.equal(await exists(path.join(f.home, 'AGENTS.md')), false, 'the last owner removes the block and the file it created');
});

test('removing the first owner keeps the shared section for the remaining harness', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'beta');
  await install(f.source, f.home, 'gamma');
  const before = await instructionsOf(f.home);
  await applyPlan(await planRemove(f.home, [], true, 'beta'));
  assert.equal(await instructionsOf(f.home), before);
  assert.deepEqual((await installationStatus(f.home, 'gamma')).drift, []);
  await applyPlan(await planUpdate(f.home, 'gamma'));
  await applyPlan(await planRemove(f.home, [], true, 'gamma'));
  assert.equal(await exists(path.join(f.home, 'AGENTS.md')), false);
});

test('rules unique to one harness appear once and leave with it; order is by rule name whatever the install order', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await writeEntity(f.source, 'rule', 'alpha'); await writeEntity(f.source, 'rule', 'zeta');
  const other = path.join(f.root, 'reverse');
  await installRoots(f.source, f.home, 'beta', ['bundle:review-kit', 'rule:zeta']);
  await installRoots(f.source, f.home, 'gamma', ['bundle:review-kit', 'rule:alpha']);
  await installRoots(f.source, other, 'gamma', ['bundle:review-kit', 'rule:alpha']);
  await installRoots(f.source, other, 'beta', ['bundle:review-kit', 'rule:zeta']);
  const text = await instructionsOf(f.home);
  assert.deepEqual(sectionNames(text), ['alpha', 'quality', 'zeta']);
  assert.equal(await instructionsOf(other), text);
  await applyPlan(await planRemove(f.home, [], true, 'beta'));
  assert.deepEqual(sectionNames(await instructionsOf(f.home)), ['alpha', 'quality']);
  assert.deepEqual((await installationStatus(f.home, 'gamma')).drift, []);
});

test('an edited section is a conflict for every harness that lists it', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'beta');
  await install(f.source, f.home, 'gamma');
  const instructions = path.join(f.home, 'AGENTS.md');
  await writeFile(instructions, (await instructionsOf(f.home)).replace('Verify observable behavior.', 'Personal changed rule.'));
  for (const harness of ['beta', 'gamma']) {
    const [message] = (await planRemove(f.home, [], true, harness)).conflicts;
    assert.equal(message, 'Modified or unmanaged instruction block: AGENTS.md (section quality was edited (listed by beta, gamma); restore the section text or delete the section from the block, then retry)');
    assert.deepEqual((await installationStatus(f.home, harness)).drift, ['AGENTS.md']);
  }
});

test('a block whose markers were rewritten away is reported as such by status and as a conflict by remove', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'beta');
  const instructions = path.join(f.home, 'AGENTS.md');
  const rewritten = (await instructionsOf(f.home)).replace('<!-- ai-dev-tooling:begin -->', '<!-- other-tool:start -->').replace('<!-- ai-dev-tooling:end -->', '');
  await writeFile(instructions, rewritten);
  const status = await installationStatus(f.home, 'beta');
  assert.deepEqual(status.drift, ['AGENTS.md']);
  assert.match(status.driftReasons[0], /^AGENTS\.md: the <!-- ai-dev-tooling:begin --> and <!-- ai-dev-tooling:end --> markers were not found; the file was likely rewritten by another tool$/);
  const [message] = (await planRemove(f.home, [], true, 'beta')).conflicts;
  assert.match(message, /^Modified or unmanaged instruction block: AGENTS\.md \(the <!-- ai-dev-tooling:begin --> and <!-- ai-dev-tooling:end --> markers were not found; .*restore the markers/);
});

test('an edited section is named in the status drift reasons', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'beta');
  await writeFile(path.join(f.home, 'AGENTS.md'), (await instructionsOf(f.home)).replace('Verify observable behavior.', 'Personal changed rule.'));
  assert.deepEqual((await installationStatus(f.home, 'beta')).driftReasons, ['AGENTS.md: section quality was edited']);
});

test('an interrupted shared-block install recovers to the first harness block', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await writeEntity(f.source, 'rule', 'alpha');
  await install(f.source, f.home, 'beta');
  const first = await instructionsOf(f.home);
  const plan = await planInstall(await loadSource(f.source), ['bundle:review-kit', 'rule:alpha'], { root: f.home, harness: 'gamma' });
  assert.deepEqual(plan.conflicts, []);
  await assert.rejects(applyPlan(plan, { failAfter: plan.changes.length - 1, simulateCrash: true }), /Injected/);
  assert.equal(await recoverInstallation(f.home), true);
  assert.equal(await instructionsOf(f.home), first);
  assert.equal(await readInstallation(f.home, 'gamma'), null);
});

test('a legacy whole-block state is read and migrated to per-rule ownership on the next write', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await legacyRoot(f.source, f.home);
  assert.deepEqual((await installationStatus(f.home, 'beta')).drift, []);
  await applyPlan(await planUpdate(f.home, 'beta'));
  assert.deepEqual(sectionNames(await instructionsOf(f.home)), ['quality']);
  const block = (await readInstallation(f.home, 'beta'))!.outputs.find(output => output.kind === 'block');
  assert.ok(block && block.kind === 'block' && block.content === undefined && block.sections.map(section => section.name).join() === 'quality');
  await install(f.source, f.home, 'gamma');
  assert.deepEqual((await installationStatuses(f.home)).map(status => status.drift), [[], []]);
});

test('config entries owned by another harness state are a conflict, other entries are not', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'beta');
  const states = stateDirectory(f.home);
  const text = (await readFile(path.join(states, 'beta.yaml'), 'utf8')).replace('harness: beta', 'harness: other-tool');
  await rm(path.join(states, 'beta.yaml'));
  await writeFile(path.join(states, 'other-tool.yaml'), text);
  const plan = await planInstall(await loadSource(f.source), ['bundle:review-kit'], { root: f.home, harness: 'beta' });
  assert.ok(plan.conflicts.includes('Configuration entries owned by harness other-tool: .beta/config.toml:search'), plan.conflicts.join('\n'));
  const reduced = parseYaml(text) as { outputs: { kind: string; entries?: Record<string, unknown> }[] };
  for (const output of reduced.outputs) if (output.kind === 'config') output.entries = { unrelated: output.entries?.search };
  await writeFile(path.join(states, 'other-tool.yaml'), stringifyYaml(reduced));
  const again = await planInstall(await loadSource(f.source), ['bundle:review-kit'], { root: f.home, harness: 'beta' });
  assert.ok(!again.conflicts.some(conflict => conflict.startsWith('Configuration entries owned')), again.conflicts.join('\n'));
});

test('the composed block adds at most 30 bytes per rule and does not grow with a second harness', async t => {
  const f = await fixture(t);
  const rules = Array.from({ length: 12 }, (_, index) => `rule:always-${index}`);
  for (let index = 0; index < rules.length; index++) await writeEntity(f.source, 'rule', `always-${index}`, { instructions: `Always-on fixture ${index}.\n\n## Nested details\nRetain section boundaries.` });
  await installRoots(f.source, f.home, 'beta', rules);
  const text = await instructionsOf(f.home);
  const inner = text.slice(text.indexOf('<!-- ai-dev-tooling:begin -->') + '<!-- ai-dev-tooling:begin -->'.length, text.indexOf('<!-- ai-dev-tooling:end -->'));
  const sections = inner.slice(1).split('<!--adt-->\n').slice(1);
  assert.equal(sections.length, rules.length);
  const overhead = inner.length - sections.reduce((sum, section) => sum + section.length, 0);
  assert.ok(overhead <= 30 * rules.length, `overhead ${overhead} bytes for ${rules.length} rules`);
  await installRoots(f.source, f.home, 'gamma', rules);
  assert.equal((await instructionsOf(f.home)).length, text.length);
});

test('removing a harness re-renders a shared section from the one remaining contributor', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await writeEntity(f.source, 'rule', 'linked', { dependencies: ['skill:inspect'] });
  const linked = async (root: string, dir: string): Promise<boolean> => (await instructionsOf(root)).includes(`${dir}/skills/inspect/SKILL.md`);
  await installRoots(f.source, f.home, 'beta', ['bundle:review-kit', 'rule:linked']);
  await installRoots(f.source, f.home, 'gamma', ['bundle:review-kit', 'rule:linked']);
  assert.equal(await linked(f.home, '.shared'), true, 'the first owner text wins while two harnesses list the rule');
  assert.equal(await linked(f.home, '.gamma'), false);
  await applyPlan(await planRemove(f.home, [], true, 'beta'));
  assert.equal(await linked(f.home, '.gamma'), true);
  assert.equal(await linked(f.home, '.shared'), false);
  assert.deepEqual((await installationStatus(f.home, 'gamma')).drift, []);
  assert.deepEqual((await planUpdate(f.home, 'gamma')).conflicts, []);
});

test('the primary contributor (first harness by name) refreshes a shared section; install order does not change the block', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await writeEntity(f.source, 'rule', 'linked', { dependencies: ['skill:inspect'] });
  const roots = ['bundle:review-kit', 'rule:linked'];
  const reversed = path.join(f.root, 'reversed');
  await installRoots(f.source, f.home, 'beta', roots); await installRoots(f.source, f.home, 'gamma', roots);
  await installRoots(f.source, reversed, 'gamma', roots); await installRoots(f.source, reversed, 'beta', roots);
  const block = await instructionsOf(f.home);
  assert.equal(await instructionsOf(reversed), block, 'beta is primary whichever harness installed first');
  assert.match(block, /\.shared\/skills\/inspect\/SKILL\.md/);
  assert.deepEqual((await installationStatuses(reversed)).map(status => status.drift), [[], []]);

  assert.deepEqual((await planUpdate(f.home, 'gamma')).notes.filter(note => note.includes('is shared')), [], 'only rewritten links differ, so no note');
  await writeEntity(f.source, 'rule', 'linked', { dependencies: ['skill:inspect'], instructions: 'Changed shared text.' });
  const secondary = await planUpdate(f.home, 'gamma');
  assert.ok(secondary.notes.includes('rule linked is shared; update --harness beta to refresh it'), secondary.notes.join('\n'));
  await applyPlan(secondary);
  assert.equal(await instructionsOf(f.home), block, 'a non-primary update keeps the section text');
  const primary = await planUpdate(f.home, 'beta');
  assert.ok(!primary.notes.some(note => note.includes('is shared')));
  await applyPlan(primary);
  const refreshed = await instructionsOf(f.home);
  assert.match(refreshed, /Changed shared text\./);
  assert.deepEqual((await installationStatuses(f.home)).map(status => status.drift), [[], []], 'other contributors are rebased in the same change set');
});

test('a concurrent edit to a state that planning would rewrite fails the plan', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await writeEntity(f.source, 'rule', 'linked', { dependencies: ['skill:inspect'] });
  const roots = ['bundle:review-kit', 'rule:linked'];
  await installRoots(f.source, f.home, 'beta', roots); await installRoots(f.source, f.home, 'gamma', roots);
  const previous = (await readInstallation(f.home, 'beta'))!;
  const profile = await profiles.load('beta');
  const racing = Object.assign(Object.create(profile) as Harness, {
    forScope: (scope: Parameters<Harness['forScope']>[0]) => { appendFileSync(path.join(stateDirectory(f.home), 'gamma.yaml'), '# edited elsewhere\n'); return profile.forScope(scope); },
  });
  await assert.rejects(planSnapshot(f.home, { ...previous, roots: [], items: new Map() }, previous, racing), /state changed during planning: \.ai-dev-tooling\/state\/gamma\.yaml/);
});

test('stray or misnamed files in the state directory are reported by name with a fix', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'beta');
  const states = stateDirectory(f.home);
  await writeFile(path.join(states, 'notes.txt'), 'hello');
  await assert.rejects(listInstallations(f.home), /\.ai-dev-tooling\/state\/notes\.txt.*move or delete it/);
  await rm(path.join(states, 'notes.txt'));
  await writeFile(path.join(states, 'broken.yaml'), 'schemaVersion: [');
  await assert.rejects(listInstallations(f.home), /state\/broken\.yaml.*Fix or remove that file/);
  await rm(path.join(states, 'broken.yaml'));
  await rename(path.join(states, 'beta.yaml'), path.join(states, 'misnamed.yaml'));
  await assert.rejects(listInstallations(f.home), /state\/misnamed\.yaml.*rename it to \.ai-dev-tooling\/state\/beta\.yaml/);
});

test('a missing or foreign section is named in the conflict', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'beta');
  const text = await instructionsOf(f.home);
  await writeFile(path.join(f.home, 'AGENTS.md'), text.replace('<!--adt-->\n## quality', 'my own heading\n<!--adt-->\n## quality'));
  assert.match((await planRemove(f.home, [], true, 'beta')).conflicts[0], /AGENTS\.md \(the block holds text that is not a rule section.*then retry\)$/);
  await writeFile(path.join(f.home, 'AGENTS.md'), text.replace(/<!--adt-->\n## quality[\s\S]*<!-- ai-dev-tooling:end -->/, '<!--adt-->\n## other\nx\n<!-- ai-dev-tooling:end -->'));
  assert.match((await planRemove(f.home, [], true, 'beta')).conflicts[0], /section other was edited \(listed by no harness\); section quality is missing \(listed by beta\); restore/);
});

test('a state recorded under an older definition contract is reported as such with the remedy', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await install(f.source, f.home, 'beta');
  const file = path.join(stateDirectory(f.home), 'beta.yaml');
  const text = await readFile(file, 'utf8');
  assert.match(text, /\n {8}kind: skill\n/);
  await writeFile(file, text.replace(/\n( {8})kind: skill\n/, '\n$1kind: skill\n$1bogusField: old\n'));
  await assert.rejects(listInstallations(f.home), /Recorded definition skill:.* older build .*delete the state file, and reinstall/);
});
