/** Plain JSON values; the runtime defines its own so it imports nothing outside `src/runtime` and `node:`. */
export type JsonValue = null | boolean | number | string | JsonValue[] | JsonObject;
export interface JsonObject { [key: string]: JsonValue }

export const isObject = (value: unknown): value is JsonObject => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Reads a dotted path (`a.b.c`); undefined when any segment is absent. */
export function readPath(root: JsonValue, dotted: string): JsonValue | undefined {
  let current: JsonValue | undefined = root;
  for (const key of dotted.split('.')) {
    if (!isObject(current) || !Object.hasOwn(current, key)) return undefined;
    current = current[key];
  }
  return current;
}

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/** Writes a dotted path, creating objects on the way; refuses prototype-polluting keys. */
export function writePath(root: JsonObject, dotted: string, value: JsonValue): void {
  const keys = dotted.split('.');
  if (keys.some(key => UNSAFE_KEYS.has(key))) throw new Error(`unsafe path: ${dotted}`);
  let current = root;
  for (const key of keys.slice(0, -1)) {
    const next = current[key];
    if (isObject(next)) current = next;
    else { const created: JsonObject = {}; current[key] = created; current = created; }
  }
  current[keys[keys.length - 1]] = value;
}
