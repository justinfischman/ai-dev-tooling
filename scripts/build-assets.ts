import { chmod, copyFile, mkdir, readdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
async function walk(directory: string): Promise<string[]> {
  const result: string[] = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) result.push(...await walk(file));
    else if (entry.isFile()) result.push(file);
  }
  return result;
}

// tsc does not remove outputs for deleted source files. Never ship stale implementations.
for (const folder of ['src', 'tests', 'scripts']) {
  for (const emitted of await walk(path.join(root, 'dist', folder))) {
    if (!/\.(js|d\.ts)(\.map)?$/.test(emitted)) continue;
    const source = emitted.replace(`${path.sep}dist${path.sep}`, path.sep).replace(/\.(js|d\.ts)(\.map)?$/, '.ts');
    try { await stat(source); } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') await rm(emitted);
      else throw error;
    }
  }
}
const destination = path.join(root, 'dist/src/harnesses');
await rm(destination, { recursive: true, force: true });
await mkdir(destination, { recursive: true });
for (const profile of await readdir(path.join(root, 'src/harnesses'))) {
  if (profile.endsWith('.yaml')) await copyFile(path.join(root, 'src/harnesses', profile), path.join(destination, profile));
}
// Hook machinery was removed (ADR-0021). Drop any compiled output of the deleted source folders from an older build.
for (const removed of ['src/hooks', 'src/runtime']) await rm(path.join(root, 'dist', removed), { recursive: true, force: true });
const contracts = path.join(root, 'dist/src/contracts');
await rm(contracts, { recursive: true, force: true });
await mkdir(contracts, { recursive: true });
for (const name of await readdir(path.join(root, 'src/contracts'))) {
  if (name.endsWith('.yaml')) await copyFile(path.join(root, 'src/contracts', name), path.join(contracts, name));
}
// Build every owned TypeScript capsule helper without a second hand-maintained registry.
for (const source of await walk(path.join(root, 'bundled'))) {
  if (!source.endsWith('.ts') || source.endsWith('.d.ts')) continue;
  const emitted = path.join(root, 'dist', path.relative(root, source)).replace(/\.ts$/, '.js');
  const target = source.replace(/\.ts$/, '.js');
  await copyFile(emitted, target);
  await chmod(target, 0o755);
}
await chmod(path.join(root, 'dist/src/cli.js'), 0o755);
await copyFile(path.join(root, 'src/README.md'), path.join(root, 'dist/src/README.md'));
