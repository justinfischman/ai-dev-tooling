import { isRecord } from '../types.js';

/** Read a dotted path (`a.b.c`) from a parsed JSON record; `undefined` when any step is missing. */
export function valueAt(record: unknown, dotted: string): unknown {
  let current: unknown = record;
  for (const key of dotted.split('.')) {
    if (!isRecord(current) || !Object.hasOwn(current, key)) return undefined;
    current = current[key];
  }
  return current;
}

/** True when every `path: expected` pair equals the value at that path. */
export function matchesAll(record: unknown, match: Readonly<Record<string, string>>): boolean {
  return Object.entries(match).every(([dotted, expected]) => valueAt(record, dotted) === expected);
}

/** Sum the finite numbers found at each path; anything else counts as zero. */
export function sumAt(record: unknown, paths: readonly string[] = []): number {
  return paths.reduce((total, dotted) => {
    const value = valueAt(record, dotted);
    return total + (typeof value === 'number' && Number.isFinite(value) ? value : 0);
  }, 0);
}
