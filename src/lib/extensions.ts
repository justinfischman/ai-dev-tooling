import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readdir, readFile } from 'node:fs/promises';
import { KINDS, isRecord, type Data, type DataMap } from '../types.js';
import { slug, yamlMap } from './validation.js';
import { profileDirectory } from './harness-names.js';
import { LayerMerge } from './profile-merge.js';

export type ExtensionType = 'profile' | 'preset' | 'kind';

/** One registered file: what it is, the id others refer to it by, and the parsed document. */
export interface RegisteredExtension {
  readonly type: ExtensionType;
  readonly id: string;
  readonly file: string;
  readonly data: DataMap;
}

/** Keys a preset may carry. Presets are entry libraries: they never extend and carry no profile metadata beyond a name. */
const PRESET_KEYS = ['schemaVersion', 'name', 'import', 'sinks', 'transforms'];
const PRESET_FOLDER = 'presets';

const REGISTER_FLAG: Record<ExtensionType, string> = { profile: '--register-profile', preset: '--register-preset', kind: '--register-kind' };

/**
 * The extensions that `extends:` and `import:` may name (decision 30). Profiles and presets shipped in the package register on first use;
 * a profile also registers the presets in the `presets/` folder next to it; anything else registers by path (`--register-*`).
 */
export class ExtensionRegistry {
  private readonly extensions: Record<ExtensionType, Map<string, RegisteredExtension>> = { profile: new Map(), preset: new Map(), kind: new Map() };
  private packaged: Promise<void> | undefined;

  /** `packageDirectory` is the folder of package-owned profiles (presets sit in its `presets/` folder); omit it for an empty registry. */
  public constructor(private readonly packageDirectory?: URL) {}

  public async registerProfile(file: string): Promise<RegisteredExtension> {
    const found = await this.add('profile', file, ExtensionRegistry.profileId);
    await this.registerPresetFolder(path.join(path.dirname(found.file), PRESET_FOLDER), true);
    return found;
  }

  public async registerPreset(file: string): Promise<RegisteredExtension> {
    return this.add('preset', file, ExtensionRegistry.presetId);
  }

  private static profileId(data: DataMap, location: string): string {
    return slug(data.name, `${location}: name`);
  }

  private static presetId(data: DataMap, location: string): string {
    for (const key of Object.keys(data)) {
      if (key === 'extends') throw new Error(`${location}: a preset cannot use extends:; only whole profiles extend. Import other presets with import: instead`);
      if (!PRESET_KEYS.includes(key)) throw new Error(`${location}: presets carry only ${PRESET_KEYS.join(', ')}; remove "${key}"`);
    }
    if (data.schemaVersion !== 2) throw new Error(`${location}: presets need schemaVersion: 2`);
    return slug(data.name, `${location}: name`);
  }

  /** A kind contract: its `kind` names the kind. Built-in kinds are fixed and cannot be replaced. */
  public async registerKind(file: string): Promise<RegisteredExtension> {
    return this.add('kind', file, (data, location) => {
      const id = slug(data.kind, `${location}: kind`);
      if ((KINDS as readonly string[]).includes(id)) throw new Error(`${location}: "${id}" is a built-in kind and cannot be registered again`);
      if (!isRecord(data.definition)) throw new Error(`${location}: a kind contract needs a definition: block`);
      return id;
    });
  }

  /** Registers every file named by the three registration flags. */
  public async registerAll(request: { profiles?: readonly string[]; presets?: readonly string[]; kinds?: readonly string[] }): Promise<void> {
    for (const file of request.kinds ?? []) await this.registerKind(file);
    for (const file of request.presets ?? []) await this.registerPreset(file);
    for (const file of request.profiles ?? []) await this.registerProfile(file);
  }

  /** Ids of the kinds registered beyond the six built-in ones. */
  public async registeredKinds(): Promise<string[]> {
    await this.registerPackaged();
    return [...this.extensions.kind.keys()].sort();
  }

  public async lookup(type: 'profile' | 'preset', id: string, requestedBy: string): Promise<RegisteredExtension> {
    await this.registerPackaged();
    const found = this.extensions[type].get(id);
    if (found !== undefined) return found;
    const known = [...this.extensions[type].keys()].sort();
    const how = `Register a file with ${REGISTER_FLAG[type]} <path>${type === 'preset' ? ' or put it in a presets/ folder next to a registered profile' : ''}`;
    throw new Error(`${requestedBy}: ${type === 'profile' ? 'extends' : 'import'}: unknown ${type} "${id}"; registered: ${known.length ? known.join(', ') : 'none'}. ${how}`);
  }

  private async add(type: ExtensionType, file: string, identify: (data: DataMap, location: string) => string): Promise<RegisteredExtension> {
    await this.registerPackaged();
    return this.put(type, file, identify);
  }

  private async put(type: ExtensionType, file: string, identify: (data: DataMap, location: string) => string): Promise<RegisteredExtension> {
    const resolved = path.resolve(file);
    const data = yamlMap(await readFile(resolved, 'utf8'), resolved);
    const id = identify(data, resolved);
    const existing = this.extensions[type].get(id);
    if (existing !== undefined) {
      if (existing.file === resolved) return existing;
      throw new Error(`${resolved}: ${type} "${id}" is already registered from ${existing.file}; ids are unique`);
    }
    const registered: RegisteredExtension = { type, id, file: resolved, data };
    this.extensions[type].set(id, registered);
    return registered;
  }

  /** Registers the `*.yaml` presets in a folder; a missing folder is fine. `packagedFirst` is false while the package itself is loading. */
  private async registerPresetFolder(folder: string, packagedFirst: boolean): Promise<void> {
    let names: string[];
    try { names = await readdir(folder); } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return; throw error; }
    for (const name of names.filter(entry => entry.endsWith('.yaml')).sort()) {
      const file = path.join(folder, name);
      if (packagedFirst) await this.registerPreset(file); else await this.put('preset', file, ExtensionRegistry.presetId);
    }
  }

  private registerPackaged(): Promise<void> {
    this.packaged ??= this.loadPackaged();
    return this.packaged;
  }

  private async loadPackaged(): Promise<void> {
    if (this.packageDirectory === undefined) return;
    const folder = fileURLToPath(this.packageDirectory);
    for (const name of (await readdir(folder)).filter(entry => entry.endsWith('.yaml')).sort()) await this.put('profile', path.join(folder, name), ExtensionRegistry.profileId);
    await this.registerPresetFolder(path.join(folder, PRESET_FOLDER), false);
  }
}

/** The registry the command line fills and the loader reads; it holds the package-owned profiles and presets by default. */
export const extensionRegistry = new ExtensionRegistry(profileDirectory);

/** Resolves `extends:` and `import:` into one definition. Each layer is merged over the one below: parent profile, imported presets in order, then the profile itself. */
class ExtensionResolver {
  private readonly merge: LayerMerge;

  public constructor(private readonly registry: ExtensionRegistry, private readonly profile: string) {
    this.merge = new LayerMerge(profile);
  }

  public async resolve(definition: DataMap): Promise<DataMap> {
    const layered = await this.layers(definition, [`profile ${this.profile}`]);
    this.merge.assertConsumed(layered, this.profile);
    await this.assertKindsRegistered(layered.transforms);
    return layered;
  }

  /** `transforms` accepts only registered kinds: the built-in ones plus kind contracts registered by path. */
  private async assertKindsRegistered(transforms: Data | undefined): Promise<void> {
    if (!isRecord(transforms)) return;
    const unknown = Object.keys(transforms).filter(kind => !(KINDS as readonly string[]).includes(kind));
    if (unknown.length === 0) return;
    const registered = await this.registry.registeredKinds();
    for (const kind of unknown) {
      if (registered.includes(kind)) continue;
      throw new Error(`${this.profile}: transforms.${kind}: unknown kind; registered: ${[...KINDS, ...registered].join(', ')}. Register a kind contract with --register-kind <path>`);
    }
  }

  private async layers(content: DataMap, chain: string[]): Promise<DataMap> {
    const { extends: parentId, import: imports, ...own } = content;
    let base: DataMap = {};
    if (parentId !== undefined) base = await this.parent(slug(parentId, `${chain[chain.length - 1]}: extends`), chain);
    for (const id of this.presetIds(imports, chain)) base = this.merge.merge(base, await this.preset(id, chain), '');
    return this.merge.merge(base, own);
  }

  private presetIds(imports: Data | undefined, chain: string[]): string[] {
    if (imports === undefined) return [];
    if (!Array.isArray(imports) || imports.some(id => typeof id !== 'string')) throw new Error(`${chain[chain.length - 1]}: import: expected a list of preset ids`);
    return imports.map(id => slug(id, `${chain[chain.length - 1]}: import`));
  }

  private async parent(id: string, chain: string[]): Promise<DataMap> {
    const label = `profile ${id}`;
    if (chain.includes(label)) throw new Error(`${this.profile}: extends cycle: ${[...chain, label].join(' -> ')}`);
    const found = await this.registry.lookup('profile', id, chain[chain.length - 1]);
    if (found.data.schemaVersion !== 2) throw new Error(`${this.profile}: extends: profile "${id}" uses schemaVersion ${String(found.data.schemaVersion)}; only schemaVersion: 2 profiles can be extended`);
    const { name: _parentName, ...rest } = await this.layers(found.data, [...chain, label]);
    return rest;
  }

  private async preset(id: string, chain: string[]): Promise<DataMap> {
    const label = `preset ${id}`;
    if (chain.includes(label)) throw new Error(`${this.profile}: import cycle: ${[...chain, label].join(' -> ')}`);
    const found = await this.registry.lookup('preset', id, chain[chain.length - 1]);
    const { name: _presetName, schemaVersion: _version, ...rest } = await this.layers(found.data, [...chain, label]);
    return rest;
  }
}

/**
 * Applies `extends:` and `import:` to a raw profile definition and returns the merged definition (both keys removed, every `$remove` consumed),
 * ready for contract validation, `deriveFields` and coverage checks, which therefore see the merged result. A definition that uses neither key is returned
 * unchanged apart from the check that no `$remove` is present.
 */
export async function resolveExtensions(definition: DataMap, registry: ExtensionRegistry = extensionRegistry): Promise<DataMap> {
  const name = typeof definition.name === 'string' ? definition.name : 'profile';
  const used = definition.extends !== undefined || definition.import !== undefined;
  if (used && definition.schemaVersion !== 2) {
    const key = definition.extends !== undefined ? 'extends' : 'import';
    throw new Error(`harness.${key}: valid only with schemaVersion: 2`);
  }
  return new ExtensionResolver(registry, name).resolve(definition);
}
