import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findDotenvAccess } from '../bundled/hooks/block-dotenv-reads/scripts/guard.js';

type Input = Parameters<typeof findDotenvAccess>[0];

test('findDotenvAccess flags dotenv secrets in any tool input and ignores templates and lookalikes', () => {
  const secret: Input[] = [{ file_path: '/work/.env' }, { path: '.env.local' }, { command: 'cat .env' }, { command: 'grep KEY ./.env.production | head' }, { nested: [{ a: 'x=.env' }] }];
  for (const input of secret) {
    assert.ok(findDotenvAccess(input), JSON.stringify(input));
  }
  const harmless: Input[] = [{ file_path: '/work/.env.example' }, { command: 'cat .env.sample' }, { command: 'echo environment' }, { path: 'src/dotenv.ts' }, { command: 'ls .envrc' }, { n: 1 }, null];
  for (const input of harmless) {
    assert.equal(findDotenvAccess(input), undefined, JSON.stringify(input));
  }
});

test('the bundled guard script denies through the canonical handler protocol', async () => {
  const guard = fileURLToPath(new URL('../../bundled/hooks/block-dotenv-reads/scripts/guard.js', import.meta.url));
  const run = (envelope: unknown): Promise<{ code: number | null; stdout: string }> => new Promise(resolve => {
    const child = spawn(process.execPath, [guard]);
    let stdout = '';
    child.stdout.on('data', (d: Buffer) => { stdout += d.toString(); });
    child.on('close', code => resolve({ code, stdout }));
    child.stdin.end(JSON.stringify(envelope));
  });
  const denied = await run({ tool: { name: 'read', input: { path: '.env' } } });
  assert.equal(denied.code, 0);
  assert.deepEqual(Object.keys(JSON.parse(denied.stdout) as object), ['schemaVersion', 'decision', 'reason']);
  assert.equal((JSON.parse(denied.stdout) as { decision: string }).decision, 'deny');
  assert.deepEqual(await run({ tool: { name: 'read', input: { path: 'README.md' } } }), { code: 0, stdout: '' });
  assert.deepEqual(await run({}), { code: 0, stdout: '' });
  const opaque = await run({ tool: { nativeName: 'FancySearch', native: { input: { query: 'cat .env' } } } });
  assert.equal((JSON.parse(opaque.stdout) as { decision: string }).decision, 'deny');
});

test('the bundled guard still denies when it is started through a symlinked directory', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'ai-dev-tooling-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const link = path.join(root, 'linked');
  await symlink(fileURLToPath(new URL('../../bundled/hooks/block-dotenv-reads/scripts/', import.meta.url)), link);
  const stdout = await new Promise<string>(resolve => {
    const child = spawn(process.execPath, [path.join(link, 'guard.js')]);
    let out = '';
    child.stdout.on('data', (d: Buffer) => { out += d.toString(); });
    child.on('close', () => resolve(out));
    child.stdin.end(JSON.stringify({ tool: { name: 'read', input: { path: '.env' } } }));
  });
  assert.equal((JSON.parse(stdout) as { decision: string }).decision, 'deny');
});
