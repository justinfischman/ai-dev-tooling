import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { planInstall } from '../src/lib/installation.js';
import { loadHarness } from '../src/lib/harness.js';
import { loadSource } from '../src/lib/source.js';
import { fixture, writeEntity } from './helpers.js';

const INLINE = '[[hooks.SessionStart]]\nmatcher = "startup"\n\n[[hooks.SessionStart.hooks]]\ntype = "command"\ncommand = "echo mine"\n';
const TRUST_ONLY = '[hooks.state."/x/hooks.json:pre_tool_use:0:0"]\ntrusted_hash = "sha256:abc"\n';

async function notesFor(t: Parameters<typeof fixture>[0], harness: string, toml: string | undefined): Promise<string[]> {
  const f = await fixture(t);
  await writeEntity(f.source, 'hook', 'guard', { selector: { kind: 'tools', tools: ['client:shell'] }, effects: ['deny'] });
  if (toml !== undefined) {
    await mkdir(path.join(f.target, '.codex'), { recursive: true });
    await writeFile(path.join(f.target, '.codex/config.toml'), toml);
  }
  const plan = await planInstall(await loadSource(f.source), ['hook:guard'], { root: f.target, harness });
  return plan.notes;
}

test('the profile declares the other native file Codex loads hooks from, and no other bundled profile does', async () => {
  const codex = (await loadHarness('codex')).hookProfile.config();
  assert.deepEqual(codex?.otherSources, [{ path: '.codex/config.toml', format: 'toml', section: 'hooks', ignoreKeys: ['state'] }]);
  for (const name of ['claude-code', 'opencode']) assert.equal((await loadHarness(name)).hookProfile.config()?.otherSources, undefined, name);
});

test('planning warns when the target already holds inline hooks in the client\'s other native file', async t => {
  const notes = await notesFor(t, 'codex', INLINE);
  const warning = notes.find(note => note.startsWith('.codex/config.toml already holds entries in section hooks'));
  assert.ok(warning, notes.join('\n'));
  assert.match(warning, /SessionStart/);
  assert.match(warning, /loads both \.codex\/hooks\.json and \.codex\/config\.toml/);
});

test('no warning without inline hooks, with only trust state, or for a client without another source', async t => {
  const quiet = (notes: string[]): string[] => notes.filter(note => /already holds entries/.test(note));
  assert.deepEqual(quiet(await notesFor(t, 'codex', undefined)), []);
  assert.deepEqual(quiet(await notesFor(t, 'codex', TRUST_ONLY)), []);
  assert.deepEqual(quiet(await notesFor(t, 'claude-code', INLINE)), []);
});
