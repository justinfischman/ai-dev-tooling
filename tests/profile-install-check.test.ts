import test from 'node:test';
import assert from 'node:assert/strict';
import { checkProfileInstallation } from '../scripts/profile-install-check.js';
import { fakeHarness } from './helpers.js';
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
