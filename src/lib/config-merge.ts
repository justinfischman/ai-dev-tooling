import { parse as parseJsonc, parseTree, findNodeAtLocation, modify, applyEdits } from 'jsonc-parser';
import { isRecord, type Data, type DataMap } from '../types.js';

/** Canonical text of a value; object key order does not matter. Identity of owned entries and groups. */
export const stable = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (isRecord(value)) return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`;
  return JSON.stringify(value) ?? 'undefined';
};

export type MergeName = 'entries' | 'groups';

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
  /** Messages for owned data that was modified and desired data that collides with unmanaged data; empty means mergeable. */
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
      if (Object.hasOwn(context.entries, key) && (context.migration || !Object.hasOwn(context.previousEntries, key))) messages.push(`Unmanaged configuration: ${context.target}:${key}`);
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

/** Appends one element after the last one in place, matching its layout, so the bytes of the other elements never change. */
function appendElement(text: string, path: readonly string[], value: Data): string {
  const array = findNodeAtLocation(parseTree(text, [], { allowTrailingComma: true }) ?? { type: 'null', offset: 0, length: 0 }, [...path]);
  const last = array?.type === 'array' ? array.children?.at(-1) : undefined;
  if (!array || !last) {
    const insertion = array?.type === 'array' ? modify(text, [...path, 0], value, { formattingOptions: FORMAT, isArrayInsertion: true }) : modify(text, [...path], [value], { formattingOptions: FORMAT });
    return applyEdits(text, insertion);
  }
  const end = last.offset + last.length;
  const lineStart = text.lastIndexOf('\n', last.offset) + 1;
  const before = text.slice(lineStart, last.offset);
  const insertion = before.trim() === '' ? `,\n${before}${JSON.stringify(value, null, 2).replaceAll('\n', `\n${before}`)}` : `, ${JSON.stringify(value)}`;
  return text.slice(0, end) + insertion + text.slice(end);
}

const groupsOf = (value: Data | undefined): Data[] => Array.isArray(value) ? value : [];
const keysOf = (context: MergeContext): string[] => [...new Set([...Object.keys(context.previousEntries), ...Object.keys(context.desired)])];

/** Removes the first occurrence of each owned group (identity by `stable`); returns the rest and the owned groups not found. */
function removeOwned(current: readonly Data[], owned: readonly Data[]): { rest: Data[]; missing: Data[] } {
  const rest = [...current];
  const missing: Data[] = [];
  for (const group of owned) {
    const index = rest.findIndex(candidate => stable(candidate) === stable(group));
    if (index === -1) missing.push(group); else rest.splice(index, 1);
  }
  return { rest, missing };
}

/**
 * Ownership of individual groups inside arrays shared with other owners (`Record<key, Group[]>`). A group is owned when
 * an identical group (`stable`) was recorded at install time; no marker is added to the native file. Update removes the
 * previously owned groups and appends the current ones; uninstall removes only owned groups and drops empty keys.
 */
export class GroupMerge implements ConfigMergeStrategy {
  conflicts(context: MergeContext): string[] {
    if (context.migration) return [`Group configuration cannot migrate sections automatically: ${context.target}`];
    const messages: string[] = [];
    for (const key of keysOf(context)) {
      const live = context.entries[key];
      if (live !== undefined && !Array.isArray(live)) { messages.push(`Unmanaged configuration: ${context.target}:${key}`); continue; }
      const { rest, missing } = removeOwned(groupsOf(live), groupsOf(context.previousEntries[key]));
      if (missing.length) { messages.push(`Modified managed configuration: ${context.target}:${key}`); continue; }
      if (groupsOf(context.desired[key]).some(group => rest.some(candidate => stable(candidate) === stable(group)))) messages.push(`Unmanaged configuration: ${context.target}:${key}`);
    }
    return messages;
  }

  apply(context: MergeContext): DataMap {
    const updated = { ...context.entries };
    for (const key of keysOf(context)) {
      const next = [...removeOwned(groupsOf(updated[key]), groupsOf(context.previousEntries[key])).rest, ...groupsOf(context.desired[key])];
      if (next.length) updated[key] = next; else delete updated[key];
    }
    return updated;
  }

  drift(live: DataMap, owned: DataMap): string[] {
    return Object.entries(owned).filter(([key, groups]) => removeOwned(groupsOf(live[key]), groupsOf(groups)).missing.length > 0).map(([key]) => key);
  }

  /** Element-level edits: owned groups are deleted by index and new ones inserted, so other groups keep their bytes. */
  editJson(text: string, sectionPath: readonly string[], key: string, context: MergeContext, updated: DataMap): string {
    const path = [...sectionPath, key];
    const node = (): unknown => {
      let current: unknown = parseJsonc(text, [], { allowTrailingComma: true });
      for (const part of path) current = isRecord(current) ? current[part] : undefined;
      return current;
    };
    for (const group of groupsOf(context.previousEntries[key])) {
      const index = groupsOf(node() as Data | undefined).findIndex(candidate => stable(candidate) === stable(group));
      if (index !== -1) text = applyEdits(text, modify(text, [...path, index], undefined, {}));
    }
    if (!Array.isArray(updated[key])) return applyEdits(text, modify(text, path, undefined, {}));
    for (const group of groupsOf(context.desired[key])) text = appendElement(text, path, group);
    return text;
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

export const defaultMergeStrategies = (): MergeStrategyRegistry => new MergeStrategyRegistry(new Map<MergeName, ConfigMergeStrategy>([['entries', new EntryMerge()], ['groups', new GroupMerge()]]));
