import type { AgenticDevItem } from '../models/agentic-dev-item.js';
import path from 'node:path';
import { readdir } from 'node:fs/promises';
import { parse as parseToml, stringify as stringifyToml } from 'smol-toml';
import { parse as parseJsonc, modify, applyEdits, type ParseError } from 'jsonc-parser';
import { stringify as yaml } from 'yaml';
import { isErrno, isRecord, type Collection, type DataMap, type Harness, type EntityId, type SourceSpec, type InstallationScope } from '../types.js';
import { dataMap, digest, entityId, relativePath, slug, yamlMap } from './validation.js';
import { packageProfiles, type ProfileProvider } from './harness.js';
import { expandSelectors, select } from './selection.js';
import { render } from './render.js';
import { change, commit, directoryChange, directoryTree, optionalDirectory, fileDigest, optionalFile, safePath, type Change } from './storage.js';
import { normalizeSource, withSource } from './source.js';
import { KINDS, type Kind } from '../types.js';
import { packageDefinition, parseDefinition } from './contracts.js';
import { BLOCK_BEGIN, BLOCK_END, blockIntact, composeBlock, isSectionName, locateBlock, type BlockContributor, type BlockOwnership } from './instruction-block.js';
import { defaultMergeStrategies, stable, type MergeContext, type MergeName } from './config-merge.js';

const mergeStrategies = defaultMergeStrategies();

export interface InstalledEntity { entity: AgenticDevItem; source: SourceSpec; revision?: string }
interface FileOwnership { kind: 'file'; path: string; digest: string }
/** `merge` is persisted only for `groups`; absent means `entries`, so states written before group ownership stay valid. */
interface ConfigOwnership { kind: 'config'; path: string; format: 'json' | 'toml'; section: string; entries: DataMap; merge?: 'groups' }
interface DirectoryOwnership { kind: 'directory'; path: string }
type Ownership = FileOwnership | BlockOwnership | ConfigOwnership | DirectoryOwnership;
export interface Installation {
  schemaVersion: 4;
  mode: 'artifact' | 'connected' | 'direct';
  scope?: InstallationScope;
  harness: string;
  profileDigest: string;
  roots: EntityId[];
  items: Map<EntityId, InstalledEntity>;
  outputs: Ownership[];
}
export interface Plan {
  root: string;
  next: Installation;
  changes: Change[];
  conflicts: string[];
  notes: string[];
}
const stateDirectory = '.ai-dev-tooling/state';
/** Schema 3 kept one state per root here; it is read for migration and removed by the next write for its harness. */
const legacyStatePath = '.ai-dev-tooling/state.yaml';
const statePath = (harness: string): string => `${stateDirectory}/${slug(harness, 'state harness')}.yaml`;
const stateSnapshots = new WeakMap<Installation, { bytes: string; mode: number; path: string }>();
const sameSource = (left: SourceSpec, right: SourceSpec): boolean => left.location === right.location && (left.root ?? '') === (right.root ?? '') && (left.ref ?? '') === (right.ref ?? '');

function serialize(state: Installation): string {
  return yaml({
    schemaVersion: state.schemaVersion, mode: state.mode,
    ...(state.scope ? { scope: state.scope } : {}),
    harness: state.harness, profileDigest: state.profileDigest, roots: state.roots, outputs: state.outputs,
    items: [...state.items.values()].sort((a, b) => a.entity.id.localeCompare(b.entity.id)).map(entry => ({
      ...entry, entity: { ...entry.entity, resources: entry.entity.resources.map(resource => ({ ...resource, bytes: resource.bytes.toString('base64') })) },
    })),
  }, { lineWidth: 0, aliasDuplicateObjects: false });
}

/** Parse and validate one state file; schema 3 is accepted only from the legacy location. */
async function loadState(root: string, relative: string, version: 3 | 4): Promise<Installation | null> {
  try { return await parseState(root, relative, version); } catch (error) {
    throw new Error(`Cannot read installer state ${relative}: ${(error instanceof Error ? error.message : String(error)).split('\n')[0]}. Fix or remove that file`, { cause: error });
  }
}

async function parseState(root: string, relative: string, version: 3 | 4): Promise<Installation | null> {
  const bytes = await optionalFile(root, relative);
  if (!bytes) return null;
  const raw = yamlMap(bytes.bytes.toString('utf8'), relative);
  if (raw.schemaVersion !== version || !['artifact', 'connected', 'direct'].includes(String(raw.mode)) ||
      !Array.isArray(raw.roots) || !Array.isArray(raw.items) || !Array.isArray(raw.outputs) ||
      typeof raw.profileDigest !== 'string') throw new Error('Unsupported installer state; use a fresh artifact directory for the current definition contracts');
  if (raw.scope !== undefined && raw.scope !== 'project' && raw.scope !== 'global') throw new Error('Malformed installation scope');
  const harness = slug(raw.harness, 'state harness');
  if (version === 4 && relative !== statePath(harness)) throw new Error(`file name does not match its harness ${harness}; rename it to ${statePath(harness)}`);
  const items = new Map<EntityId, InstalledEntity>();
  for (const entry of raw.items) {
    if (!isRecord(entry) || !isRecord(entry.entity) || !isRecord(entry.source)) throw new Error('Malformed installed object');
    const object = entry.entity;
    const id = entityId(object.id);
    if (!isRecord(object.definition) || !KINDS.includes(object.definition.kind as Kind) || !Array.isArray(object.resources)) throw new Error('Malformed installed definition');
    const definition = await parseDefinition(object.definition, object.definition.kind as Kind);
    if (id !== `${definition.kind}:${definition.name}`) throw new Error('Malformed installed definition identity');
    const entryPath = relativePath(object.entryPath);
    const resourceBase = relativePath(object.resourceBase);
    const resources = object.resources.map(resource => {
      if (!isRecord(resource) || typeof resource.bytes !== 'string' || typeof resource.executable !== 'boolean' ||
          Buffer.from(resource.bytes, 'base64').toString('base64') !== resource.bytes) throw new Error('Malformed installed resource');
      return { path: relativePath(resource.path), bytes: Buffer.from(resource.bytes, 'base64'), executable: resource.executable };
    });
    if (typeof entry.source.location !== 'string' || (entry.source.root !== undefined && typeof entry.source.root !== 'string') ||
        (entry.source.ref !== undefined && typeof entry.source.ref !== 'string')) throw new Error('Malformed source provenance');
    const source = normalizeSource(entry.source as unknown as SourceSpec);
    if (entry.revision !== undefined && (typeof entry.revision !== 'string' || !/^[a-f0-9]{40,64}$/.test(entry.revision))) throw new Error('Malformed Git revision');
    if (items.has(id)) throw new Error('Duplicate installed object');
    if (object.directories !== undefined && (!Array.isArray(object.directories) || object.directories.some(directory => typeof directory !== 'string'))) throw new Error('Malformed installed directories');
    const directories = (object.directories as string[] | undefined ?? []).map(relativePath);
    if (new Set(directories).size !== directories.length) throw new Error('Duplicate installed directory');
    const entity = await packageDefinition(definition, resources, entryPath, resourceBase, directories);
    if (entity.digest !== object.digest || JSON.stringify(entity.dependencies) !== JSON.stringify(object.dependencies)) throw new Error('Installed definition snapshot was modified');
    items.set(id, { entity, source, ...(typeof entry.revision === 'string' ? { revision: entry.revision } : {}) });
  }
  const roots = raw.roots.map(entityId);
  const outputs: Ownership[] = [];
  const paths = new Set<string>();
  for (const output of raw.outputs) {
    if (!isRecord(output)) throw new Error('Malformed ownership');
    const target = relativePath(output.path);
    if (target.startsWith('.ai-dev-tooling/') || paths.has(target)) throw new Error('Unsafe ownership path');
    paths.add(target);
    if (output.kind === 'directory') {
      outputs.push({ kind: 'directory', path: target });
    } else if (output.kind === 'config') {
      if (!['json', 'toml'].includes(String(output.format)) || typeof output.section !== 'string' || !/^[a-zA-Z_][a-zA-Z0-9_]*(\.[a-zA-Z_][a-zA-Z0-9_]*)*$/.test(output.section) || output.section.split('.').some(key => ['__proto__', 'prototype', 'constructor'].includes(key))) throw new Error('Malformed config ownership');
      if (output.merge !== undefined && output.merge !== 'groups') throw new Error('Malformed config ownership');
      outputs.push({ kind: 'config', path: target, format: output.format as 'json' | 'toml', section: output.section, entries: dataMap(output.entries, 'owned entries'), ...(output.merge === 'groups' ? { merge: 'groups' as const } : {}) });
    } else if (output.kind === 'block') {
      if (version === 3) {
        if (typeof output.content !== 'string' || typeof output.digest !== 'string' || !/^[a-f0-9]{64}$/.test(output.digest)) throw new Error('Malformed file ownership');
        outputs.push({ kind: 'block', path: target, sections: [], content: output.content });
      } else {
        const names = new Set<string>();
        if (!Array.isArray(output.sections) || output.content !== undefined) throw new Error('Malformed block ownership');
        const sections = output.sections.map(section => {
          if (!isRecord(section) || !isSectionName(section.name) || names.has(section.name) || typeof section.digest !== 'string' || !/^[a-f0-9]{64}$/.test(section.digest)) throw new Error('Malformed block ownership');
          names.add(section.name);
          return { name: section.name, digest: section.digest };
        });
        outputs.push({ kind: 'block', path: target, sections });
      }
    } else {
      if (output.kind !== 'file' || typeof output.digest !== 'string' || !/^[a-f0-9]{64}$/.test(output.digest)) throw new Error('Malformed file ownership');
      outputs.push({ kind: 'file', path: target, digest: output.digest });
    }
  }
  const result: Installation = { ...(raw.scope ? { scope: raw.scope as InstallationScope } : {}), schemaVersion: 4, mode: raw.mode as Installation['mode'], harness, profileDigest: raw.profileDigest, roots, items, outputs };
  selectionFor(result);
  stateSnapshots.set(result, { bytes: bytes.bytes.toString('base64'), mode: bytes.mode, path: relative });
  return result;
}

/** The schema 3 state, or null when the root has none. */
const readLegacy = (root: string): Promise<Installation | null> => loadState(root, legacyStatePath, 3);

/** Every installation in the root, sorted by harness; a legacy state is listed until its harness is rewritten. */
export async function listInstallations(root: string): Promise<Installation[]> {
  const found: Installation[] = [];
  let names: string[] = [];
  try { names = await readdir(await safePath(root, stateDirectory)); } catch (error) { if (!isErrno(error, 'ENOENT')) throw error; }
  for (const name of names.sort()) {
    if (!name.endsWith('.yaml')) throw new Error(`Unexpected entry ${stateDirectory}/${name}; only <harness>.yaml state files belong there, so move or delete it`);
    const state = await loadState(root, `${stateDirectory}/${name}`, 4);
    if (state) found.push(state);
  }
  const legacy = await readLegacy(root);
  if (legacy) {
    if (found.some(state => state.harness === legacy.harness)) throw new Error(`Both the legacy state.yaml and state/${legacy.harness}.yaml exist; remove the legacy file after checking they agree`);
    found.push(legacy);
  }
  return found.sort((a, b) => a.harness.localeCompare(b.harness));
}

/** Ownership is validated before it can authorize replacement or deletion. Without a harness, the only installation is inferred. */
export async function readInstallation(root: string, harness?: string): Promise<Installation | null> {
  if (harness === undefined) {
    const all = await listInstallations(root);
    if (all.length > 1) throw new Error(`Several harnesses are installed in this root (${all.map(state => state.harness).join(', ')}); specify --harness`);
    return all[0] ?? null;
  }
  const direct = await loadState(root, statePath(harness), 4);
  const legacy = await readLegacy(root);
  if (direct && legacy?.harness === harness) throw new Error(`Both the legacy state.yaml and state/${harness}.yaml exist; remove the legacy file after checking they agree`);
  return direct ?? (legacy?.harness === harness ? legacy : null);
}

function selectionFor(state: Installation) {
  if (!state.roots.length) {
    if (state.items.size) throw new Error('Installer state has unreferenced objects');
    return { roots: [], items: [] };
  }
  const selected = select({ source: { location: 'snapshot' }, items: new Map([...state.items].map(([id, entry]) => [id, entry.entity])) }, state.roots);
  if (selected.items.length !== state.items.size) throw new Error('Installer state has unreferenced objects');
  return selected;
}

function parseConfig(bytes: Buffer | undefined, format: 'json' | 'toml'): DataMap {
  if (!bytes) return {};
  if (format === 'toml') return dataMap(parseToml(bytes.toString('utf8')), 'configuration');
  const errors: ParseError[] = [];
  const value: unknown = parseJsonc(bytes.toString('utf8'), errors, { allowTrailingComma: true });
  if (errors.length) throw new Error('Malformed JSON/JSONC configuration');
  return dataMap(value, 'configuration');
}
/** Resolve a declared section without flattening or replacing its siblings. */
function configSection(document: DataMap, section: string, create = false): DataMap {
  let current = document;
  for (const key of section.split('.')) {
    if (['__proto__', 'prototype', 'constructor'].includes(key)) throw new Error('Unsafe config section');
    if (!Object.hasOwn(current, key)) {
      if (!create) return {};
      current[key] = {};
    }
    current = dataMap(current[key], `configuration.${section}`);
  }
  return current;
}


/** The rule sections another state's profile renders for an aggregated file, used to refresh a section it alone still lists. */
async function renderSections(root: string, state: Installation, target: string, profiles: ProfileProvider): Promise<readonly { name: string; text: string }[]> {
  const profile = await profiles.load(state.harness);
  const projection = render(selectionFor(state), profile.forScope(state.scope ?? 'project'), root);
  return projection.files.find(file => file.path === target && file.managedBlock)?.sections ?? [];
}

type Claim = { kind: 'directory' | 'block' | 'file' } | { kind: 'config'; section: string; keys: string[] };

/** A conflict message when another harness state already owns the path or its configuration entries, else null. */
function foreignOwnership(owners: { harness: string; ownership: Ownership }[], target: string, claim: Claim): string | null {
  for (const { harness, ownership } of owners) {
    if (claim.kind === 'directory' && ownership.kind === 'directory') continue;
    if (claim.kind === 'config' && ownership.kind === 'config') {
      const shared = ownership.section === claim.section ? claim.keys.filter(key => Object.hasOwn(ownership.entries, key)) : [];
      if (shared.length) return `Configuration entries owned by harness ${harness}: ${target}:${shared.join(', ')}`;
      continue;
    }
    if (claim.kind === 'block' && ownership.kind === 'block') continue;
    return `Path owned by harness ${harness}: ${target}`;
  }
  return null;
}

export async function planSnapshot(root: string, next: Installation, previous: Installation | null, harness: Harness, profiles: ProfileProvider = packageProfiles): Promise<Plan> {
  root = path.resolve(root);
  const stateFile = statePath(next.harness);
  const legacy = await readLegacy(root);
  if (legacy && legacy.harness !== next.harness) {
    throw new Error(`This directory still holds a legacy installation for ${legacy.harness}; run a ${legacy.harness} install, update or remove first to migrate it before using ${next.harness}`);
  }
  const expectedState = previous ? stateSnapshots.get(previous) : undefined;
  const assertStateUnchanged = async (): Promise<void> => {
    const current = await optionalFile(root, expectedState?.path ?? stateFile);
    const stale = previous ? !expectedState || !current || current.bytes.toString('base64') !== expectedState.bytes || current.mode !== expectedState.mode : current !== null || legacy !== null;
    const migrated = expectedState !== undefined && expectedState.path !== stateFile && await optionalFile(root, stateFile) !== null;
    if (stale || migrated) throw new Error('Installation state changed during planning; generate a fresh plan');
  };
  await assertStateUnchanged();
  const foreign = new Map<string, { harness: string; ownership: Ownership }[]>();
  const others = new Map<string, Installation>();
  const rebased = new Map<string, Installation>();
  for (const other of await listInstallations(root)) if (other.harness !== next.harness) {
    others.set(other.harness, other);
    for (const ownership of other.outputs) foreign.set(ownership.path, [...(foreign.get(ownership.path) ?? []), { harness: other.harness, ownership }]);
  }
  if (previous && (previous.scope ?? 'project') !== (next.scope ?? 'project')) throw new Error('Installation scope changed; use a separate target');
  const projection = render(selectionFor(next), harness.forScope(next.scope ?? 'project'), root);
  const plan: Plan = { root, next: { ...next, outputs: [], profileDigest: harness.digest }, changes: [], conflicts: [], notes: projection.notes };
  const desired = new Map(projection.files.map(file => [file.path, file]));
  const directories = new Set(projection.directories);
  const creations: Change[] = [];
  const removals: Change[] = [];
  const configs = new Map<string, (typeof projection.configs)[number]>();
  for (const config of projection.configs) {
    const candidates = [config.path, ...(config.alternatePaths ?? [])];
    const ownedPath = previous?.outputs.find(output => output.kind === 'config' && candidates.includes(output.path))?.path;
    const present: string[] = [];
    for (const candidate of candidates) if (await optionalFile(root, candidate)) present.push(candidate);
    if (present.length > 1) throw new Error(`Ambiguous configuration files: ${present.join(', ')}; consolidate them before connecting`);
    const target = ownedPath ?? present[0] ?? config.path;
    if (desired.has(target) || directories.has(target)) throw new Error(`Harness config collision: ${target}`);
    configs.set(target, { ...config, path: target });
    for (const other of config.otherSources ?? []) {
      const file = await optionalFile(root, other.path);
      if (!file || other.path === target) continue;
      const section = configSection(parseConfig(file.bytes, other.format), other.section);
      const entries = Object.keys(section).filter(key => !(other.ignoreKeys ?? []).includes(key));
      if (entries.length) plan.notes.push(`${other.path} already holds entries in section ${other.section} (${entries.join(', ')}); the client loads both ${target} and ${other.path}, so hooks in either file take effect together`);
    }
  }
  const old = new Map(previous?.outputs.map(output => [output.path, output]) ?? []);
  const targets = [...new Set([...desired.keys(), ...directories, ...configs.keys(), ...old.keys()])].sort();
  for (const target of targets) {
    const owned = old.get(target);
    const file = desired.get(target);
    const config = configs.get(target);
    const foreignConflict = owned ? null : foreignOwnership(foreign.get(target) ?? [], target,
      directories.has(target) ? { kind: 'directory' } : config ? { kind: 'config', section: config.section, keys: Object.keys(config.entries) } : file?.managedBlock ? { kind: 'block' } : { kind: 'file' });
    if (foreignConflict) { plan.conflicts.push(foreignConflict); continue; }
    if (directories.has(target) || owned?.kind === 'directory') {
      if (file || config || (owned && owned.kind !== 'directory')) throw new Error(`Output ownership type changed: ${target}`);
      const existing = await optionalDirectory(root, target);
      if (owned && !existing) { plan.conflicts.push(`Missing managed directory: ${target}`); continue; }
      if (directories.has(target)) {
        if (owned || !existing) plan.next.outputs.push({ kind: 'directory', path: target });
        const operation = await directoryChange(root, target, true);
        if (operation) creations.push(operation);
      } else if (existing) {
        const children = await directoryTree(root, target);
        if (children.every(child => old.has(child) && !desired.has(child) && !directories.has(child) && !configs.has(child))) {
          const operation = await directoryChange(root, target, false);
          if (operation) removals.push(operation);
        }
      }
      continue;
    }
    const existing = await optionalFile(root, target);
    if (owned && ((owned.kind === 'config' && file) || (owned.kind !== 'config' && config))) throw new Error(`Output ownership type changed: ${target}`);
    if (config || owned?.kind === 'config') {
      const format = config?.format ?? (owned as ConfigOwnership).format;
      const section = config?.section ?? (owned as ConfigOwnership).section;
      const mergeName: MergeName = config?.merge ?? (owned as ConfigOwnership | undefined)?.merge ?? 'entries';
      if (owned?.kind === 'config' && config && (owned.merge ?? 'entries') !== (config.merge ?? 'entries')) throw new Error(`Config profile changed incompatibly: ${target}`);
      const strategy = mergeStrategies.forName(mergeName);
      const migration = owned?.kind === 'config' && owned.section !== section && (config?.previousSections ?? []).includes(owned.section);
      if (owned?.kind === 'config' && (owned.format !== format || (owned.section !== section && !migration))) throw new Error(`Config profile changed incompatibly: ${target}`);
      const document = parseConfig(existing?.bytes, format);
      const entries = configSection(document, section);
      if (migration && Object.values(entries).some(value => !isRecord(value))) throw new Error('Destination configuration section contains non-entry values; cannot migrate automatically');
      const previousEntries = owned?.kind === 'config' ? owned.entries : {};
      const previousSection = owned?.kind === 'config' ? owned.section : section;
      if (migration && section.startsWith(`${previousSection}.`) && Object.hasOwn(previousEntries, section.slice(previousSection.length + 1).split('.')[0])) throw new Error('Legacy configuration entry overlaps the new nested section; rename it before updating');
      const ownedEntries = configSection(document, previousSection);
      const mergeContext: MergeContext = { target, entries, ownedEntries, previousEntries, desired: config?.entries ?? {}, migration };
      const messages = strategy.conflicts(mergeContext);
      if (messages.length) { plan.conflicts.push(...messages); continue; }
      const updated = strategy.apply(mergeContext);
      const sectionParts = section.split('.');
      const leaf = sectionParts.pop()!;
      const parent = sectionParts.length ? configSection(document, sectionParts.join('.'), true) : document;
      if (Object.keys(updated).length) parent[leaf] = updated;
      else delete parent[leaf];
      // Prune only empty section ancestors, preserving unrelated MCP settings.
      for (let depth = sectionParts.length; depth > 0; depth--) {
        const ancestor = depth > 1 ? configSection(document, sectionParts.slice(0, depth - 1).join('.')) : document;
        const key = sectionParts[depth - 1];
        if (isRecord(ancestor[key]) && Object.keys(ancestor[key]).length === 0) delete ancestor[key];
      }
      if (config) plan.next.outputs.push({ kind: 'config', path: target, format, section, entries: config.entries, ...(mergeName === 'groups' ? { merge: 'groups' as const } : {}) });
      // Preserve exact existing bytes if the semantic configuration is unchanged.
      const original = parseConfig(existing?.bytes, format);
      let encoded = format === 'json' ? `${JSON.stringify(document, null, 2)}\n` : stringifyToml(document);
      if (format === 'json' && existing) {
        encoded = existing.bytes.toString('utf8');
        if (migration) for (const key of Object.keys(previousEntries)) encoded = applyEdits(encoded, modify(encoded, [...previousSection.split('.'), key], undefined, {}));
        for (const key of new Set([...(migration ? [] : Object.keys(previousEntries)), ...Object.keys(config?.entries ?? {})])) {
          encoded = strategy.editJson(encoded, section.split('.'), key, mergeContext, updated);
        }
        for (let depth = sectionParts.length; depth > 0; depth--) {
          const parentPath = sectionParts.slice(0, depth - 1);
          const parent = parentPath.length ? configSection(document, parentPath.join('.')) : document;
          const key = sectionParts[depth - 1];
          if (!Object.hasOwn(parent, key)) encoded = applyEdits(encoded, modify(encoded, [...parentPath, key], undefined, {}));
        }
      }
      const bytes = stable(original) === stable(document) ? existing?.bytes ?? null :
        Object.keys(document).length ? Buffer.from(encoded) : null;
      const operation = await change(root, target, bytes);
      if (operation) plan.changes.push(operation);
      continue;
    }
    if (file?.managedBlock || owned?.kind === 'block') {
      const text = existing?.bytes.toString('utf8') ?? '';
      const contributors: BlockContributor[] = (foreign.get(target) ?? []).flatMap(entry => entry.ownership.kind === 'block' ? [{
        harness: entry.harness, ownership: entry.ownership,
        sources: new Map([...others.get(entry.harness)!.items].filter(([id]) => id.startsWith('rule:')).map(([id, installed]) => [id.slice(5), installed.entity.digest])),
        rendered: () => renderSections(root, others.get(entry.harness)!, target, profiles),
      }] : []);
      const composed = await composeBlock({ harness: next.harness, text, ...(owned?.kind === 'block' ? { mine: owned } : {}), others: contributors, desired: file?.sections ?? [] });
      if ('conflict' in composed) { plan.conflicts.push(`${composed.conflict}: ${target} (${composed.detail})`); continue; }
      plan.notes.push(...composed.notes);
      for (const [harness, sections] of composed.rebased) {
        const state = rebased.get(harness) ?? others.get(harness)!;
        rebased.set(harness, { ...state, outputs: state.outputs.map(output => output.kind === 'block' && output.path === target ? { ...output, sections } : output) });
      }
      const current = locateBlock(text);
      const replacement = composed.content === null ? '' : `${BLOCK_BEGIN}${composed.content}${BLOCK_END}`;
      const updated = current ? text.slice(0, current.start) + replacement + text.slice(current.finish) :
        replacement ? `${text}${text && !text.endsWith('\n') ? '\n' : ''}${replacement}` : text;
      if (composed.sections.length) plan.next.outputs.push({ kind: 'block', path: target, sections: composed.sections });
      const operation = await change(root, target, updated ? Buffer.from(updated) : null);
      if (operation) plan.changes.push(operation);
      continue;
    }
    if (owned?.kind === 'file') {
      if (!existing || fileDigest(existing.bytes, (existing.mode & 0o111) !== 0) !== owned.digest) {
        plan.conflicts.push(`Modified managed file: ${target}`); continue;
      }
    } else if (existing) { plan.conflicts.push(`Unmanaged file: ${target}`); continue; }
    if (file) plan.next.outputs.push({ kind: 'file', path: target, digest: fileDigest(file.bytes, file.executable) });
    const operation = await change(root, target, file?.bytes ?? null, file?.executable ? 0o755 : 0o644, false);
    if (operation) {
      plan.changes.push(operation);
    }
  }
  const depth = (entry: Change): number => entry.path.split('/').length;
  plan.changes = [...creations.sort((a, b) => depth(a) - depth(b)), ...plan.changes, ...removals.sort((a, b) => depth(b) - depth(a))];
  const emptied = plan.next.roots.length === 0 && plan.next.items.size === 0 && plan.next.outputs.length === 0;
  const stateChange = await change(root, stateFile, emptied ? null : Buffer.from(serialize(plan.next)), 0o600);
  await assertStateUnchanged();
  for (const state of rebased.values()) {
    const operation = await change(root, statePath(state.harness), Buffer.from(serialize(state)), 0o600);
    const snapshot = stateSnapshots.get(others.get(state.harness)!);
    if (!snapshot || (operation?.before ?? (await optionalFile(root, snapshot.path))?.bytes.toString('base64') ?? null) !== snapshot.bytes) {
      throw new Error(`Installation state changed during planning: ${snapshot?.path ?? state.harness}; generate a fresh plan`);
    }
    if (operation) plan.changes.push(operation);
  }
  if (stateChange) plan.changes.push(stateChange);
  if (expectedState && expectedState.path !== stateFile) {
    const migration = await change(root, expectedState.path, null);
    if (migration) plan.changes.push(migration);
  }
  return plan;
}

export async function planInstall(collection: Collection, selectors: readonly string[], options: {
  root: string; harness: string; scope?: InstallationScope; mode?: 'artifact' | 'direct'; all?: boolean; update?: boolean; replace?: boolean;
}, profiles: ProfileProvider = packageProfiles): Promise<Plan> {
  const previous = await readInstallation(options.root, options.harness);
  if (previous?.mode === 'connected') throw new Error('install targets an artifact directory; use connect or update for a connected directory');
  const mode = options.mode ?? 'artifact';
  if (previous && previous.mode !== mode) throw new Error('Target belongs to a different installation mode');
  const scope = options.scope ?? previous?.scope ?? 'project';
  const harness = await profiles.load(options.harness);
  const selected = select(collection, selectors, options.all);
  const items = new Map(previous?.items ?? []);
  for (const entity of selected.items) {
    const installed = items.get(entity.id);
    if (installed) {
      if (!sameSource(installed.source, collection.source) && !options.replace) throw new Error(`${entity.id}: different source; use --replace`);
      if (installed.entity.digest !== entity.digest && !options.update && !options.replace) throw new Error(`${entity.id}: source changed; use update or --update`);
    }
    items.set(entity.id, { entity, source: collection.source, ...(collection.revision ? { revision: collection.revision } : {}) });
  }
  const roots = [...new Set([...(previous?.roots ?? []), ...selected.roots])].sort();
  const reachable = select({ ...collection, items: new Map([...items].map(([id, entry]) => [id, entry.entity])) }, roots);
  const kept = new Map(reachable.items.map(entity => [entity.id, items.get(entity.id)!]));
  const next: Installation = { schemaVersion: 4, mode, scope, harness: harness.name, profileDigest: harness.digest, roots, items: kept, outputs: [] };
  return planSnapshot(options.root, next, previous, harness, profiles);
}

export async function planRemove(root: string, selectors: readonly string[], all = false, harness?: string, profiles: ProfileProvider = packageProfiles): Promise<Plan> {
  const previous = await readInstallation(root, harness);
  if (!previous) throw new Error('No managed installation');
  const catalog: Collection = { source: { location: 'snapshot' }, items: new Map([...previous.items].map(([id, entry]) => [id, entry.entity])) };
  const removed = all && !selectors.length ? previous.roots : expandSelectors(selectors, previous.roots, all);
  for (const id of removed) if (!previous.roots.includes(id)) throw new Error(`${id}: dependency is not an explicit installed selection`);
  const roots = previous.roots.filter(id => !removed.includes(id));
  const reachable = roots.length ? select(catalog, roots).items : [];
  const items = new Map(reachable.map(entity => [entity.id, previous.items.get(entity.id)!]));
  return planSnapshot(root, { ...previous, roots, items }, previous, await profiles.load(previous.harness), profiles);
}

export async function planConnect(home: string, target: string, update = false, scope?: InstallationScope, harness?: string, profiles: ProfileProvider = packageProfiles): Promise<Plan> {
  if (path.resolve(home) === path.resolve(target)) throw new Error('Connection target must differ from artifact directory');
  const snapshot = await readInstallation(home, harness);
  if (!snapshot || snapshot.mode !== 'artifact') throw new Error('connect requires an installed artifact directory');
  const status = await installationStatus(home, snapshot.harness, profiles);
  if (status.drift.length) throw new Error('Artifact directory has local modifications; repair them before connecting');
  const previous = await readInstallation(target, snapshot.harness);
  if (previous && previous.mode !== 'connected') throw new Error('Target belongs to a different installation mode');
  const connection: Installation = { ...snapshot, mode: 'connected', scope: scope ?? snapshot.scope ?? 'project' };
  if (previous && !update && serialize({ ...previous, outputs: [] }) !== serialize({ ...connection, outputs: [] })) {
    throw new Error('Connection changed; use connect --update');
  }
  return planSnapshot(target, connection, previous, await profiles.load(snapshot.harness), profiles);
}

export async function planUpdate(root: string, harness?: string, profiles: ProfileProvider = packageProfiles): Promise<Plan> {
  const previous = await readInstallation(root, harness);
  if (!previous) throw new Error('No managed installation');
  const items = new Map(previous.items);
  const groups: { source: SourceSpec; roots: EntityId[] }[] = [];
  for (const id of previous.roots) {
    const source = previous.items.get(id)!.source;
    let group = groups.find(group => sameSource(group.source, source));
    if (!group) { group = { source, roots: [] }; groups.push(group); }
    group.roots.push(id);
  }
  const updated = new Map<EntityId, InstalledEntity>();
  for (const group of groups) await withSource(group.source, async collection => {
    for (const entity of select(collection, group.roots).items) {
      const existing = updated.get(entity.id) ?? items.get(entity.id);
      if (existing && !sameSource(existing.source, collection.source) && existing.entity.digest !== entity.digest) throw new Error(`Conflicting shared object across sources: ${entity.id}`);
      const entry: InstalledEntity = { entity, source: collection.source, ...(collection.revision ? { revision: collection.revision } : {}) };
      updated.set(entity.id, entry);
    }
  });
  return planSnapshot(root, { ...previous, items: updated }, previous, await profiles.load(previous.harness), profiles);
}

export async function installationStatus(root: string, harness?: string, profiles: ProfileProvider = packageProfiles) {
  return describeInstallation(root, await readInstallation(root, harness), profiles);
}

/** One status per installed harness in the root; empty when nothing is installed. */
export async function installationStatuses(root: string, profiles: ProfileProvider = packageProfiles) {
  return Promise.all((await listInstallations(root)).map(installation => describeInstallation(root, installation, profiles)));
}

async function describeInstallation(root: string, installation: Installation | null, profiles: ProfileProvider) {
  if (!installation) return { root: path.resolve(root), installed: false, items: [], drift: [] as string[] };
  const drift: string[] = [];
  for (const owned of installation.outputs) {
    if (owned.kind === 'directory') {
      if (!await optionalDirectory(root, owned.path)) drift.push(owned.path);
      continue;
    }
    const current = await optionalFile(root, owned.path);
    if (owned.kind === 'file') {
      if (!current || fileDigest(current.bytes, (current.mode & 0o111) !== 0) !== owned.digest) drift.push(owned.path);
    } else if (owned.kind === 'block') {
      if (!blockIntact(owned, current?.bytes.toString('utf8') ?? '')) drift.push(owned.path);
    } else if (owned.kind === 'config') {
      const document = parseConfig(current?.bytes, owned.format);
      const entries = configSection(document, owned.section);
      for (const name of mergeStrategies.forName(owned.merge).drift(entries, owned.entries)) drift.push(`${owned.path}:${name}`);
    }
  }
  const profile = await profiles.load(installation.harness);
  return { root: path.resolve(root), installed: true, mode: installation.mode, scope: installation.scope ?? 'project', harness: installation.harness,
    profileChanged: profile.digest !== installation.profileDigest, selections: installation.roots,
    items: [...installation.items.values()].map(({ entity, source, revision }) => ({ id: entity.id, version: entity.definition.version, digest: entity.digest, source, revision })), drift };
}

export async function checkUpdates(root: string, harness?: string, profiles: ProfileProvider = packageProfiles) {
  const installation = await readInstallation(root, harness);
  if (!installation) throw new Error('No managed installation');
  const updates: { id: EntityId; installed: string; available?: string; removed?: boolean }[] = [];
  const groups: SourceSpec[] = [];
  for (const entry of installation.items.values()) if (!groups.some(source => sameSource(source, entry.source))) groups.push(entry.source);
  for (const source of groups) await withSource(source, async collection => {
    for (const [id, installed] of installation.items) if (sameSource(installed.source, source)) {
      const available = collection.items.get(id);
      if (!available) updates.push({ id, installed: installed.entity.definition.version, removed: true });
      else if (available.digest !== installed.entity.digest) updates.push({ id, installed: installed.entity.definition.version, available: available.definition.version });
    }
  });
  return { ...await installationStatus(root, installation.harness, profiles), updates };
}

export async function applyPlan(plan: Plan, options?: Parameters<typeof commit>[2]): Promise<void> {
  if (plan.conflicts.length) throw new Error(`Conflicts:\n${plan.conflicts.join('\n')}`);
  await commit(plan.root, plan.changes, options);
}

export function summarizePlan(plan: Plan) {
  return { root: plan.root, harness: plan.next.harness, mode: plan.next.mode, scope: plan.next.scope ?? 'project', selections: plan.next.roots,
    items: [...plan.next.items.keys()].sort(), conflicts: plan.conflicts, notes: plan.notes,
    changes: plan.changes.map(entry => ({ path: entry.path, action: entry.after === null ? 'remove' : entry.before === null ? 'create' : 'update' })) };
}
