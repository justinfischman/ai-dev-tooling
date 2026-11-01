import test from 'node:test';
import assert from 'node:assert/strict';
import { checkProfileInstallation } from '../scripts/profile-install-check.js';
import { fakeHarness, fakeProfiles, fixture, writeEntity } from './helpers.js';
import { main } from '../src/cli.js';
import { loadSource } from '../src/lib/source.js';
import { applyPlan, planInstall, planConnect, planUpdate, planRemove, installationStatus, installationStatuses } from '../src/lib/installation.js';
import { toolCoverageProblems } from '../src/lib/tool-names.js';

test('fakeHarness defaults pass tool coverage and nested overrides are isolated', async () => {
  const alpha = await fakeHarness({ name: 'alpha', tools: { operations: { shell: { native: ['AlphaRun'] } } } });
  const beta = await fakeHarness({ name: 'beta' });
  assert.equal(alpha.name, 'alpha');
  assert.deepEqual(alpha.tools.operations.shell.native, ['AlphaRun']);
  assert.deepEqual(beta.tools.operations.shell.native, ['CmdRun', 'CmdRunAlt']);
  assert.deepEqual(toolCoverageProblems(alpha.name, alpha.tools), []);
  assert.deepEqual(toolCoverageProblems(beta.name, beta.tools), []);
  assert.notEqual(alpha.digest, beta.digest);
});

test('profile check installs and removes generated output in temporary roots', async () => {
  await checkProfileInstallation(await fakeHarness());
});


test('a supplied profile provider drives CLI discovery and the complete installation lifecycle', async t => {
  const f = await fixture(t);
  const profiles = fakeProfiles({ alpha: {}, beta: {} });
  await writeEntity(f.source, 'skill', 'inspect');
  const collection = await loadSource(f.source);
  await applyPlan(await planInstall(collection, ['skill:inspect'], { root: f.home, harness: 'alpha' }, profiles));
  assert.equal((await installationStatus(f.home, 'alpha', profiles)).profileChanged, false);
  await applyPlan(await planConnect(f.home, f.target, false, undefined, 'alpha', profiles));
  assert.equal((await installationStatus(f.target, 'alpha', profiles)).mode, 'connected');
  await applyPlan(await planUpdate(f.home, 'alpha', profiles));
  assert.equal((await installationStatuses(f.home, profiles)).length, 1);
  await applyPlan(await planRemove(f.target, [], true, 'alpha', profiles));
  await applyPlan(await planRemove(f.home, [], true, 'alpha', profiles));
  assert.equal((await installationStatus(f.home, 'alpha', profiles)).installed, false);
  const lines: string[] = [];
  const original = console.log;
  console.log = (line: string) => { lines.push(line); };
  try {
    await main(['harnesses'], profiles);
    await main(['install', f.source, 'skill:inspect', '--harness', 'alpha', '--home', f.home], profiles);
    await main(['status', '--home', f.home], profiles);
    await main(['remove', '--all', '--home', f.home], profiles);
  } finally { console.log = original; }
  const discovery = JSON.parse(lines[0]) as { harnesses: { name: string }[] };
  assert.deepEqual(discovery.harnesses.map(entry => entry.name), ['alpha', 'beta']);
  await assert.rejects(profiles.load('unknown'), /Unknown harness/);
});
