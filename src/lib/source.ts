import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { lstat, readdir, readFile, realpath, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { KINDS, kindFolder, isErrno, type Collection, type DataMap, type ItemId, type Kind, type Resource, type SourceSpec, type Tool } from '../types.js';
import { dataMap, digest, itemId, mcpConfig, nonempty, relativePath, slug, stringList, yamlMap } from './validation.js';
import { mapMarkdownLinks } from './references.js';
import { select } from './selection.js';

const run = promisify(execFile);

async function directoryEntries(directory: string): Promise<string[]> {
  try {
    const stat = await lstat(directory);
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error(`${directory}: expected real directory`);
    return (await readdir(directory)).sort();
  } catch (error) { if (isErrno(error, 'ENOENT')) return []; throw error; }
}

async function fileBytes(file: string): Promise<Buffer> {
  const stat = await lstat(file);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error(`${file}: expected real file`);
  return readFile(file);
}

async function resources(directory: string, prefix = ''): Promise<Resource[]> {
  const result: Resource[] = [];
  for (const name of await directoryEntries(directory)) {
    const file = path.join(directory, name);
    const stat = await lstat(file);
    const relative = prefix ? `${prefix}/${name}` : name;
    relativePath(relative);
    if (stat.isSymbolicLink()) throw new Error(`${file}: source symlinks are forbidden`);
    if (stat.isDirectory()) result.push(...await resources(file, relative));
    else result.push({ path: relative, bytes: await fileBytes(file), executable: (stat.mode & 0o111) !== 0 });
  }
  return result;
}

function dependencies(metadata: DataMap): ItemId[] {
  const result = stringList(metadata.dependencies ?? [], 'dependencies').map(itemId);
  for (const [field, kind] of [['skills', 'skill'], ['agents', 'agent'], ['mcp', 'mcp']] as const) {
    for (const name of stringList(metadata[field] ?? [], field)) result.push(itemId(`${kind}:${name}`));
  }
  if (metadata.rules !== undefined) {
    if (!Array.isArray(metadata.rules)) throw new Error('rules: expected array');
    for (const rule of metadata.rules) {
      if (typeof rule === 'string' && !/\s/.test(rule)) result.push(itemId(`rule:${rule}`));
      else if (!(typeof rule === 'string' && rule.trim()) &&
               !(rule !== null && typeof rule === 'object' && !Array.isArray(rule) && typeof rule.inline === 'string')) {
        throw new Error('rules: expected named rule or inline instructions');
      }
    }
  }
  for (const tool of stringList(metadata.tools ?? [], 'tools')) {
    if (tool.includes('.')) {
      const [server, ...parts] = tool.split('.');
      if (!parts.join('.') || /\s/.test(tool)) throw new Error(`Invalid qualified tool: ${tool}`);
      result.push(itemId(`mcp:${server}`));
    }
  }
  // Installer resource references name an owning capsule and therefore import it.
  for (const match of JSON.stringify(metadata.config ?? {}).matchAll(/\$\{AI_DEV_TOOLING_HOME\}\/(agents|skills|rules|commands)\/([a-z0-9-]+)\//g)) {
    result.push(itemId(`${match[1].slice(0, -1)}:${match[2]}`));
  }
  return [...new Set(result)].sort();
}

function toolRecord(kind: Kind, name: string, metadata: DataMap, body: string, files: Resource[], version: string, entryPath: string, resourceBase: string): Tool {
  slug(name);
  if (metadata.name !== name) throw new Error(`${kind}:${name}: name must match filename or folder`);
  const description = nonempty(metadata.description, `${kind}:${name}.description`);
  if (!['mcp', 'plugin'].includes(kind)) nonempty(body, `${kind}:${name}.body`);
  if (kind === 'mcp') mcpConfig(metadata.config, `mcp:${name}`);
  const deps = dependencies(metadata);
  if (kind === 'plugin' && !deps.length) throw new Error(`plugin:${name}: portable plugin must contain dependencies`);
  const id = itemId(`${kind}:${name}`);
  return {
    id, kind, name, description, version, metadata, body, entryPath, resourceBase, dependencies: deps, resources: files,
    digest: digest(JSON.stringify({ kind, name, version, metadata, body, entryPath, resourceBase, resources: files.map(file => [file.path, digest(file.bytes), file.executable]) })),
  };
}

function yamlTool(text: string, kind: Kind, name: string, files: Resource[], context: string, entryPath: string, resourceBase: string): Tool {
  const definition = yamlMap(text, context);
  const fields = ['schemaVersion', 'kind', 'name', 'description', 'version', 'body', 'dependencies', 'metadata', 'config'];
  for (const key of Object.keys(definition)) if (!fields.includes(key)) throw new Error(`${context}: unknown field ${key}`);
  if (definition.schemaVersion !== 1 || definition.kind !== kind) throw new Error(`${context}: expected schemaVersion: 1 and kind: ${kind}`);
  const metadata = dataMap(definition.metadata ?? {}, `${context}.metadata`);
  for (const key of ['name', 'description', 'dependencies', 'config']) if (metadata[key] !== undefined) {
    throw new Error(`${context}: ${key} belongs at definition root`);
  }
  const version = nonempty(definition.version, `${context}.version`);
  if (definition.body !== undefined && typeof definition.body !== 'string') throw new Error(`${context}: body must be text`);
  return toolRecord(kind, name, {
    ...metadata, name: definition.name ?? '', description: definition.description ?? '',
    dependencies: definition.dependencies ?? [], ...(definition.config === undefined ? {} : { config: definition.config }),
  }, typeof definition.body === 'string' ? definition.body : '', files, version, entryPath, resourceBase);
}

function markdownTool(text: string, kind: Kind, name: string, files: Resource[], context: string, entryPath: string, resourceBase: string): Tool {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/.exec(text);
  if (!match) throw new Error(`${context}: YAML frontmatter required`);
  const metadata = yamlMap(match[1], context);
  if (metadata.dependencies !== undefined) {
    metadata.dependencies = stringList(metadata.dependencies, 'dependencies').map(id => id.includes(':') ? id : `skill:${id}`);
  }
  return toolRecord(kind, name, metadata, match[2], files, typeof metadata.version === 'string' ? metadata.version : 'unversioned', entryPath, resourceBase);
}

/** Read canonical YAML and the repository's existing capsule layout into the same model. */
export async function loadSource(directory: string, source?: SourceSpec, revision?: string): Promise<Collection> {
  const stat = await lstat(directory);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error(`${directory}: expected real collection root`);
  const root = await realpath(directory);
  // Collections may never override transformation policies owned by this package.
  for (const reserved of ['harnesses', 'harness']) {
    if ((await directoryEntries(path.join(root, reserved))).length) throw new Error(`Collections cannot supply ${reserved} configurations`);
  }
  const items = new Map<ItemId, Tool>();
  const add = (tool: Tool): void => {
    if (items.has(tool.id)) throw new Error(`Duplicate definition: ${tool.id}`);
    items.set(tool.id, tool);
  };
  for (const kind of KINDS) {
    const folder = path.join(root, kindFolder(kind));
    for (const entry of await directoryEntries(folder)) {
      if (kind === 'agent' && entry === 'resources') continue;
      const file = path.join(folder, entry);
      const entryStat = await lstat(file);
      if (entryStat.isSymbolicLink()) throw new Error(`${file}: source symlinks are forbidden`);
      if (entryStat.isDirectory()) {
        const name = slug(entry);
        const files = await resources(file);
        const yamlEntries = files.filter(resource => ['tool.yaml', 'tool.yml'].includes(resource.path));
        const legacy = files.filter(resource => resource.path === 'SKILL.md');
        if (yamlEntries.length > 1 || (yamlEntries.length && legacy.length)) throw new Error(`${file}: duplicate entrypoints`);
        const main = yamlEntries[0] ?? legacy[0];
        if (!main) throw new Error(`${file}: expected tool.yaml`);
        const owned = files.filter(resource => resource !== main);
        const resourceBase = `${kindFolder(kind)}/${name}`;
        const entryPath = `${resourceBase}/${main.path}`;
        add(yamlEntries.length ? yamlTool(main.bytes.toString('utf8'), kind, name, owned, file, entryPath, resourceBase) :
          markdownTool(main.bytes.toString('utf8'), kind, name, owned, file, entryPath, resourceBase));
      } else if (/\.ya?ml$/.test(entry)) {
        const name = slug(entry.replace(/\.ya?ml$/, ''));
        add(yamlTool((await fileBytes(file)).toString('utf8'), kind, name, [], file, `${kindFolder(kind)}/${entry}`, `${kindFolder(kind)}/${name}`));
      } else if (kind === 'agent' && entry.endsWith('.md')) {
        const name = slug(entry.slice(0, -3));
        const resourceBase = `agents/resources/${name}`;
        const owned = await resources(path.join(root, resourceBase));
        add(markdownTool((await fileBytes(file)).toString('utf8'), kind, name, owned, file, `agents/${entry}`, resourceBase));
      } else if (kind === 'mcp' && entry.endsWith('.json')) {
        const document = dataMap(JSON.parse((await fileBytes(file)).toString('utf8')) as unknown, file);
        for (const [name, config] of Object.entries(dataMap(document.mcpServers, file))) {
          add(toolRecord('mcp', name, { name, description: `MCP server ${name}`, config }, '', [], 'unversioned', `mcp/${entry}`, `mcp/${name}`));
        }
      } else throw new Error(`${file}: unsupported collection entry; use YAML`);
    }
  }
  if (!items.size) throw new Error(`${root}: no installable objects`);
  for (const tool of items.values()) for (const dependency of tool.dependencies) {
    if (!items.has(dependency)) throw new Error(`Missing dependency: ${tool.id} -> ${dependency}`);
  }
  for (const name of await directoryEntries(path.join(root, 'agents/resources'))) {
    if (!items.has(itemId(`agent:${name}`))) throw new Error(`Orphan agent resources: ${name}`);
  }
  const collection: Collection = { source: source ?? { location: root }, ...(revision ? { revision } : {}), items };
  validateReferences(collection);
  return collection;
}

function validateReferences(collection: Collection): void {
  const owners = new Map<string, ItemId[]>();
  for (const tool of collection.items.values()) {
    owners.set(tool.entryPath, [...owners.get(tool.entryPath) ?? [], tool.id]);
    for (const resource of tool.resources) owners.set(`${tool.resourceBase}/${resource.path}`, [tool.id]);
  }
  for (const tool of collection.items.values()) {
    const allowed = new Set(select(collection, [tool.id]).items.map(item => item.id));
    const files = [{ path: tool.entryPath, text: tool.body }, ...tool.resources.filter(file => file.path.endsWith('.md')).map(file => ({ path: `${tool.resourceBase}/${file.path}`, text: file.bytes.toString('utf8') }))];
    for (const file of files) mapMarkdownLinks(file.text, reference => {
      if (/^file:/i.test(reference) || reference.startsWith('/') || reference.includes('\\')) throw new Error(`${tool.id}: resource link must be portable: ${reference}`);
      if (/^(?:[a-z][a-z0-9+.-]*:|#)/i.test(reference)) return reference;
      const clean = decodeURIComponent(reference.split(/[?#]/)[0]);
      if (!clean) return reference;
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(file.path), clean));
      const linked = owners.get(target) ?? [...owners].filter(([name]) => name.startsWith(`${target}/`)).flatMap(([, ids]) => ids);
      if (!linked.length || linked.some(id => !allowed.has(id))) throw new Error(`${tool.id}: unresolved or undeclared resource link ${reference}`);
      return reference;
    });
  }
}

export function normalizeSource(spec: SourceSpec): SourceSpec {
  if (/^(https|ssh|file):\/\//.test(spec.location)) {
    const url = new URL(spec.location);
    if (url.password || url.hash || url.search) throw new Error('Repository URL must not contain passwords, queries, or fragments; use --ref and --source-root');
    if (spec.ref?.startsWith('-')) throw new Error('Invalid Git ref');
  } else {
    if (/^[a-z][a-z0-9+.-]*:/i.test(spec.location)) throw new Error('Source must be a local directory or https://, ssh://, file:// Git repository');
    if (spec.ref) throw new Error('--ref requires a Git repository URL');
    spec = { ...spec, location: path.resolve(spec.location) };
  }
  if (spec.root) relativePath(spec.root);
  return spec;
}

/** Clone into a disposable snapshot; no repository scripts, submodules or services run. */
export async function withSource<T>(input: SourceSpec, action: (collection: Collection) => Promise<T>): Promise<T> {
  const spec = normalizeSource(input);
  if (!/^(https|ssh|file):\/\//.test(spec.location)) {
    const base = await realpath(spec.location);
    const directory = spec.root ? path.join(base, spec.root) : base;
    const resolved = await realpath(directory);
    if (resolved !== base && !resolved.startsWith(`${base}${path.sep}`)) throw new Error('Source root escapes collection');
    return action(await loadSource(directory, spec));
  }
  const temporary = await mkdtemp(path.join(tmpdir(), 'ai-dev-tooling-source-'));
  const repository = path.join(temporary, 'repository');
  const git = async (args: string[]): Promise<string> => {
    const { stdout } = await run('git', ['-c', 'core.hooksPath=/dev/null', ...args], {
      timeout: 120_000, maxBuffer: 4 * 1024 * 1024,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_CONFIG_NOSYSTEM: '1', GIT_LFS_SKIP_SMUDGE: '1' },
    });
    return stdout.trim();
  };
  try {
    await git(['clone', '--no-checkout', '--depth', '1', '--', spec.location, repository]);
    if (spec.ref) await git(['-C', repository, 'fetch', '--depth', '1', 'origin', spec.ref]);
    const commit = await git(['-C', repository, 'rev-parse', '--verify', spec.ref ? 'FETCH_HEAD^{commit}' : 'HEAD^{commit}']);
    await git(['-C', repository, '-c', 'core.autocrlf=false', 'checkout', '--detach', commit]);
    const directory = spec.root ? path.join(repository, spec.root) : repository;
    const resolved = await realpath(directory);
    const repositoryRoot = await realpath(repository);
    if (resolved !== repositoryRoot && !resolved.startsWith(`${repositoryRoot}${path.sep}`)) throw new Error('Source root escapes repository');
    return await action(await loadSource(directory, spec, commit));
  } finally { await rm(temporary, { recursive: true, force: true }); }
}
