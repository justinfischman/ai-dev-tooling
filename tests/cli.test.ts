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
const executable = fileURLToPath(new URL('../src/cli.js', import.meta.url));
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
  const args = ['--home', f.home, '--harness', 'codex'];
  const plan = await cli('install', f.source, 'skill:example', ...args, '--dry-run');
  assert.equal(plan.applied, false); await assert.rejects(lstat(f.home), { code: 'ENOENT' });
  const installed = await cli('install', f.source, 'skill:example', ...args);
  assert.equal(installed.applied, true);
  await cli('connect', '--home', f.home, '--target', f.target, '--harness', 'codex', '--dry-run');
  await assert.rejects(lstat(f.target), { code: 'ENOENT' });
  await cli('connect', '--home', f.home, '--target', f.target, '--harness', 'codex');
  await writeEntity(f.source, 'skill', 'example', { version: '2.0.0', instructions: 'Updated task.' });
  const check = await cli('status', '--home', f.home, '--check-updates');
  assert.equal((check.updates as unknown[]).length, 1);
  await cli('update', '--home', f.home);
  await cli('connect', '--home', f.home, '--target', f.target, '--harness', 'codex', '--update');
  assert.match(await readFile(path.join(f.target, '.agents/skills/example/SKILL.md'), 'utf8'), /Updated task/);
  await cli('remove', '--all', '--target', f.target, '--harness', 'codex');
  await assert.rejects(lstat(path.join(f.target, '.agents/skills/example/SKILL.md')), { code: 'ENOENT' });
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
  await cli('install', f.source, 'skill:inspect', '--home', f.home, '--harness', 'codex');
  await writeFile(path.join(f.home, '.agents/skills/inspect/SKILL.md'), 'Local modification.');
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
  assert.equal((await cli('describe', 'hook')).kind, 'hook');
});

const runWithStderr = async (...args: string[]) => {
  const result = await run(process.execPath, [executable, ...args]);
  return { json: JSON.parse(result.stdout) as Record<string, unknown>, stderr: result.stderr };
};
const failure = async (...args: string[]): Promise<string> => {
  try { await run(process.execPath, [executable, ...args]); } catch (error) { return (error as { stderr: string }).stderr; }
  throw new Error('expected the command to fail');
};

test('deprecated aliases give their canonical result and one stderr warning', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  const args = ['--home', f.home, '--harness', 'codex'];
  const plan = await runWithStderr('plan', f.source, 'plugin:review-kit', ...args);
  const dry = await runWithStderr('install', f.source, 'plugin:review-kit', ...args, '--dry-run');
  assert.deepEqual(plan.json, dry.json); assert.equal(dry.stderr, '');
  assert.equal(plan.stderr, 'plan is deprecated; use install --dry-run\n');
  const validate = await runWithStderr('validate', f.source);
  assert.deepEqual(validate.json, (await runWithStderr('list', f.source)).json);
  assert.equal(validate.stderr, 'validate is deprecated; use list\n');
  await cli('install', f.source, 'plugin:review-kit', ...args);
  const connection = ['--home', f.home, '--target', f.target];
  await cli('connect', ...connection);
  const preview = await runWithStderr('disconnect', ...connection, '--dry-run');
  assert.equal(preview.stderr, 'disconnect is deprecated; use remove --all\n');
  const canonical = await runWithStderr('remove', '--all', '--target', f.target, '--harness', 'codex', '--dry-run');
  assert.deepEqual(preview.json, canonical.json);
  assert.equal((await runWithStderr('disconnect', ...connection)).json.applied, true);
  assert.match(await failure('disconnect', ...connection), /Target is not a managed connection|No managed installation/);
  assert.match((await run(process.execPath, [executable, '--help'])).stdout, /validate .*deprecated: use list[\s\S]*plan .*deprecated: use install --dry-run[\s\S]*disconnect .*deprecated/);
});

test('--home is rejected by commands that have no artifact directory and accepted by the rest', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  for (const args of [['harnesses'], ['describe', 'hook'], ['list', f.source], ['usage', '--harness', 'codex'], ['create', f.source, 'skill:x', '--description', 'd']]) {
    assert.match(await failure(...args, '--home', f.home), /--home is not supported by/);
  }
  await cli('install', f.source, 'plugin:review-kit', '--home', f.home, '--harness', 'codex');
  for (const args of [['status'], ['update', '--dry-run'], ['remove', '--all', '--dry-run'], ['recover']]) await cli(...args, '--home', f.home);
});

test('connect and disconnect infer the harness from the one state in --home', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await cli('install', f.source, 'plugin:review-kit', '--home', f.home, '--harness', 'codex');
  const connected = await cli('connect', '--home', f.home, '--target', f.target);
  assert.equal(connected.harness, 'codex'); assert.equal(connected.applied, true);
  assert.equal((await runWithStderr('disconnect', '--home', f.home, '--target', f.target)).json.applied, true);
  await cli('install', f.source, 'plugin:review-kit', '--home', f.home, '--harness', 'opencode');
  assert.match(await failure('connect', '--home', f.home, '--target', f.target), /--harness <name> is required/);
  assert.match(await failure('connect', '--target', f.target), /--harness <name> is required/);
});

test('connect without a destination names both options', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  await cli('install', f.source, 'plugin:review-kit', '--home', f.home, '--harness', 'codex');
  assert.match(await failure('connect', '--home', f.home, '--harness', 'codex'), /connect requires --target or --scope/);
});
