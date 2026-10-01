import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { inventory, apply, restore } from '../scripts/cleanup-agent-installations.mjs';

const hash = (value) => createHash('sha256').update(value).digest('hex');
async function fixture(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'agent-cleanup-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const home = path.join(root, 'home');
  await fs.mkdir(path.join(home, '.codex', 'skills', 'legacy'), { recursive: true });
  const text = '---\nname: legacy\n---\nRepository content';
  await fs.writeFile(path.join(home, '.codex', 'skills', 'legacy', 'SKILL.md'), text);
  return { root, home, evidence: { hashes: new Set([hash(text)]), bodies: new Set(), names: new Set() } };
}

test('preview leaves home unchanged; apply and restore preserve unrelated skills and runtime data', async (t) => {
  const { root, home, evidence } = await fixture(t);
  for (const name of ['.system', 'third-party']) {
    await fs.mkdir(path.join(home, '.codex', 'skills', name));
    await fs.writeFile(path.join(home, '.codex', 'skills', name, 'SKILL.md'), 'Unrelated');
  }
  await fs.writeFile(path.join(home, '.codex', 'auth.json'), 'secret fixture');
  const plan = await inventory(home, evidence);
  assert.deepEqual(plan.actions.map((item) => item.path), ['.codex/skills/legacy']);
  assert.equal(await fs.readFile(path.join(home, '.codex', 'skills', 'legacy', 'SKILL.md'), 'utf8'), '---\nname: legacy\n---\nRepository content');
  const backup = path.join(root, 'backup');
  await apply(home, plan.actions, backup);
  await assert.rejects(fs.lstat(path.join(home, '.codex', 'skills', 'legacy')), { code: 'ENOENT' });
  assert.equal(await fs.readFile(path.join(home, '.codex', 'auth.json'), 'utf8'), 'secret fixture');
  assert.equal((await fs.stat(backup)).mode & 0o777, 0o700);
  await restore(backup);
  assert.equal(await fs.readFile(path.join(home, '.codex', 'skills', 'legacy', 'SKILL.md'), 'utf8'), '---\nname: legacy\n---\nRepository content');
});

test('restore refuses replacement files without overwriting them', async (t) => {
  const { root, home, evidence } = await fixture(t);
  const plan = await inventory(home, evidence);
  const backup = path.join(root, 'backup');
  await apply(home, plan.actions, backup);
  await fs.mkdir(path.join(home, '.codex', 'skills', 'legacy'));
  await restore(backup).then(() => assert.fail('Expected conflict'), (error) => assert.match(error.message, /Restore conflict/));
});

test('symlink parents fail closed and repository symlinks remove only the link', async (t) => {
  const { root, home, evidence } = await fixture(t);
  const external = path.resolve('skills/command-go');
  const original = await fs.readFile(path.join(external, 'SKILL.md'), 'utf8');
  await fs.symlink(external, path.join(home, '.codex', 'skills', 'linked'));
  const plan = await inventory(home, evidence);
  const backup = path.join(root, 'backup');
  await apply(home, plan.actions, backup);
  assert.equal(await fs.readFile(path.join(external, 'SKILL.md'), 'utf8'), original);
  await restore(backup);
  assert.equal(await fs.readlink(path.join(home, '.codex', 'skills', 'linked')), external);
  await fs.rename(path.join(home, '.codex'), path.join(home, 'real-codex'));
  await fs.symlink(path.join(home, 'real-codex'), path.join(home, '.codex'));
  await assert.rejects(apply(home, [{ path: '.codex/skills/legacy' }], path.join(root, 'blocked')), /symlink parent/);
});

test('matching entrypoint with extra custom resources preserves entire directory', async (t) => {
  const { home, evidence } = await fixture(t);
  await fs.writeFile(path.join(home, '.codex', 'skills', 'legacy', 'custom.md'), 'Own content');
  const plan = await inventory(home, evidence);
  assert.equal(plan.actions.length, 0);
  assert.ok(plan.review.some((item) => item.includes('additional resources')));
});

test('config edits back up originals, restore safely and preserve unrelated values', async (t) => {
  const { root, home, evidence } = await fixture(t);
  const config = path.join(home, '.codex', 'config.toml');
  const original = '[mcp_servers.codebase-memory-mcp]\ncommand = "codebase-memory-mcp"\n\n[unrelated]\nsecret = "fixture"\n';
  await fs.writeFile(config, original);
  const plan = await inventory(home, evidence);
  assert.ok(plan.actions.some((action) => action.path === '.codex/config.toml' && action.content));
  const backup = path.join(root, 'backup');
  await apply(home, plan.actions, backup);
  assert.ok((await fs.readFile(config, 'utf8')).includes('secret = "fixture"'));
  assert.ok(!(await fs.readFile(path.join(backup, 'manifest.json'), 'utf8')).includes('fixture'));
  await fs.rm(config);
  await restore(backup);
  assert.equal(await fs.readFile(config, 'utf8'), original);
  await restore(backup);
});

import { transformConfig } from '../scripts/agent-cleanup-config.mjs';

test('config transformations preserve custom hooks, providers and global instructions', () => {
  const original = JSON.stringify({ env: { TOKEN: 'fixture' }, hooks: { SessionStart: [{ hooks: [
    { command: '/home/example/.claude/hooks/session-context.sh' }, { command: '/home/example/custom-hook.sh' },
  ] }] }, mcpServers: { unrelated: { command: 'provider', env: { TOKEN: 'fixture' } } } });
  const result = transformConfig('.claude/settings.json', original, { home: '/home/example' });
  const data = JSON.parse(result.content);
  assert.equal(data.env.TOKEN, 'fixture');
  assert.equal(data.mcpServers.unrelated.env.TOKEN, 'fixture');
  assert.deepEqual(data.hooks.SessionStart[0].hooks, [{ command: '/home/example/custom-hook.sh' }]);
  const global = transformConfig('.codex/AGENTS.md', 'Personal prefix\n# Global Rules\nExact rules\nPersonal suffix', { globalRuleTexts: ['# Global Rules\nExact rules'] });
  assert.equal(global.content, 'Personal prefix\n\nPersonal suffix\n');
});

test('malformed and ambiguous config fails closed', () => {
  const malformed = '{bad JSON';
  const result = transformConfig('.claude/settings.json', malformed);
  assert.equal(result.content, malformed);
  assert.ok(result.warnings.length);
  const multiline = '[mcp_servers.codebase-memory]\ncommand = """codebase-memory-mcp"""';
  assert.equal(transformConfig('.codex/config.toml', multiline).content, multiline);
  const mixed = '[mcp_servers.codebase-memory]\ncommand = "custom-server"\n\n[mcp_servers.codebase-memory-mcp]\ncommand = "codebase-memory-mcp"\n';
  const toml = transformConfig('.codex/config.toml', mixed).content;
  assert.ok(toml.includes('custom-server'));
  assert.ok(!toml.includes('[mcp_servers.codebase-memory-mcp]'));
});
