import { isRecord, type Data, type DataMap } from '../types.js';

/** The removal marker of decision 18: `key: { $remove: true }` inside a child layer deletes that key from the layer below. */
export const REMOVE_KEY = '$remove';

/** True for a map that is exactly the removal marker `{ $remove: true }`. */
function isRemoval(value: Data | undefined): boolean {
  return isRecord(value) && REMOVE_KEY in value;
}

/**
 * Merges one profile layer over another: maps merge by key (the base's key order is kept, new keys append), lists and scalars replace,
 * `null` is an ordinary literal. `{ $remove: true }` on a map key deletes the base key and is consumed here, so the later stages never see it.
 */
export class LayerMerge {
  public constructor(private readonly profile: string) {}

  public merge(base: DataMap, over: DataMap, location = ''): DataMap {
    const merged: DataMap = { ...base };
    for (const [key, value] of Object.entries(over)) {
      const here = location === '' ? key : `${location}.${key}`;
      if (isRemoval(value)) {
        this.checkRemoval(value, here);
        if (!(key in merged)) throw new Error(`${this.profile}: ${here}: $remove has nothing to remove; the layer below has no "${key}". Delete the $remove entry`);
        delete merged[key];
      } else if (isRecord(value) && isRecord(merged[key])) merged[key] = this.merge(merged[key] as DataMap, value as DataMap, here);
      else merged[key] = value;
    }
    return merged;
  }

  private checkRemoval(value: Data | undefined, location: string): void {
    const marker = value as DataMap;
    if (marker[REMOVE_KEY] !== true || Object.keys(marker).length !== 1) {
      throw new Error(`${this.profile}: ${location}: write a removal as exactly { $remove: true }, with no other keys and no other value`);
    }
  }

  /** Fails when a removal marker survived the merge (it sits in a list, or in a profile with nothing below it), so it can never reach field derivation. */
  public assertConsumed(value: Data | undefined, location: string): void {
    if (Array.isArray(value)) value.forEach((entry, index) => this.assertConsumed(entry, `${location}[${index}]`));
    else if (isRecord(value)) {
      for (const [key, entry] of Object.entries(value)) {
        if (key === REMOVE_KEY) throw new Error(`${this.profile}: ${location}: $remove has nothing to remove; it works only on a map key that the layer below defines (via extends: or import:)`);
        this.assertConsumed(entry, `${location}.${key}`);
      }
    }
  }
}
