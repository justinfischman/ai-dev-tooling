import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { harnessNames, loadHarness } from '../src/lib/harness.js';
import { renderToolNamesDoc } from '../src/lib/tool-names-doc.js';

const target = fileURLToPath(new URL('../../docs/tool-names.md', import.meta.url));
const profiles = await Promise.all((await harnessNames()).map(async name => ({ name, tools: (await loadHarness(name)).tools })));
const expected = renderToolNamesDoc(profiles);
if (process.argv.includes('--check')) {
  const current = await readFile(target, 'utf8').catch(() => '');
  if (current !== expected) throw new Error('docs/tool-names.md is stale: run `npm run generate:tool-names` and commit it');
  console.log('tool-names.md is up to date');
} else {
  await writeFile(target, expected);
  console.log(`Wrote ${target}`);
}
