import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
async function sources(directory: string): Promise<string[]> {
  const files: string[] = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await sources(file));
    else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) files.push(file);
  }
  return files;
}

test('unit sources use invented profiles and never load a shipped profile or recorded client payload', async () => {
  // Discover filenames only; never read profile contents. The architecture guard uses the same discovery boundary.
  const names = (await readdir(path.join(root, 'src', 'harnesses'))).filter(name => name.endsWith('.yaml')).map(name => name.slice(0, -5));
  const problems: string[] = [];
  for (const file of await sources(path.join(root, 'tests'))) {
    const text = await readFile(file, 'utf8');
    for (const name of names) if (text.toLowerCase().includes(name.toLowerCase())) problems.push(`${path.relative(root, file)} names ${name}`);
    if (/\bloadHarness\s*(?:\(|,|}|as\b)/.test(text)) problems.push(`${path.relative(root, file)} imports or calls the package profile loader`);
    if (/src[\/]harnesses[\/]/.test(text)) problems.push(`${path.relative(root, file)} directly names a shipped profile path`);
    if (/fixtures[\/](?:hooks|envelopes)[\/]/.test(text)) problems.push(`${path.relative(root, file)} reads recorded native payloads`);
  }
  assert.deepEqual(problems, []);
});
