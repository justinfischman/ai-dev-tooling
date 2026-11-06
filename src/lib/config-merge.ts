import { modify, applyEdits } from 'jsonc-parser';
import { isRecord, type DataMap } from '../types.js';

/** Canonical text of a value; object key order does not matter. Identity of owned entries and groups. */
export const stable = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (isRecord(value)) return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`;
  return JSON.stringify(value) ?? 'undefined';
};

export type MergeName = 'entries';

/** What a strategy sees for one native config file: the live section, what this installer owns, and what it wants. */
export interface MergeContext {
  target: string;
  /** The live content of the (new) section. */
  entries: DataMap;
  /** The live content of the previously owned section (the same object as `entries` unless a section migration is in progress). */
  ownedEntries: DataMap;
  previousEntries: DataMap;
  desired: DataMap;
  migration: boolean;
}

/** How one kind of config entry is owned inside a shared native file. */
export interface ConfigMergeStrategy {
  /** Messages for owned data that was modified and desired data that collides with different unmanaged data; unmanaged data identical to the desired data is adopted, so empty means mergeable. */
  conflicts(context: MergeContext): string[];
  /** The new section content: unrelated entries untouched, previously owned data replaced by the desired data. */
  apply(context: MergeContext): DataMap;
  /** Names (keys) whose owned data is missing or changed in the live section. */
  drift(live: DataMap, owned: DataMap): string[];
  /** The JSON text after changing one key of the section, touching as few bytes as possible. */
  editJson(text: string, sectionPath: readonly string[], key: string, context: MergeContext, updated: DataMap): string;
}

const FORMAT = { insertSpaces: true, tabSize: 2 };

/** Ownership of whole top-level entries (a map such as MCP servers). Extracted verbatim from the installer. */
export class EntryMerge implements ConfigMergeStrategy {
  conflicts(context: MergeContext): string[] {
    const messages: string[] = [];
    for (const [key, value] of Object.entries(context.previousEntries)) {
      if (stable(context.ownedEntries[key]) !== stable(value)) messages.push(`Modified managed configuration: ${context.target}:${key}`);
    }
    for (const key of Object.keys(context.desired)) {
      if (Object.hasOwn(context.entries, key) && stable(context.entries[key]) !== stable(context.desired[key]) && (context.migration || !Object.hasOwn(context.previousEntries, key))) messages.push(`Unmanaged configuration: ${context.target}:${key}`);
    }
    return messages;
  }

  apply(context: MergeContext): DataMap {
    const updated = { ...context.entries };
    for (const key of Object.keys(context.previousEntries)) {
      if (context.migration) delete context.ownedEntries[key];
      else delete updated[key];
    }
    return Object.assign(updated, context.desired);
  }

  drift(live: DataMap, owned: DataMap): string[] {
    return Object.entries(owned).filter(([name, value]) => stable(live[name]) !== stable(value)).map(([name]) => name);
  }

  editJson(text: string, sectionPath: readonly string[], key: string, _context: MergeContext, updated: DataMap): string {
    return applyEdits(text, modify(text, [...sectionPath, key], updated[key], { formattingOptions: FORMAT }));
  }
}

/** The only place a merge name is resolved to behaviour; absent means `entries`. */
export class MergeStrategyRegistry {
  constructor(private readonly strategies: ReadonlyMap<MergeName, ConfigMergeStrategy>) {}

  forName(name: MergeName = 'entries'): ConfigMergeStrategy {
    const strategy = this.strategies.get(name);
    if (!strategy) throw new Error(`No config merge strategy: ${name}`);
    return strategy;
  }
}

export const defaultMergeStrategies = (): MergeStrategyRegistry => new MergeStrategyRegistry(new Map<MergeName, ConfigMergeStrategy>([['entries', new EntryMerge()]]));
