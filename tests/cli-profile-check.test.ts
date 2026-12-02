import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, stringify } from 'yaml';
import { fixture } from './helpers.js';
import { canonicalTools } from '../src/lib/tool-catalog.js';

const run = promisify(execFile);
const executable = fileURLToPath(new URL('./fixtures/cli.js', import.meta.url));
const parent = fileURLToPath(new URL('../../tests/fixtures/profiles/synthetic-v2.yaml', import.meta.url));
const cli = (...args: string[]) => run(process.execPath, [executable, ...args]);
// The parent leaves most tool operations unmapped, so the child notes them and only the coverage under test can fail the check.
const operations = Object.fromEntries(canonicalTools().ids().filter(id => !['shell', 'read', 'question'].includes(id)).map(id => [id, { note: 'Not provided by this fixture.' }]));
const kid = (variants: Record<string, unknown>) => stringify({ schemaVersion: 2, name: 'kid', extends: 'synthetic-v2', tools: { operations }, transforms: { mcp: { variants } } });
const http = { when: "$mcp.transport.type == 'http'", fields: { url: '$mcp.transport.url' } };
const sse = { when: "$mcp.transport.type == 'sse'", fields: { url: '$mcp.transport.url' } };

test('tools --check fails when an abstract base leaves coverage values without a variant', async t => {
  const f = await fixture(t);
  const bare = path.join(f.root, 'bare.yaml');
  await writeFile(bare, kid({}));
  await assert.rejects(cli('tools', '--profile', bare, '--check', '--register-profile', parent), (error: { stderr: string }) =>
    /Profile coverage of kid:/.test(error.stderr) && /mcp: \$mcp\.transport\.type "http" has no variant and the base is abstract/.test(error.stderr) && /"sse"/.test(error.stderr));
});

test('an extends merge that fills the missing variants passes, and concrete-base gaps are reported under info', async t => {
  const f = await fixture(t);
  const incomplete = path.join(f.root, 'incomplete.yaml');
  await writeFile(incomplete, kid({ http }));
  await assert.rejects(cli('tools', '--profile', incomplete, '--check', '--register-profile', parent), (error: { stderr: string }) => /"sse" has no variant and the base is abstract/.test(error.stderr) && !/"http" has no variant/.test(error.stderr));
  const complete = path.join(f.root, 'complete.yaml');
  await writeFile(complete, kid({ http, sse }));
  const result = JSON.parse((await cli('tools', '--profile', complete, '--check', '--register-profile', parent)).stdout) as { harness: string; covered: boolean; info?: string[] };
  assert.equal(result.harness, 'kid');
  assert.equal(result.covered, true);
  assert.deepEqual(result.info, [
    'rule: $rule.activation.mode "always" has no variant; items with it use the default entry',
    'rule: $rule.activation.mode "paths" has no variant; items with it use the default entry',
  ]);
});

test('an unsupported variant satisfies the abstract base and is listed under info', async t => {
  const f = await fixture(t);
  const file = path.join(f.root, 'declared.yaml');
  await writeFile(file, kid({ http, sse: { when: "$mcp.transport.type == 'sse'", unsupported: 'Kid cannot do SSE' } }));
  const result = JSON.parse((await cli('tools', '--profile', file, '--check', '--register-profile', parent)).stdout) as { covered: boolean; info?: string[] };
  assert.equal(result.covered, true);
  assert.ok(result.info?.includes('mcp: $mcp.transport.type "sse" declared unsupported: Kid cannot do SSE'));
});

test('--harness --check lists the gaps a profile lowered from the old layout declares unsupported as info, not as errors', async () => {
  const result = JSON.parse((await cli('tools', '--harness', 'alpha', '--check')).stdout) as { covered: boolean; info?: string[] };
  assert.equal(result.covered, true);
  assert.ok(result.info?.includes('mcp: $mcp.transport.type "sse" declared unsupported: Profile cannot represent SSE transport'));
});

const deprecation = 'schemaVersion 1 is deprecated and will be removed; migrate to schemaVersion 2';
const legacy = fileURLToPath(new URL('../../tests/fixtures/profiles/synthetic.yaml', import.meta.url));

test('tools --profile --check lists the schemaVersion 1 deprecation first on stdout, and a v2 profile does not', async t => {
  const f = await fixture(t);
  const old = path.join(f.root, 'old.yaml');
  const written = parse(await readFile(legacy, 'utf8')) as { name: string; tools: { operations: Record<string, unknown> } };
  await writeFile(old, stringify({ ...written, name: 'oldkid', tools: { ...written.tools, operations: { ...operations, ...written.tools.operations } } }));
  const v1 = await cli('tools', '--profile', old, '--check');
  assert.equal(v1.stderr, '');
  const v1Result = JSON.parse(v1.stdout) as { covered: boolean; info?: string[] };
  assert.equal(v1Result.covered, true);
  assert.equal(v1Result.info?.[0], deprecation);
  const complete = path.join(f.root, 'complete.yaml');
  await writeFile(complete, kid({ http, sse }));
  const v2 = JSON.parse((await cli('tools', '--profile', complete, '--check', '--register-profile', parent)).stdout) as { info?: string[] };
  assert.ok(!v2.info?.includes(deprecation));
});
