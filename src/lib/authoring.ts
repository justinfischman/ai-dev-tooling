import { lstat, mkdir, open, readFile } from 'node:fs/promises';
import path from 'node:path';
import { stringify as yaml } from 'yaml';
import { isErrno, kindFolder, type ItemId } from '../types.js';
import { itemId, nonempty } from './validation.js';
import { safePath } from './storage.js';

/** Scaffold one canonical record; existing definitions are never overwritten. */
export async function createTool(root: string, id: ItemId, options: {
  description: string; version?: string; bodyFile?: string; dependencies?: string[];
}): Promise<string> {
  itemId(id);
  const [kind, name] = id.split(':') as [Parameters<typeof kindFolder>[0], string];
  const description = nonempty(options.description, 'description');
  const dependencies = (options.dependencies ?? []).map(itemId);
  if (kind === 'plugin' && !dependencies.length) throw new Error('Plugin bundles require at least one --dependency');
  const folder = `${kindFolder(kind)}/${name}`;
  for (const candidate of [`${kindFolder(kind)}/${name}.yaml`, `${kindFolder(kind)}/${name}.yml`, `${folder}/tool.yml`, `${folder}/SKILL.md`,
    ...(kind === 'agent' ? [`agents/${name}.md`] : [])]) {
    try { await lstat(await safePath(root, candidate)); throw new Error(`Definition already exists: ${candidate}`); }
    catch (error) { if (!isErrno(error, 'ENOENT')) throw error; }
  }
  const file = await safePath(root, `${folder}/tool.yaml`);
  const body = options.bodyFile ? nonempty(await readFile(options.bodyFile, 'utf8'), 'body file') :
    kind === 'skill' ? '# Input\n\nDescribe the input.\n\n# Procedure\n\n1. Describe the procedure.\n\n# Output\n\nDescribe the output.\n' :
    `# ${name}\n\nDescribe the ${kind} instructions.\n`;
  const definition = {
    schemaVersion: 1, kind, name, description, version: nonempty(options.version ?? '1.0.0', 'version'),
    ...(dependencies.length ? { dependencies } : {}),
    ...(kind === 'mcp' ? { config: { command: 'REPLACE_WITH_SERVER_EXECUTABLE', args: [] } } : kind === 'plugin' ? {} : { body }),
  };
  await mkdir(path.dirname(file), { recursive: true });
  const handle = await open(file, 'wx', 0o644);
  try { await handle.writeFile(yaml(definition, { lineWidth: 0 })); } finally { await handle.close(); }
  return file;
}
