import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parse as parseJsonc } from 'jsonc-parser';
import { fakeProfiles, fixture, installationWith, writeEntity } from './helpers.js';
import { loadSource } from '../src/lib/source.js';
const profiles = fakeProfiles({
  alpha: { tools: { operations: { shell: { native: ['CommandInvoke'] }, edit: { native: ['ChangeFile'] } } }, hooks: { events: { 'tool.before': { matcherJoin: '|' } }, config: { section: 'hooks', group: { matcher: '$matcher', hooks: [{ command: '$runner' }] } } } },
  beta: { tools: { operations: { shell: { native: ['CommandInvoke'] }, edit: { native: ['PatchFile'] } } }, hooks: { events: { 'tool.before': { matcherJoin: '|' } }, config: { path: '.alternate/hooks.json', section: 'hooks', group: { matcher: '$matcher', hooks: [{ command: '$runner' }] } } } },
});
const { applyPlan, installationStatus, planConnect, planInstall, planRemove, readInstallation } = installationWith(profiles);

const userGroup = { matcher: 'FilePut', hooks: [{ type: 'command', command: 'echo mine' }] };
const files = { 'alpha': '.synth/hooks.json', beta: '.alternate/hooks.json' } as const;
const personal = (extra: object = {}): string => `{\n\t"theme": "personal",\n\t"hooks": {\n\t\t"BeforeInvoke": [ { "matcher": "FilePut", "hooks": [ { "type": "command", "command": "echo mine" } ] } ],\n\t\t"Stop": []\n\t}${Object.keys(extra).length ? `,\n\t"extra": ${JSON.stringify(extra)}` : ''}\n}\n`;

for (const harness of ['alpha', 'beta'] as const) test(`${harness}: hook groups install, update, conflict and remove without touching the user's own hooks`, async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'hook', 'guard', { selector: { kind: 'tools', tools: ['$tools.shell'] }, effects: ['deny'] });
  await writeEntity(f.source, 'hook', 'audit');
  const install = async (): Promise<void> => applyPlan(await planInstall(await loadSource(f.source), ['hook:guard', 'hook:audit'], { root: f.home, harness, update: true }));
  await install();
  const settings = path.join(f.target, files[harness]);
  await mkdir(path.dirname(settings), { recursive: true });
  const original = personal();
  await writeFile(settings, original);
  const preview = await planConnect(f.home, f.target);
  assert.deepEqual(preview.conflicts, []);
  assert.ok(preview.notes.some(note => /hook:guard/.test(note)));
  await applyPlan(preview);
  const connected = await readFile(settings, 'utf8');
  const document = parseJsonc(connected) as { theme: string; hooks: { BeforeInvoke: { matcher: string }[]; Stop: unknown[] } };
  assert.equal(document.theme, 'personal');
  assert.deepEqual(document.hooks.Stop, []);
  assert.deepEqual(document.hooks.BeforeInvoke.map(entry => entry.matcher), ['FilePut', '', 'CommandInvoke']);
  assert.deepEqual(document.hooks.BeforeInvoke[0], userGroup);
  assert.deepEqual((await installationStatus(f.target)).drift, []);
  assert.equal((await readInstallation(f.target))!.outputs.filter(output => output.kind === 'config').length, 1);
  assert.equal((await planConnect(f.home, f.target)).changes.length, 0);

  // Update: a changed hook replaces only its own group.
  await writeEntity(f.source, 'hook', 'guard', { selector: { kind: 'tools', tools: ['$tools.edit'] }, effects: ['deny'], version: '1.1.0' });
  await install();
  const update = await planConnect(f.home, f.target, true);
  assert.deepEqual(update.conflicts, []);
  await applyPlan(update);
  const updated = parseJsonc(await readFile(settings, 'utf8')) as { hooks: { BeforeInvoke: { matcher: string }[] } };
  assert.deepEqual(updated.hooks.BeforeInvoke.map(entry => entry.matcher), ['FilePut', '', harness === 'beta' ? 'PatchFile' : 'ChangeFile']);

  // A hand-edited owned group is a conflict and blocks the transaction.
  const nativeEdit = harness === 'beta' ? 'PatchFile' : 'ChangeFile';
  const edited = (await readFile(settings, 'utf8')).replace(`"${nativeEdit}"`, '"Tampered"');
  await writeFile(settings, edited);
  assert.ok((await planRemove(f.target, [], true)).conflicts.some(conflict => conflict.startsWith('Modified managed configuration')));
  await writeFile(settings, edited.replace('"Tampered"', `"${nativeEdit}"`));
  assert.deepEqual((await installationStatus(f.target)).drift, []);

  // Remove: only owned groups go; the user's own content is intact.
  await applyPlan(await planRemove(f.target, [], true));
  assert.deepEqual(parseJsonc(await readFile(settings, 'utf8')), parseJsonc(original));
});

test('installing into a target without hook settings creates and later fully removes the file', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'hook', 'audit');
  await applyPlan(await planInstall(await loadSource(f.source), ['hook:audit'], { root: f.home, harness: 'alpha' }));
  await mkdir(f.target);
  await applyPlan(await planConnect(f.home, f.target));
  const settings = path.join(f.target, '.synth/hooks.json');
  const created = parseJsonc(await readFile(settings, 'utf8')) as { hooks: { BeforeInvoke: unknown[] } };
  assert.equal(created.hooks.BeforeInvoke.length, 1);
  assert.equal((await readInstallation(f.target))!.outputs.some(output => output.kind === 'config' && output.merge === 'groups'), true);
  await applyPlan(await planRemove(f.target, [], true));
  await assert.rejects(readFile(settings, 'utf8'), { code: 'ENOENT' });
});

test('an identical unmanaged group is a conflict, never adopted', async t => {
  const f = await fixture(t);
  await writeEntity(f.source, 'hook', 'audit');
  await applyPlan(await planInstall(await loadSource(f.source), ['hook:audit'], { root: f.home, harness: 'alpha' }));
  const plan = await planConnect(f.home, f.target);
  const owned = plan.next.outputs.find(output => output.kind === 'config');
  assert.ok(owned && owned.kind === 'config' && owned.merge === 'groups');
  await mkdir(path.join(f.target, '.synth'), { recursive: true });
  await writeFile(path.join(f.target, '.synth/hooks.json'), JSON.stringify({ hooks: owned.entries }));
  const conflicts = (await planConnect(f.home, f.target)).conflicts;
  assert.deepEqual(conflicts, ['Unmanaged configuration: .synth/hooks.json:BeforeInvoke']);
});
