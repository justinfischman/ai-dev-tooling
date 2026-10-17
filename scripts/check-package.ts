import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { loadSource } from '../src/lib/source.js';
import { harnessNames, loadHarness } from '../src/lib/harness.js';

const pkg = JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf8')) as { private?: boolean; bin?: Record<string, string> };
if (pkg.private || pkg.bin?.['ai-dev-tooling'] !== 'dist/src/cli.js' || Object.keys(pkg.bin).length !== 1) throw new Error('Expected one publishable CLI');
const collection = await loadSource(fileURLToPath(new URL('../../bundled/', import.meta.url)));
const profiles = await harnessNames();
if (!['claude-code', 'codex', 'opencode'].every(profile => profiles.includes(profile))) throw new Error('Missing required harness profile');
for (const profile of profiles) await loadHarness(profile);
console.log(`Validated ${collection.items.size} bundled definitions and ${profiles.length} harness profiles`);
