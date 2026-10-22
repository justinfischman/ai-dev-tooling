import { lstat, mkdir, open, readFile } from 'node:fs/promises';
import path from 'node:path';
import { stringify as yaml } from 'yaml';
import { isErrno, type DataMap, type EntityId, type Kind } from '../types.js';
import { entityId, nonempty } from './validation.js';
import { loadContract, parseDefinition } from './contracts.js';
import { safePath } from './storage.js';

/** Scaffold the selected kind's validated definition and required package layout. */
export async function createEntity(root: string, id: EntityId, options: {
  description: string; version?: string; bodyFile?: string; dependencies?: string[];
}): Promise<string> {
  entityId(id);
  const [kind, name] = id.split(':') as [Kind, string];
  const contract = await loadContract(kind);
  const dependencies = (options.dependencies ?? []).map(entityId);
  if (kind === 'plugin' && !dependencies.length) throw new Error('Plugin bundles require at least one --dependency');
  if (options.bodyFile && (kind === 'mcp' || kind === 'plugin' || kind === 'hook')) throw new Error(`${kind} has no instruction body`);
  const instructions = options.bodyFile ? nonempty(await readFile(options.bodyFile, 'utf8'), 'body file') :
    '# Input\n\nDescribe the input.\n\n# Procedure\n\n1. Describe the procedure.\n\n# Output\n\nDescribe the output.\n';
  const base = { schemaVersion: 1, kind, name, description: nonempty(options.description, 'description'),
    version: nonempty(options.version ?? '1.0.0', 'version'), ...(dependencies.length && kind !== 'plugin' ? { dependencies } : {}) };
  let fields: DataMap;
  switch (kind) {
    case 'skill': fields = { instructions, inputSchema: { type: 'object' }, keywords: [], invocation: { automatic: false, alwaysInPrompt: false } }; break;
    case 'rule': fields = { instructions, activation: { mode: 'always' } }; break;
    case 'agent': fields = { instructions, inputs: [], outputs: [], resourceRequirements: [], permissions: {} }; break;
    case 'command': fields = { prompt: instructions, arguments: [] }; break;
    case 'mcp': fields = { transport: { type: 'stdio', command: 'REPLACE_WITH_SERVER_EXECUTABLE', args: [] }, scope: [] }; break;
    case 'hook': fields = { events: [{ name: 'tool.before' }], selector: { kind: 'all' }, effects: ['observe'],
      handler: { type: 'command', command: 'REPLACE_WITH_HOOK_EXECUTABLE', args: [], cwd: 'project', timeoutSeconds: 10, onError: 'allow' }, onUnsupported: 'fail' }; break;
    case 'plugin': fields = { components: dependencies }; break;
  }
  const definition = await parseDefinition({ ...base, ...fields }, kind, name);
  const directory = `${contract.directory}/${name}`;
  const folder = await safePath(root, directory);
  try { await lstat(folder); throw new Error(`Definition package already exists: ${directory}`); }
  catch (error) { if (!isErrno(error, 'ENOENT')) throw error; }
  await mkdir(path.dirname(folder), { recursive: true });
  await mkdir(folder);
  const file = await safePath(root, `${directory}/${contract.layout.entrypoint}`);
  const handle = await open(file, 'wx', 0o644);
  try { await handle.writeFile(yaml(definition, { lineWidth: 0, blockQuote: 'literal' })); } finally { await handle.close(); }
  return file;
}
