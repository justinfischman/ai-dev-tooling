import { readFile } from 'node:fs/promises';
import { KINDS, type ContentKind, type DataMap, type Kind, type ProfileSections, type ToolsProfile } from '../types.js';
import { ProfileModel, type ResolvedEntry, type SinkSpec } from '../models/transform-model.js';
import { PathTemplate } from '../models/path-template.js';
import { parseSections, rejectRemovedFields } from './profile-sections.js';
import { entryShape, LegacyProfileAdapter, legacyBundle, legacyMcp, legacyTransform } from './legacy-profile-adapter.js';
import { resolveExtensions } from './extensions.js';
import { EntryParser } from './transform-parser.js';
import { loadHarnessSchema, validateContractData } from './contracts.js';
import { dataMap, relativePath, slug, yamlMap } from './validation.js';

const V2_ONLY_KEYS = ['dir', 'sinks'] as const;
const CONTENT_KINDS: readonly Kind[] = ['agent', 'skill', 'rule', 'command'];

/** Suggested entry text for a kind the profile forgot, so the error says what to write. */
function suggestion(kind: string): string {
  return kind === 'bundle' ? `${kind}: { path: "{dir}/bundles/{name}/BUNDLE.yaml", encoding: yaml, content: definition }`
    : kind === 'mcp' ? `${kind}: { sink: <name from sinks:>, content: none, variants: { stdio: { when: "$mcp.transport.type == 'stdio'", fields: { command: $mcp.transport.command } } } }`
    : `${kind}: { path: "{dir}/${kind}s/{name}.md", fields: {} }`;
}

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
  for (const key of V2_ONLY_KEYS) if (version === 1 && definition[key] !== undefined) throw new Error(`harness.${key}: valid only with schemaVersion: 2`);
  if (version === 2) {
    if (definition.mcp !== undefined) throw new Error('harness.mcp is not valid in schemaVersion 2; declare it as transforms.mcp with a sink');
    if (definition.bundle !== undefined) throw new Error('harness.bundle is not valid in schemaVersion 2; declare it as transforms.bundle');
  }
  await validateContractData(definition, await loadHarnessSchema(), 'harness');
  const name = slug(definition.name);
  if (expectedName !== undefined && name !== expectedName) throw new Error('Harness name must match profile filename');
  const dir = definition.dir === undefined ? undefined : relativePath(definition.dir);
  const canonicalPath = canonical(definition.canonicalPath, dir);
  const sinks = EntryParser.sinks(definition.sinks, name, dir);
  const parser = new EntryParser({ profile: name, dir, sinks });
  const sections = await parseSections(definition, name, version);
  const adapter = new LegacyProfileAdapter(name, sections.advisoryFields);
  const written = dataMap(definition.transforms, 'transforms');
  const entries = new Map<string, ResolvedEntry>();
  const modelSinks = new Map<string, SinkSpec>(sinks);
  for (const kind of KINDS) {
    const context = `${name}.${kind}`;
    const own = written[kind] === undefined ? undefined : dataMap(written[kind], context);
    const top = kind === 'mcp' || kind === 'bundle' ? definition[kind] : undefined;
    if (own !== undefined && top !== undefined) throw new Error(`${context}: declared both under transforms and as a top-level ${kind}: block; keep one`);
    if (own === undefined && top === undefined) throw new Error(`${context}: profile has no transform entry for ${kind}; add one, for example ${suggestion(kind)}`);
    if (own === undefined) {
      if (kind === 'mcp') { const lowered = adapter.lowerMcp(legacyMcp(top)); entries.set(kind, lowered.entry); modelSinks.set(lowered.sink.name, lowered.sink.spec); }
      else entries.set(kind, adapter.lowerBundle(legacyBundle(top)));
    } else if (entryShape(own, version, context) === 'new') entries.set(kind, parser.entry(kind, own));
    else if (CONTENT_KINDS.includes(kind)) entries.set(kind, adapter.lowerContent(kind as ContentKind, legacyTransform(own, context)));
    else throw new Error(`${context}: ${kind} entries under transforms use the new layout; the old layout declares ${kind} as a top-level block`);
  }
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
export async function loadProfileFileTools(file: string): Promise<{ name: string; tools: ToolsProfile; version: 1 | 2 }> {
  const { sections } = await parseProfile(yamlMap(await readFile(file, 'utf8'), file), undefined);
  return { name: sections.name, tools: sections.tools, version: sections.schemaVersion };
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
