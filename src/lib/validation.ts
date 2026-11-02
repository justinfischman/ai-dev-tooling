import { createHash } from 'node:crypto';
import path from 'node:path';
import { parseDocument } from 'yaml';
import { KINDS, isRecord, type Data, type DataMap, type EntityId, type Kind } from '../types.js';

export const digest = (bytes: string | Uint8Array): string => createHash('sha256').update(bytes).digest('hex');

export function slug(value: unknown, context = 'name'): string {
  if (typeof value !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) {
    throw new Error(`${context}: expected lowercase slug`);
  }
  return value;
}

const migrationGuide = 'docs/migration-hooks-removal.md';

/** Throws actionable text for a removed kind (`hook`, `plugin`); returns normally for any other kind name. */
export function rejectLegacyKind(kind: unknown, context: string): void {
  if (kind === 'hook') throw new Error(`${context}: hooks are no longer an installer kind. Remove the reference or reconfigure the root with the previous installer build; see ${migrationGuide}`);
  if (kind === 'plugin') throw new Error(`${context}: the plugin kind was renamed to bundle. Clean up with the previous installer build, then migrate plugins/<name>/PLUGIN.yaml to bundles/<name>/BUNDLE.yaml (kind: bundle) and plugin:<name> to bundle:<name>; see ${migrationGuide}`);
}

export function entityId(value: unknown): EntityId {
  if (typeof value !== 'string') throw new Error('Expected kind:name');
  const parts = value.split(':');
  rejectLegacyKind(parts[0], `Invalid item ID ${value}`);
  if (parts.length !== 2 || !KINDS.includes(parts[0] as Kind)) throw new Error(`Invalid item ID: ${value}`);
  slug(parts[1], 'item name');
  return value as EntityId;
}

/** All persisted paths use POSIX separators and remain strictly below their root. */
export function relativePath(value: unknown): string {
  if (typeof value !== 'string' || !value || value.includes('\\') || value.includes('\0') ||
      path.posix.isAbsolute(value) || /^[A-Za-z]:/.test(value) ||
      value.split('/').some(part => !part || part === '.' || part === '..')) {
    throw new Error(`Unsafe relative path: ${String(value)}`);
  }
  return value;
}

function jsonData(value: unknown, seen = new Set<object>()): asserts value is Data {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return;
  if (typeof value === 'number' && Number.isFinite(value)) return;
  if (typeof value !== 'object' || seen.has(value) ||
      (!Array.isArray(value) && ![Object.prototype, null].includes(Object.getPrototypeOf(value)))) {
    throw new Error('Expected finite JSON-compatible data');
  }
  seen.add(value);
  for (const [key, child] of Object.entries(value)) {
    if (['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error(`Reserved key: ${key}`);
    jsonData(child, seen);
  }
  seen.delete(value);
}

export function dataMap(value: unknown, context: string): DataMap {
  jsonData(value);
  if (!isRecord(value)) throw new Error(`${context}: expected object`);
  return value as DataMap;
}

export function yamlMap(text: string, context: string): DataMap {
  const document = parseDocument(text, { uniqueKeys: true });
  if (document.errors.length) throw new Error(`${context}: ${document.errors[0].message}`);
  try { return dataMap(document.toJS({ maxAliasCount: 50 }), context); }
  catch (error) { throw new Error(`${context}: ${error instanceof Error ? error.message : String(error)}`); }
}

export function nonempty(value: unknown, context: string): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${context}: expected nonempty string`);
  return value;
}
