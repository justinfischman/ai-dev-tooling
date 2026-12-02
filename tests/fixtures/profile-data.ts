import { readFile } from 'node:fs/promises';
import type { ItemView, OutputSpec, ProfileModel, ResolvedEntry } from '../../src/models/transform-model.js';
import { parseProfileModel } from '../../src/lib/profile-loader.js';
import { yamlMap } from '../../src/lib/validation.js';
import type { DataMap } from '../../src/types.js';

/** The raw data of the old-layout synthetic profile; each call returns a fresh copy to mutate. */
export async function oldProfileData(): Promise<DataMap> {
  return yamlMap(await readFile(new URL('../../../tests/fixtures/profiles/synthetic.yaml', import.meta.url), 'utf8'), 'synthetic');
}

/** The raw data of the schemaVersion 2 synthetic profile; each call returns a fresh copy to mutate. */
export async function newProfileData(): Promise<DataMap> {
  return yamlMap(await readFile(new URL('../../../tests/fixtures/profiles/synthetic-v2.yaml', import.meta.url), 'utf8'), 'synthetic-v2');
}

export function transformsOf(data: DataMap): DataMap { return data.transforms as DataMap; }

export function load(data: DataMap): Promise<ProfileModel> { return parseProfileModel(data); }

/** An item that matches exactly the listed boolean expressions and resolves references from `values`. */
export function viewOf(matching: string[], values: Record<string, string> = {}): ItemView {
  return { matches: expression => matching.includes(expression), value: reference => values[reference] };
}

/** Drops what the two layouts legitimately spell differently (sink instance name, contract embedding, defaults, bindings, the unsupported variants only the old layout's adapter generates). */
export function comparable(entry: ResolvedEntry, ignore: ReadonlyArray<keyof OutputSpec> = []): unknown {
  const output = (spec: OutputSpec): unknown => {
    const { sinkName: _name, contract: _contract, defaults: _defaults, ...rest } = spec;
    return Object.fromEntries(Object.entries(rest).filter(([key]) => !ignore.includes(key as keyof OutputSpec)));
  };
  const body = (source: ResolvedEntry['base']): unknown => { const { bindings: _bindings, outputs, ...rest } = source; return { ...rest, outputs: (outputs ?? []).map(output) }; };
  return { base: body(entry.base), variants: [...entry.variants].filter(([, variant]) => variant.unsupported === undefined).map(([name, variant]) => [name, { ...(body(variant) as object), when: variant.when }]), abstract: entry.abstract };
}
