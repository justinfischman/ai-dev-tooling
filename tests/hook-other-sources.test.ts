import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { loadSource } from '../src/lib/source.js';
import { fakeProfiles, fixture, installationWith, writeEntity } from './helpers.js';

const profiles = fakeProfiles({
  alpha: { hooks: { config: { otherSources: [{ path: '.synth/other.toml', format: 'toml', section: 'extraHooks', ignoreKeys: ['trust'] }] } } },
  beta: {},
});
const { planInstall } = installationWith(profiles);

const INLINE = '[[extraHooks.BeforeSession]]\nmatcher = "startup"\n\n[[extraHooks.BeforeSession.hooks]]\ntype = "command"\ncommand = "echo mine"\n';
const TRUST_ONLY = '[extraHooks.trust."/x/hooks.json:before_invoke:0:0"]\ntrusted_hash = "sha256:abc"\n';

async function notesFor(t: Parameters<typeof fixture>[0], harness: string, toml: string | undefined): Promise<string[]> {
  const f = await fixture(t);
  await writeEntity(f.source, 'hook', 'guard', { selector: { kind: 'tools', tools: ['$tools.shell'] }, effects: ['deny'] });
  if (toml !== undefined) {
    await mkdir(path.join(f.target, '.synth'), { recursive: true });
    await writeFile(path.join(f.target, '.synth/other.toml'), toml);
  }
  const plan = await planInstall(await loadSource(f.source), ['hook:guard'], { root: f.target, harness });
  return plan.notes;
}

test('other hook sources are optional and declared by profile data', async () => {
  assert.deepEqual((await profiles.load('alpha')).hookProfile.config()?.otherSources, [{ path: '.synth/other.toml', format: 'toml', section: 'extraHooks', ignoreKeys: ['trust'] }]);
  assert.equal((await profiles.load('beta')).hookProfile.config()?.otherSources, undefined);
});

test('planning warns when the target already holds inline hooks in the client\'s other native file', async t => {
  const notes = await notesFor(t, 'alpha', INLINE);
  const warning = notes.find(note => note.startsWith('.synth/other.toml already holds entries in section extraHooks'));
  assert.ok(warning, notes.join('\n'));
  assert.match(warning, /BeforeSession/);
  assert.match(warning, /loads both \.synth\/hooks\.json and \.synth\/other\.toml/);
});

test('no warning without inline hooks, with only trust state, or for a client without another source', async t => {
  const quiet = (notes: string[]): string[] => notes.filter(note => /already holds entries/.test(note));
  assert.deepEqual(quiet(await notesFor(t, 'alpha', undefined)), []);
  assert.deepEqual(quiet(await notesFor(t, 'alpha', TRUST_ONLY)), []);
  assert.deepEqual(quiet(await notesFor(t, 'beta', INLINE)), []);
});
