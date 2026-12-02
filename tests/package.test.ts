import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fakeProfileData, fixture, completeCollection } from './helpers.js';

const run = promisify(execFile);
const checkout = fileURLToPath(new URL('../../', import.meta.url));

test('tarball contains new profiles and helpers, excludes stale modules, and runs outside checkout', async t => {
  const f = await fixture(t); await completeCollection(f.source);
  const cache = path.join(f.root, 'npm-cache');
  const packArgs = ['pack', '--json', '--ignore-scripts', '--pack-destination', f.root, '--cache', cache];
  const { stdout } = await run('npm', packArgs, { cwd: checkout });
  const packed = (JSON.parse(stdout) as { filename: string; files: { path: string }[] }[])[0];
  const files = new Set(packed.files.map(file => file.path));
  assert.ok(files.has('dist/src/README.md'));
  for (const kind of ['skill', 'rule', 'mcp', 'bundle', 'command', 'agent']) assert.ok(files.has(`dist/src/contracts/${kind}.yaml`));
  assert.ok(files.has('dist/src/contracts/common.yaml'));
  assert.ok(files.has('dist/src/contracts/harness.yaml'));
  for (const obsolete of ['client-adapters', 'client-connections', 'links', 'plan', 'transaction', 'state', 'selectors', 'formats', 'dependencies', 'transforms']) {
    assert.ok(!files.has(`dist/src/lib/${obsolete}.js`), `${obsolete} must not ship`);
  }
  assert.ok(!files.has('dist/src/transform-types.js'));
  for (const file of packed.files.filter(file => file.path.startsWith('dist/src/') && file.path.endsWith('.js'))) {
    await access(path.join(checkout, file.path.replace(/^dist\//, '').replace(/\.js$/, '.ts')));
  }
  for (const model of ['config-file', 'config-file-template', 'harness-file', 'agentic-dev-item-file', 'harness', 'agentic-dev-item']) assert.ok(files.has(`dist/src/models/${model}.js`));
  assert.ok(!packed.files.some(file => /^(src|tests|scripts|dist\/tests|dist\/scripts)\//.test(file.path)));
  const prefix = path.join(f.root, 'prefix');
  const cwd = path.join(f.root, 'elsewhere'); await mkdir(cwd);
  // Use the already installed, pinned dependency bytes: no network or personal npm cache.
  const pkg = JSON.parse(await readFile(path.join(checkout, 'package.json'), 'utf8')) as { dependencies: Record<string, string> };
  const dependencies: string[] = [];
  for (const name of Object.keys(pkg.dependencies)) {
    // A dependency's publisher may prefer pnpm for development; packing installed
    // runtime bytes does not require that publisher's development toolchain.
    const result = await run('npm', [...packArgs, '--force'], { cwd: path.join(checkout, 'node_modules', name) });
    const dependency = (JSON.parse(result.stdout) as { filename: string }[])[0];
    dependencies.push(path.join(f.root, dependency.filename));
  }
  await run('npm', ['install', '--offline', '--ignore-scripts', '--omit=dev', '--no-audit', '--no-fund', '--cache', cache,
    '--prefix', prefix, path.join(f.root, packed.filename), ...dependencies], { cwd });
  const entrypoint = pathToFileURL(path.join(prefix, 'node_modules/@justinfischman/ai-dev-tooling/dist/src/lib/source.js')).href;
  const api = await run(process.execPath, ['--input-type=module', '-e', `
    const { ConfigFile, ConfigFileTemplate, HarnessFile, AgenticDevItemFile, Harness, AgenticDevItem } = await import(process.argv[1]);
    const file = new ConfigFile({ name: 'packed' }, 'agent');
    console.log(JSON.stringify({ value: file.deriveValue('$agent.name'), classes: [ConfigFileTemplate, HarnessFile, AgenticDevItemFile, Harness, AgenticDevItem].every(value => typeof value === 'function') }));
  `, entrypoint], { cwd });
  assert.deepEqual(JSON.parse(api.stdout), { value: 'packed', classes: true });
  const executable = path.join(prefix, 'node_modules/.bin/ai-dev-tooling');
  const description = await run(executable, ['describe', 'skill'], { cwd });
  assert.equal(JSON.parse(description.stdout).layout.entrypoint, 'SKILL.yaml');
  const harnessSchema = await run(executable, ['describe', 'harness'], { cwd });
  assert.equal(JSON.parse(harnessSchema.stdout).kind, 'harness');
  const fixtureProfile = path.join(f.root, 'packed-profile.json');
  await writeFile(fixtureProfile, JSON.stringify(await fakeProfileData({ name: 'packed' })));
  const cliModule = pathToFileURL(path.join(prefix, 'node_modules/@justinfischman/ai-dev-tooling/dist/src/cli.js')).href;
  const runPacked = async (...args: string[]) => run(process.execPath, ['--input-type=module', '-e', `
    const { readFile } = await import('node:fs/promises');
    const { main } = await import(process.argv[1]);
    const { Harness } = await import(process.argv[2]);
    const { parseProfile } = await import(new URL('./profile-loader.js', process.argv[2]));
    const { grantTargetKind } = await import(new URL('../lib/contracts.js', process.argv[2]));
    const profile = await parseProfile(JSON.parse(await readFile(process.argv[3], 'utf8')));
    const profiles = { list: async () => [profile.sections.name], load: async name => {
      if (name !== profile.sections.name) throw new Error('Unknown fixture profile');
      return new Harness(profile, 'packed-fixture', '', undefined, await grantTargetKind());
    } };
    await main(process.argv.slice(4), profiles);
  `, cliModule, entrypoint, fixtureProfile, ...args], { cwd });
  await runPacked('install', f.source, 'bundle:review-kit', '--harness', 'packed', '--home', f.home);
  await runPacked('connect', '--home', f.home, '--harness', 'packed', '--target', f.target);
  assert.match(await readFile(path.join(f.target, '.synth/agents/reviewer.md'), 'utf8'), /Required instructions/);
  assert.match(await readFile(path.join(f.target, '.synth/skills/inspect/references/details.md'), 'utf8'), /Inspect the implementation/);
});
