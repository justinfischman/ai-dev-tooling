import { AgenticDevItem } from '../models/agentic-dev-item.js';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { lstat, readdir, readFile, realpath, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { KINDS, isErrno, type Collection, type EntityId, type Resource, type SourceSpec } from '../types.js';
import { entityId, relativePath, slug, yamlMap } from './validation.js';
import { instructionsFor } from '../definitions/index.js';
import { loadContract, packageDefinition, parseDefinition, validateLayout } from './contracts.js';
import { mapMarkdownLinks } from './references.js';
import { select } from './selection.js';

export type { SkillDefinition, RuleDefinition, MCPDefinition, BundleDefinition, CommandDefinition, AgentDefinition, Definition, JsonSchema, JsonSchemaObject, CapabilityGroup, AgentPermissions, InvocationPolicy, SkillInterface } from '../definitions/index.js';
export type { DirectoryPackage, EntityPackage, EntityId, Collection, HarnessDefinition, InstallationScope, ScopeLayout } from '../types.js';
export { loadContract, parseDefinition } from './contracts.js';

const run = promisify(execFile);

async function directoryEntries(directory: string): Promise<string[]> {
  try {
    const stat = await lstat(directory);
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error(`${directory}: expected real directory`);
    return (await readdir(directory)).sort();
  } catch (error) { if (isErrno(error, 'ENOENT')) return []; throw error; }
}

interface PackageContents { entries: { path: string; type: 'file' | 'directory' }[]; files: Resource[] }
async function packageContents(directory: string, prefix = ''): Promise<PackageContents> {
  const result: PackageContents = { entries: [], files: [] };
  for (const name of await directoryEntries(directory)) {
    const file = path.join(directory, name);
    const stat = await lstat(file);
    const relative = relativePath(prefix ? `${prefix}/${name}` : name);
    if (stat.isSymbolicLink() || (!stat.isFile() && !stat.isDirectory())) throw new Error(`${file}: symlinks and special files are forbidden`);
    result.entries.push({ path: relative, type: stat.isDirectory() ? 'directory' : 'file' });
    if (stat.isDirectory()) {
      const nested = await packageContents(file, relative);
      result.entries.push(...nested.entries); result.files.push(...nested.files);
    } else result.files.push({ path: relative, bytes: await readFile(file), executable: (stat.mode & 0o111) !== 0 });
  }
  return result;
}

/** Package layouts and definition schemas are enforced before dependency resolution. */
export async function loadSource(directory: string, source?: SourceSpec, revision?: string): Promise<Collection> {
  const stat = await lstat(directory);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error(`${directory}: expected real collection root`);
  const root = await realpath(directory);
  for (const reserved of ['harnesses', 'harness', 'contracts']) {
    if ((await directoryEntries(path.join(root, reserved))).length) throw new Error(`Collections cannot supply ${reserved} configurations`);
  }
  if ((await directoryEntries(path.join(root, 'hooks'))).length) throw new Error('Collection contains a legacy hooks/ folder: hooks are no longer an installer kind. Move client-specific hook code to the consumer and remove hooks/; see docs/migration-hooks-removal.md');
  if ((await directoryEntries(path.join(root, 'plugins'))).length) throw new Error('Collection contains a legacy plugins/ folder: the plugin kind was renamed to bundle. Move plugins/<name>/PLUGIN.yaml to bundles/<name>/BUNDLE.yaml (kind: bundle), drop hook components, and move any bundle assets into component packages; see docs/migration-hooks-removal.md');
  const items = new Map<EntityId, AgenticDevItem>();
  for (const kind of KINDS) {
    const contract = await loadContract(kind);
    const folder = path.join(root, contract.directory);
    for (const entry of await directoryEntries(folder)) {
      const name = slug(entry, `${kind} package directory`);
      const directory = path.join(folder, name);
      const contents = await packageContents(directory);
      if (kind === 'bundle') {
        if (contents.entries.some(entry => entry.path === 'PLUGIN.yaml')) throw new Error(`bundle:${name}: legacy PLUGIN.yaml found; rename it to BUNDLE.yaml with kind: bundle; see docs/migration-hooks-removal.md`);
        if (contents.entries.some(entry => entry.path === 'assets' || entry.path.startsWith('assets/'))) throw new Error(`bundle:${name}: bundles no longer carry assets/; move procedural or runtime assets into a component package (skill, command, rule, MCP); see docs/migration-hooks-removal.md`);
      }
      validateLayout(contract, contents.entries);
      const main = contents.files.find(resource => resource.path === contract.layout.entrypoint)!;
      const definition = await parseDefinition(yamlMap(main.bytes.toString('utf8'), `${directory}/${main.path}`), kind, name);
      const resourceBase = `${contract.directory}/${name}`;
      const entity = await packageDefinition(definition, contents.files.filter(resource => resource !== main), `${resourceBase}/${main.path}`, resourceBase, contents.entries.filter(entry => entry.type === 'directory').map(entry => entry.path));
      if (items.has(entity.id)) throw new Error(`Duplicate definition: ${entity.id}`);
      items.set(entity.id, entity);
    }
  }
  if (!items.size) throw new Error(`${root}: no installable definitions`);
  for (const entity of items.values()) for (const dependency of entity.dependencies) {
    if (!items.has(dependency)) throw new Error(`Missing dependency: ${entity.id} -> ${dependency}`);
  }
  for (const entity of items.values()) {
    if (entity.definition.kind !== 'agent') continue;
    for (const skill of entity.definition.preloadSkills ?? []) {
      if (!entity.dependencies.includes(`skill:${skill}`)) throw new Error(`${entity.id}: preloadSkills entry skill:${skill} is not a declared dependency`);
    }
  }
  const collection: Collection = { source: source ?? { location: root }, ...(revision ? { revision } : {}), items };
  validateReferences(collection);
  return collection;
}

function validateReferences(collection: Collection): void {
  const owners = new Map<string, EntityId[]>();
  for (const entity of collection.items.values()) {
    owners.set(entity.entryPath, [entity.id]);
    for (const directory of entity.directories) owners.set(`${entity.resourceBase}/${directory}`, [entity.id]);
    for (const resource of entity.resources) owners.set(`${entity.resourceBase}/${resource.path}`, [entity.id]);
  }
  for (const entity of collection.items.values()) {
    const allowed = new Set(select(collection, [entity.id]).items.map(item => item.id));
    const files = [{ path: entity.entryPath, text: instructionsFor(entity.definition) }, ...entity.resources.filter(file => file.path.endsWith('.md')).map(file => ({ path: `${entity.resourceBase}/${file.path}`, text: file.bytes.toString('utf8') }))];
    for (const file of files) mapMarkdownLinks(file.text, reference => {
      if (/^file:/i.test(reference) || reference.startsWith('/') || reference.includes('\\')) throw new Error(`${entity.id}: resource link must be portable: ${reference}`);
      if (/^(?:[a-z][a-z0-9+.-]*:|#)/i.test(reference)) return reference;
      const clean = decodeURIComponent(reference.split(/[?#]/)[0]);
      if (!clean) return reference;
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(file.path), clean)).replace(/\/$/, '');
      const linked = owners.get(target) ?? [...owners].filter(([name]) => name.startsWith(`${target}/`)).flatMap(([, ids]) => ids);
      if (!linked.length || linked.some(id => !allowed.has(id))) throw new Error(`${entity.id}: unresolved or undeclared resource link ${reference}`);
      return reference;
    });
    if (entity.definition.kind === 'skill') for (const icon of [entity.definition.interface?.iconSmall, entity.definition.interface?.iconLarge]) {
      if (icon && !owners.has(`${entity.resourceBase}/${icon.replace(/^\.\//, '')}`)) throw new Error(`${entity.id}: missing interface icon resource ${icon}`);
    }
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

export { ConfigFile } from '../models/config-file.js';
export { ConfigFileTemplate, ObjectReferenceTemplate, LiteralValueTemplate } from '../models/config-file-template.js';
export { HarnessFile } from '../models/harness-file.js';
export { AgenticDevItemFile } from '../models/agentic-dev-item-file.js';
export { Harness } from '../models/harness.js';
export { AgenticDevItem } from '../models/agentic-dev-item.js';
export type { ConfigFileValue, ConfigValueTemplate, ConfigFields } from '../config-types.js';
