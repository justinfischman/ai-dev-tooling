import path from 'node:path';
import { Harness } from '../models/harness.js';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { digest, slug, yamlMap } from './validation.js';
import { harnessNames, profileDirectory } from './harness-names.js';
import { canonicalTools, parseToolsProfile } from './tool-catalog.js';
import { ToolRegistry } from './tool-registry.js';
import { grantTargetKind } from './contracts.js';
import { parseProfile, type LoadedProfile } from './profile-loader.js';

/**
 * The tool registry for one profile: the catalog plus what this and every package-owned profile defines. Payload schemas belong to providers; shared identity ids can have different native names in different profiles.
 */
async function toolRegistryFor(profile: LoadedProfile): Promise<ToolRegistry> {
  const { name, tools } = profile.sections;
  const others = await Promise.all((await harnessNames()).filter(other => other !== name).map(async other => {
    const raw = yamlMap(await readFile(new URL(`${other}.yaml`, profileDirectory), 'utf8'), `harness:${other}`);
    return { name: other, tools: parseToolsProfile(raw.tools, canonicalTools()) };
  }));
  return ToolRegistry.of([...others, { name, tools }]);
}

/** Profiles are loaded exclusively from package-owned assets, never from collections. Either layout loads. */
export async function loadHarness(name: string): Promise<Harness> {
  slug(name, 'harness');
  if (!(await harnessNames()).includes(name)) throw new Error(`Unknown harness: ${name}`);
  const text = await readFile(new URL(`${name}.yaml`, profileDirectory), 'utf8');
  const profile = await parseProfile(yamlMap(text, `harness:${name}`), name);
  return new Harness(profile, digest(text), fileURLToPath(new URL(`${name}.yaml`, profileDirectory)), await toolRegistryFor(profile), await grantTargetKind());
}

/**
 * Loads one profile from an explicit file path, for validating a profile written outside the package (`tools --profile <file>`).
 * Installation never reads profiles this way; only the package-owned ones.
 */
export async function loadHarnessFile(file: string): Promise<Harness> {
  const text = await readFile(file, 'utf8');
  const raw = yamlMap(text, file);
  const name = typeof raw.name === 'string' ? raw.name : '';
  slug(name, 'harness');
  const profile = await parseProfile(raw, name);
  return new Harness(profile, digest(text), path.resolve(file), await toolRegistryFor(profile), await grantTargetKind());
}

export { harnessNames };

/** Profile discovery/loading supplied to CLI and installation operations; the package implementation remains the default. */
export interface ProfileProvider {
  list(): Promise<string[]>;
  load(name: string): Promise<Harness>;
}
export const packageProfiles: ProfileProvider = { list: harnessNames, load: loadHarness };
