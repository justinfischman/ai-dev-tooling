import { readFile } from 'node:fs/promises';
import { KINDS, type DataMap, type Kind, type ProfileSections, type ToolsProfile } from '../types.js';
import { ProfileModel, type ResolvedEntry, type SinkSpec } from '../models/transform-model.js';
import { PathTemplate } from '../models/path-template.js';
import { parseSections, rejectRemovedFields } from './profile-sections.js';
import { LegacyProfileAdapter } from './legacy-profile-adapter.js';
import { resolveExtensions } from './extensions.js';
import { CoverageDerivation } from './coverage-derivation.js';
import { EntryParser } from './transform-parser.js';
import { harnessKeys, loadContract, loadHarnessSchema, validateContractData } from './contracts.js';
import { dataMap, relativePath, slug, yamlMap } from './validation.js';

/** A parsed profile: the renderer's model plus the kind-independent sections. */
export interface LoadedProfile { model: ProfileModel; sections: ProfileSections }

/**
 * Loads a profile of either layout into the internal model and its kind-independent sections. `schemaVersion: 1` files use the old layout unless an entry is written
 * in the new one (decided per entry); the adapter lowers old entries. `schemaVersion: 2` files use the new layout only.
 * `{dir}` is substituted while loading, so the model holds concrete templates (`{name}` stays open).
 */
export async function parseProfile(value: unknown, expectedName?: string): Promise<LoadedProfile> {
  const { advisoryFields: _derived, ...definition } = await resolveExtensions(dataMap(value, 'harness'));
  rejectRemovedFields(definition);
  const version = definition.schemaVersion;
  if (version !== 1 && version !== 2) throw new Error('harness.schemaVersion: expected 1 or 2');
  LegacyProfileAdapter.checkVersion(definition, version);
  await validateContractData(definition, await loadHarnessSchema(), 'harness');
  const name = slug(definition.name);
  if (expectedName !== undefined && name !== expectedName) throw new Error('Harness name must match profile filename');
  const dir = definition.dir === undefined ? undefined : relativePath(definition.dir);
  const canonicalPath = canonical(definition.canonicalPath, dir);
  const keys = await harnessKeys();
  const sinks = EntryParser.sinks(definition.sinks, name, keys, dir);
  const parser = new EntryParser({ profile: name, dir, keys, sinks });
  const sections = await parseSections(definition, name, version);
  const adapter = new LegacyProfileAdapter(name, sections.advisoryFields);
  const written = dataMap(definition.transforms, 'transforms');
  const entries = new Map<string, ResolvedEntry>();
  const modelSinks = new Map<string, SinkSpec>(sinks);
  for (const kind of KINDS) {
    const own = written[kind] === undefined ? undefined : dataMap(written[kind], `${name}.${kind}`);
    const lowered = adapter.lowerEntry(kind, definition, own, version);
    entries.set(kind, lowered ? lowered.entry : parser.entry(kind, own!));
    if (lowered?.sink) modelSinks.set(lowered.sink.name, lowered.sink.spec);
  }
  // The coverage set comes from each kind's contract, so every entry (either layout) is checked against the same values.
  for (const [kind, entry] of entries) entries.set(kind, entry.withCoverage(CoverageDerivation.derive(kind, (await loadContract(kind as Kind)).definition)));
  return { model: new ProfileModel(name, canonicalPath, sections.scopes, modelSinks, entries, dir), sections };
}

/** The model alone, for callers that need no other section. */
export async function parseProfileModel(value: unknown, expectedName?: string): Promise<ProfileModel> {
  return (await parseProfile(value, expectedName)).model;
}

/** Loads a profile file of either layout; for validating a profile written outside the package. */
export async function loadProfileModelFile(file: string): Promise<ProfileModel> {
  const raw: DataMap = yamlMap(await readFile(file, 'utf8'), file);
  return parseProfileModel(raw, typeof raw.name === 'string' ? raw.name : undefined);
}

/**
 * Loads a profile file of either layout for `tools --profile <file> --check`: the file is validated as a whole (extends/import resolved,
 * schemaVersion 2 included) and its merged tool mappings are returned.
 */
export async function loadProfileFileTools(file: string): Promise<{ name: string; tools: ToolsProfile; version: 1 | 2; model: ProfileModel }> {
  const { sections, model } = await parseProfile(yamlMap(await readFile(file, 'utf8'), file), undefined);
  return { name: sections.name, tools: sections.tools, version: sections.schemaVersion, model };
}

function canonical(value: unknown, dir?: string): string {
  if (typeof value !== 'string') throw new Error('canonicalPath: expected a path');
  const template = PathTemplate.of(value, ['kind', 'name', 'dir'], 'canonicalPath');
  if (!template.variables.includes('kind') || !template.variables.includes('name')) throw new Error('Canonical path requires {kind} and {name}');
  if (template.variables.includes('dir')) {
    if (dir === undefined) throw new Error('canonicalPath: {dir} is used but the profile declares no dir');
    return template.with({ dir }).text;
  }
  return template.text;
}
