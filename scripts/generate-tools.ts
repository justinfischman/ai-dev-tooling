import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { canonicalTools } from '../src/lib/tool-catalog.js';
import { renderToolsCatalog } from '../src/lib/tools-codegen.js';

const target = fileURLToPath(new URL('../../src/definitions/tools-catalog.ts', import.meta.url));
const expected = renderToolsCatalog(canonicalTools());
if (process.argv.includes('--check')) {
  const current = await readFile(target, 'utf8').catch(() => '');
  if (current !== expected) throw new Error('src/definitions/tools-catalog.ts is stale: run `npm run generate:tools` and commit it');
  console.log('tools-catalog.ts is up to date');
} else {
  await writeFile(target, expected);
  console.log(`Wrote ${target}`);
}
