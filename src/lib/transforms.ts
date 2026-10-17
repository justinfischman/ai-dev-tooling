import { isRecord, type Data, type DataMap, type FieldBinding } from '../types.js';
import type { TransformExpression } from '../transform-types.js';

export interface TransformContext {
  roots: Record<string, Data | undefined>;
  resolve: (value: string) => string;
  notes: string[];
}
const unsafe = new Set(['__proto__', 'prototype', 'constructor']);

function read(context: TransformContext, reference: string): Data | undefined {
  const [root, ...parts] = reference.replace(/^\$/, '').split('.');
  if (unsafe.has(root) || parts.some(part => unsafe.has(part))) throw new Error(`Unsafe transform reference: ${reference}`);
  let value = Object.hasOwn(context.roots, root) ? context.roots[root] : undefined;
  for (const part of parts) value = isRecord(value) && Object.hasOwn(value, part) ? value[part] as Data : undefined;
  return value;
}
function truth(value: Data | undefined): boolean {
  if (typeof value !== 'boolean') throw new Error('Transform condition must be boolean');
  return value;
}
function string(value: Data | undefined): string {
  if (typeof value !== 'string') throw new Error('Transform expects a string');
  return value;
}

/** Evaluate only the declared primitives; missing optional values propagate as undefined. */
export function evaluate(expression: TransformExpression, context: TransformContext, depth = 0): Data | undefined {
  if (depth > 64) throw new Error('Transform expression exceeds nesting limit');
  const run = (value: TransformExpression): Data | undefined => evaluate(value, context, depth + 1);
  switch (expression.op) {
    case 'get': {
      const value = read(context, expression.path);
      if (value === undefined && expression.required) throw new Error(`Missing transform source: ${expression.path}`);
      return value;
    }
    case 'literal': return structuredClone(expression.value);
    case 'object': return fields(expression.fields, context, {}, depth + 1);
    case 'array': return expression.items.map(run).filter((value): value is Data => value !== undefined);
    case 'concat': return expression.items.flatMap(item => {
      const value = run(item);
      if (value === undefined) return [];
      if (!Array.isArray(value)) throw new Error('Transform concat expects lists');
      return value;
    });
    case 'default': return run(expression.value) ?? run(expression.fallback);
    case 'if': return truth(run(expression.test)) ? run(expression.then) : expression.else ? run(expression.else) : undefined;
    case 'eq': return JSON.stringify(run(expression.left)) === JSON.stringify(run(expression.right));
    case 'not': {
      const value = run(expression.value);
      return value === undefined ? undefined : !truth(value);
    }
    case 'string': {
      const value = run(expression.value);
      if (value === undefined) return undefined;
      if (value !== null && typeof value === 'object') throw new Error('Cannot stringify structured transform value');
      return String(value);
    }
    case 'lookup': {
      const value = run(expression.value);
      if (value === undefined) return undefined;
      const key = string(value);
      if (Object.hasOwn(expression.cases, key)) return structuredClone(expression.cases[key]);
      if (expression.fallback) return run(expression.fallback);
      throw new Error(`Unmapped transform value: ${key}`);
    }
    case 'replace': case 'matches': {
      const value = run(expression.value);
      if (value === undefined) return expression.op === 'matches' ? false : undefined;
      const pattern = new RegExp(expression.pattern, expression.op === 'replace' ? expression.flags : undefined);
      return expression.op === 'matches' ? pattern.test(string(value)) : string(value).replace(pattern, expression.replacement);
    }
    case 'resolve': {
      const value = run(expression.value);
      return value === undefined ? undefined : context.resolve(string(value));
    }
    case 'omitEmpty': {
      const value = run(expression.value);
      return value !== null && typeof value === 'object' && Object.keys(value).length === 0 ? undefined : value;
    }
    case 'keys': case 'values': {
      const value = run(expression.value);
      if (value === undefined) return undefined;
      if (!isRecord(value)) throw new Error('Transform keys/values expects a map');
      return expression.op === 'keys' ? Object.keys(value) : Object.values(value) as Data[];
    }
    case 'map': case 'filter': {
      const source = run(expression.from);
      if (source === undefined) return undefined;
      if (!Array.isArray(source) && !isRecord(source)) throw new Error('Transform iteration expects a list or map');
      const result: DataMap = {};
      const list: Data[] = [];
      for (const [key, item] of Object.entries(source)) {
        if (unsafe.has(key)) throw new Error(`Unsafe transform key: ${key}`);
        const nested = { ...context, roots: { ...context.roots, item: item as Data, key } };
        const value = expression.op === 'map' ? evaluate(expression.value, nested, depth + 1) :
          truth(evaluate(expression.where, nested, depth + 1)) ? item as Data : undefined;
        if (value !== undefined) {
          if (Array.isArray(source)) list.push(value);
          else result[key] = value;
        }
      }
      return Array.isArray(source) ? list : result;
    }
    case 'fail': throw new Error(expression.message);
    case 'note': context.notes.push(expression.message); return run(expression.value);
  }
}

export function bindingValue(binding: FieldBinding, context: TransformContext): Data | undefined {
  if (typeof binding !== 'string' && 'op' in binding) return evaluate(binding, context);
  const source = typeof binding === 'string' ? binding : binding.source;
  const path = source.startsWith('$') ? source : ['body', 'skills', 'paths'].includes(source) ? `$${source}` : `$definition.${source}`;
  const value: TransformExpression = { op: 'get', path };
  return evaluate(typeof binding !== 'string' && binding.transform ? { op: binding.transform, value } : value, context);
}

/** Nested target names are data paths, never executable assignments. */
export function fields(mappings: Record<string, FieldBinding>, context: TransformContext, defaults: DataMap = {}, depth = 0): DataMap {
  const result = structuredClone(defaults);
  for (const [target, binding] of Object.entries(mappings)) {
    const value = typeof binding !== 'string' && 'op' in binding ? evaluate(binding, context, depth + 1) : bindingValue(binding, context);
    if (value === undefined) continue;
    const keys = target.split('.');
    if (keys.some(key => !key || unsafe.has(key))) throw new Error(`Unsafe transform target: ${target}`);
    let current = result;
    for (const key of keys.slice(0, -1)) {
      if (!Object.hasOwn(current, key)) current[key] = {};
      const child = current[key];
      if (!isRecord(child)) throw new Error(`Conflicting transform target: ${target}`);
      current = child as DataMap;
    }
    current[keys.at(-1)!] = value;
  }
  return result;
}
