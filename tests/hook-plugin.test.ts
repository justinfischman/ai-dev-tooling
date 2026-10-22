import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyPlan, installationStatus, planInstall, planRemove, readInstallation } from '../src/lib/installation.js';
import { loadSource } from '../src/lib/source.js';
import { fixture } from './helpers.js';

const bundled = fileURLToPath(new URL('../../bundled/', import.meta.url));
/** Everything the closure of plugin:evidence-kit must install: the hook, and the skill, rule and command it also bundles. */
const CLOSURE = ['block-dotenv-reads', 'evidence-notes', 'cite-evidence', 'record-evidence'];
const NATIVE: Record<string, { file: string; event: string; payload: object }> = {
  'claude-code': { file: '.claude/settings.json', event: 'PreToolUse', payload: { hook_event_name: 'PreToolUse', tool_name: 'Read', tool_input: { file_path: '/work/.env' } } },
  codex: { file: '.codex/hooks.json', event: 'PreToolUse', payload: { hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'cat .env' } } },
};

for (const harness of ['claude-code', 'codex', 'opencode']) test(`${harness}: installing plugin:evidence-kit into a temporary root installs the hook with its whole closure`, async t => {
  const f = await fixture(t);
  const plan = await planInstall(await loadSource(bundled), ['plugin:evidence-kit'], { root: f.home, harness });
  await applyPlan(plan);
  const outputs = (await readInstallation(f.home))!.outputs.map(output => output.path);
  for (const name of CLOSURE) assert.ok(outputs.some(output => output.includes(name)), `${harness} installs ${name}`);
  assert.ok(outputs.some(output => /block-dotenv-reads\/runner\/hook\.json$/.test(output)));
  assert.ok(outputs.some(output => /block-dotenv-reads\/scripts\/guard\.js$/.test(output)));
  const hookJson = JSON.parse(await readFile(path.join(f.home, outputs.find(output => /block-dotenv-reads\/runner\/hook\.json$/.test(output))!), 'utf8')) as { hookId: string; handler: { onError: string } };
  assert.deepEqual({ id: hookJson.hookId, onError: hookJson.handler.onError }, { id: 'hook:block-dotenv-reads', onError: 'deny' });
  if (harness === 'opencode') assert.ok(outputs.includes('.opencode/plugins/block-dotenv-reads.ts'));
  assert.deepEqual((await installationStatus(f.home)).drift, []);
  await applyPlan(await planRemove(f.home, [], true));
  assert.deepEqual((await readInstallation(f.home))?.outputs, []);
});

for (const harness of Object.keys(NATIVE)) test(`${harness}: the installed evidence-kit hook registration denies a dotenv read through the runner`, async t => {
  const f = await fixture(t);
  await applyPlan(await planInstall(await loadSource(bundled), ['plugin:evidence-kit'], { root: f.home, harness }));
  const config = JSON.parse(await readFile(path.join(f.home, NATIVE[harness].file), 'utf8')) as { hooks: Record<string, { hooks: { command: string }[] }[]> };
  const command = config.hooks[NATIVE[harness].event][0].hooks[0].command;
  const result = await new Promise<{ code: number | null; stdout: string }>(resolve => {
    const child = spawn(command, { shell: true, cwd: f.home });
    let stdout = '';
    child.stdout.on('data', (d: Buffer) => { stdout += d.toString(); });
    child.on('close', code => resolve({ code, stdout }));
    child.stdin.end(JSON.stringify({ ...NATIVE[harness].payload, session_id: 's', cwd: f.home }));
  });
  assert.equal(result.code, 0);
  const output = JSON.parse(result.stdout) as { hookSpecificOutput: { permissionDecision: string } };
  assert.equal(output.hookSpecificOutput.permissionDecision, 'deny');
});
