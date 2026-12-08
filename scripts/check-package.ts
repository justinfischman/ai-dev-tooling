import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSource } from '../src/lib/source.js';
import { ToolRegistry } from '../src/lib/tool-registry.js';
import { agentTools } from '../src/lib/capabilities.js';
import { select } from '../src/lib/selection.js';
import { allowlistSizes, emptyAllowlistProblems } from '../src/lib/tool-allowlist.js';
import { nativeToolNames, toolCoverageProblems, toolLiteralProblems, unknownToolReferences } from '../src/lib/tool-names.js';
import { profileChecks } from './profile-check-runner.js';
import { checkProfileInstallation } from './profile-install-check.js';
import { harnessNames, loadHarnessFile, loadHarness } from '../src/lib/harness.js';

/** TypeScript files under a folder (declaration files excluded), skipping the named top-level subfolders. */
async function typescriptFiles(directory: string, skip: string[]): Promise<string[]> {
  const found: string[] = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) { if (!skip.includes(entry.name)) found.push(...await typescriptFiles(path.join(directory, entry.name), [])); }
    else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) found.push(path.join(directory, entry.name));
  }
  return found;
}

const pkg = JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf8')) as { private?: boolean; bin?: Record<string, string> };
if (pkg.private || pkg.bin?.['ai-dev-tooling'] !== 'dist/src/cli.js' || Object.keys(pkg.bin).length !== 1) throw new Error('Expected one publishable CLI');
for (const removed of ['../src/hooks/', '../src/runtime/']) {
  try { await stat(new URL(removed, import.meta.url)); throw new Error(`dist/src/${removed.slice(7)} must not ship: hooks are not installer content`); }
  catch (error) { if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error; }
}
const collection = await loadSource(fileURLToPath(new URL('../../bundled/', import.meta.url)));
const profiles = await harnessNames();
if (!['claude-code', 'codex', 'opencode'].every(profile => profiles.includes(profile))) throw new Error('Missing required harness profile');
const problems: string[] = [];
const args = process.argv.slice(2);
if (args.length && (args.length !== 2 || !['--profile', '--harness'].includes(args[0]) || !args[1])) throw new Error('Usage: check-package [--profile <file> | --harness <name>]');
const loaded = args[0] === '--profile' ? [await loadHarnessFile(args[1])] : await Promise.all((args[0] === '--harness' ? [args[1]] : profiles).map(profile => loadHarness(profile)));
for (const profile of loaded) problems.push(...toolCoverageProblems(profile.name, profile.tools));
const repo = fileURLToPath(new URL('../../', import.meta.url));
const sources = (await Promise.all(['src', 'bundled'].map(folder => typescriptFiles(path.join(repo, folder), folder === 'src' ? ['harnesses'] : [])))).flat();
problems.push(...toolLiteralProblems(nativeToolNames(loaded.map(profile => profile.tools)), await Promise.all(sources.map(async file => ({ path: path.relative(repo, file), text: await readFile(file, 'utf8') })))));
const selectors = [...collection.items.values()].flatMap(item => {
  const definition = item.definition;
  if (definition.kind === 'agent') return agentTools(definition).map(tool => tool.selector);
  return [];
});
for (const selector of unknownToolReferences(selectors, ToolRegistry.of((await Promise.all(profiles.map(profile => loadHarness(profile)))).concat(loaded).map(profile => ({ name: profile.name, tools: profile.tools }))))) problems.push(`bundled definitions use ${selector}, which neither the tool catalog nor a profile defines`);
const everything = select(collection, [...collection.items.keys()]);
for (const profile of loaded) {
  const sizes = allowlistSizes(everything, profile);
  problems.push(...emptyAllowlistProblems(profile.name, sizes));
  if (sizes.length) console.log(`${profile.name}: rendered tool lists ${sizes.map(size => `${size.id.replace(/^[a-z]+:/, '')}=${size.rendered}`).join(' ')}`);
}
if (problems.length) throw new Error(`Tool coverage:\n${problems.join('\n')}`);
for (const profile of loaded) await checkProfileInstallation(profile);
console.log(`Validated ${collection.items.size} bundled definitions and ${loaded.length} harness profiles, including isolated install/idempotence/remove checks`);

if (!args.length) {
  await import('./profile-checks/source-neutrality.js');
  console.log(`Validated ${await profileChecks.run()} recorded native-profile regressions`);
}
