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

export function entityId(value: unknown): EntityId {
  if (typeof value !== 'string') throw new Error('Expected kind:name');
  const parts = value.split(':');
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

export function stringList(value: unknown, context: string): string[] {
  if (!Array.isArray(value) || value.some(entry => typeof entry !== 'string' || !entry.trim())) {
    throw new Error(`${context}: expected string array`);
  }
  return value as string[];
}

export function mcpConfig(value: unknown, context: string): DataMap {
  const config = dataMap(value, context);
  const local = config.command !== undefined;
  if (local === (config.url !== undefined)) throw new Error(`${context}: specify exactly one command or url`);
  const allowed = local ? ['command', 'args', 'env', 'type'] : ['url', 'headers', 'type'];
  for (const key of Object.keys(config)) if (!allowed.includes(key)) throw new Error(`${context}: unsupported field ${key}`);
  if (local) {
    nonempty(config.command, `${context}.command`);
    if (config.args !== undefined && (!Array.isArray(config.args) || config.args.some(arg => typeof arg !== 'string'))) {
      throw new Error(`${context}.args: expected string array`);
    }
  } else {
    const url = new URL(nonempty(config.url, `${context}.url`));
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error(`${context}: expected HTTP(S) URL`);
  }
  for (const key of ['env', 'headers']) if (config[key] !== undefined) {
    if (!isRecord(config[key]) || Object.values(config[key]).some(entry => typeof entry !== 'string')) {
      throw new Error(`${context}.${key}: expected string map`);
    }
  }
  if (config.type !== undefined && !((local ? ['stdio'] : ['http', 'sse', 'streamable-http']).includes(String(config.type)))) {
    throw new Error(`${context}: transport conflicts with command/url`);
  }
  return config;
}
