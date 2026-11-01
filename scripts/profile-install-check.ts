import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { stringify } from 'yaml';
import type { Harness } from '../src/models/harness.js';
import { applyPlan, planSnapshot, readInstallation, type Installation } from '../src/lib/installation.js';
import { loadSource } from '../src/lib/source.js';
import { select } from '../src/lib/selection.js';

/** Exercise real profile output only in a temporary artifact root; never run services or connect client settings. */
export async function checkProfileInstallation(harness: Harness): Promise<void> {
  const root = await mkdtemp(path.join(tmpdir(), 'adt-profile-check-'));
  try {
    const source = path.join(root, 'source');
    for (const kind of ['skill', 'mcp'] as const) {
      const folder = path.join(source, kind === 'skill' ? 'skills' : 'mcp', 'profile-check');
      await mkdir(folder, { recursive: true });
      const definition = { schemaVersion: 1, kind, name: 'profile-check', description: 'Isolated profile validation.', version: '1.0.0',
        ...kind === 'skill' ? { instructions: 'Validate generated output.', inputSchema: { type: 'object' }, keywords: [] } : { transport: { type: 'stdio', command: 'never-executed-profile-check' } } };
      await writeFile(path.join(folder, `${kind.toUpperCase()}.yaml`), stringify(definition));
    }
    const collection = await loadSource(source);
    const selected = select(collection, ['skill:profile-check', 'mcp:profile-check']);
    const target = path.join(root, 'artifacts');
    const next: Installation = { schemaVersion: 4, mode: 'artifact', harness: harness.name, profileDigest: harness.digest, roots: selected.roots,
      items: new Map(selected.items.map(entity => [entity.id, { entity, source: collection.source }])), outputs: [] };
    const plan = await planSnapshot(target, next, null, harness);
    await applyPlan(plan);
    const installed = await readInstallation(target, harness.name);
    if (!installed || installed.items.size !== 2) throw new Error(`${harness.name}: profile install did not persist its items`);
    for (const output of installed.outputs) if (output.kind === 'file' || output.kind === 'config') await readFile(path.join(target, output.path));
    const again = await planSnapshot(target, { ...installed, outputs: [] }, installed, harness);
    if (again.conflicts.length || again.changes.length) throw new Error(`${harness.name}: profile installation is not idempotent`);
    await applyPlan(await planSnapshot(target, { ...installed, roots: [], items: new Map(), outputs: [] }, installed, harness));
    if (await readInstallation(target, harness.name)) throw new Error(`${harness.name}: profile removal left installation state`);
  } finally { await rm(root, { recursive: true, force: true }); }
}
