import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { lstat, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { KINDS } from '../src/types.js';
import { fixture, completeCollection, writeEntity } from './helpers.js';

const run = promisify(execFile);
const executable = fileURLToPath(new URL('./fixtures/cli.js', import.meta.url));
const cli = async (...args: string[]) => {
  const result = await run(process.execPath, [executable, ...args]);
  return JSON.parse(result.stdout) as Record<string, unknown>;
};

test('CLI performs a complete create, install, connect, update and remove lifecycle', async t => {
  const f = await fixture(t);
  const created = await cli('create', f.source, 'skill:example', '--description', 'Example task');
  assert.equal(created.created, path.join(f.source, 'skills/example/SKILL.yaml'));
  const listing = await cli('list', f.source);
  assert.equal((listing.items as unknown[]).length, 1);
  const args = ['--home', f.home, '--harness', 'alpha'];
  const plan = await cli('install', f.source, 'skill:example', ...args, '--dry-run');
  assert.equal(plan.applied, false); await assert.rejects(lstat(f.home), { code: 'ENOENT' });
  const installed = await cli('install', f.source, 'skill:example', ...args);
  assert.equal(installed.applied, true);
  await cli('connect', '--home', f.home, '--target', f.target, '--harness', 'alpha', '--dry-run');
  await assert.rejects(lstat(f.target), { code: 'ENOENT' });
  await cli('connect', '--home', f.home, '--target', f.target, '--harness', 'alpha');
  await writeEntity(f.source, 'skill', 'example', { version: '2.0.0', instructions: 'Updated task.' });
  const check = await cli('status', '--home', f.home, '--check-updates');
  assert.equal((check.updates as unknown[]).length, 1);
  await cli('update', '--home', f.home);
  await cli('connect', '--home', f.home, '--target', f.target, '--harness', 'alpha', '--update');
  assert.match(await readFile(path.join(f.target, '.alpha/skills/example/SKILL.md'), 'utf8'), /Updated task/);
  await cli('remove', '--all', '--target', f.target, '--harness', 'alpha');
  await assert.rejects(lstat(path.join(f.target, '.alpha/skills/example/SKILL.md')), { code: 'ENOENT' });
  await cli('remove', '--all', '--home', f.home);
  assert.deepEqual((await cli('status', '--home', f.home)).items, []);
});

test('CLI reports conflicts with exit 2 and validation errors with exit 1', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  for (const args of [
    ['nonsense'], ['install', f.source], ['install', f.source, 'skill:inspect', '--home', f.home], ['status', 'extra'], ['status', '--all'],
    ['install', f.source, '--harness'], ['status', '--wat'], ['status', '--home', f.home, '--home', f.home],
  ]) {
    await assert.rejects(run(process.execPath, [executable, ...args]), error => {
      assert.equal((error as { code: number }).code, 1); return true;
    });
  }
  await cli('install', f.source, 'skill:inspect', '--home', f.home, '--harness', 'alpha');
  await writeFile(path.join(f.home, '.alpha/skills/inspect/SKILL.md'), 'Local modification.');
  await assert.rejects(run(process.execPath, [executable, 'remove', '--all', '--home', f.home]), error => {
    const result = error as { code: number; stdout: string };
    assert.equal(result.code, 2); assert.ok(JSON.parse(result.stdout).conflicts.length); return true;
  });
});

test('CLI lists profiles and reads version from package', async () => {
  assert.equal(((await cli('harnesses')).harnesses as unknown[]).length, 3);
  const version = await run(process.execPath, [executable, '--version']); assert.match(version.stdout, /^\d+\.\d+\.\d+/);
  const help = await run(process.execPath, [executable, '--help']); assert.match(help.stdout, /Installation only builds artifacts/);
  assert.ok(help.stdout.includes(`Kinds: ${KINDS.join(', ')}.`), 'help lists every kind from KINDS');
  assert.ok(help.stdout.includes(`describe <${[...KINDS, 'harness'].join('|')}>`));
  assert.equal((await cli('describe', 'skill')).kind, 'skill');
});

const failure = async (...args: string[]): Promise<string> => {
  try { await run(process.execPath, [executable, ...args]); } catch (error) { return (error as { stderr: string }).stderr; }
  throw new Error('expected the command to fail');
};

test('plan, validate and disconnect are removed; their replacements do the same work', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  for (const command of ['plan', 'validate', 'disconnect']) {
    assert.match(await failure(command, f.source), new RegExp(`Unknown command: ${command}`));
  }
  const help = (await run(process.execPath, [executable, '--help'])).stdout;
  assert.doesNotMatch(help, /deprecated|\bplan <|\bvalidate <|\bdisconnect --/);
  const args = ['--home', f.home, '--harness', 'alpha'];
  const dry = await cli('install', f.source, 'bundle:review-kit', ...args, '--dry-run');
  assert.equal(dry.applied, false); await assert.rejects(lstat(f.home), { code: 'ENOENT' });
  await cli('install', f.source, 'bundle:review-kit', ...args);
  await cli('connect', '--home', f.home, '--target', f.target);
  const preview = await cli('remove', '--all', '--target', f.target, '--harness', 'alpha', '--dry-run');
  assert.equal(preview.applied, false);
  assert.equal((await cli('remove', '--all', '--target', f.target, '--harness', 'alpha')).applied, true);
  assert.equal((await cli('status', '--target', f.target, '--harness', 'alpha')).installed, false);
});

test('--home is rejected by commands that have no artifact directory and accepted by the rest', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  for (const args of [['harnesses'], ['describe', 'skill'], ['list', f.source], ['usage', '--harness', 'alpha'], ['create', f.source, 'skill:x', '--description', 'd']]) {
    assert.match(await failure(...args, '--home', f.home), /--home is not supported by/);
  }
  await cli('install', f.source, 'bundle:review-kit', '--home', f.home, '--harness', 'alpha');
  for (const args of [['status'], ['update', '--dry-run'], ['remove', '--all', '--dry-run'], ['recover']]) await cli(...args, '--home', f.home);
});

test('connect infers the harness from the one state in --home', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await cli('install', f.source, 'bundle:review-kit', '--home', f.home, '--harness', 'alpha');
  const connected = await cli('connect', '--home', f.home, '--target', f.target);
  assert.equal(connected.harness, 'alpha'); assert.equal(connected.applied, true);
  assert.equal((await cli('remove', '--all', '--target', f.target, '--harness', 'alpha')).applied, true);
  await cli('install', f.source, 'bundle:review-kit', '--home', f.home, '--harness', 'beta');
  assert.match(await failure('connect', '--home', f.home, '--target', f.target), /--harness <name> is required/);
  assert.match(await failure('connect', '--target', f.target), /--harness <name> is required/);
});

test('connect without a destination names both options', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await cli('install', f.source, 'bundle:review-kit', '--home', f.home, '--harness', 'alpha');
  assert.match(await failure('connect', '--home', f.home, '--harness', 'alpha'), /connect requires --target or --scope/);
});
