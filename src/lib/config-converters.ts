import { isRecord, type Data, type DataMap } from '../types.js';
import { CONVERTERS } from '../config-types.js';
import type { ConfigConverter, ConfigConversionContext, ConfigFileValue, ConverterOptions } from '../config-types.js';

function text(value: Data): string {
  if (typeof value !== 'string') throw new Error('Conversion expects a string');
  return value;
}
function strings(value: Data): Record<string, string> {
  if (!isRecord(value)) throw new Error('Conversion expects a string dictionary');
  return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, text(entry as Data)]));
}
function environment(value: Data, options: ConverterOptions, context: ConfigConversionContext): Data {
  if (Array.isArray(value)) return value.map(entry => environment(entry, options, context));
  if (isRecord(value)) return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, environment(entry as Data, options, context)]));
  const resolved = context.resolve(text(value));
  if (!options.placeholder) return resolved;
  if (!options.placeholder.includes('{name}')) throw new Error('Environment placeholder must contain {name}');
  if (/\$\{[^}]*[:-]/.test(resolved)) throw new Error('Cannot represent environment placeholder defaults');
  return resolved.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (_match, name: string) => options.placeholder!.replaceAll('{name}', name));
}

/** Repeated conversions live in code; profiles choose them with a short `use` name. */
export function convertValue(name: ConfigConverter, value: Data, options: ConverterOptions, context: ConfigConversionContext): ConfigFileValue {
  if (!CONVERTERS.includes(name)) throw new Error(`Unknown conversion: ${name}`);
  switch (name) {
    case 'not': if (typeof value !== 'boolean') throw new Error('Conversion expects a boolean'); return !value;
    case 'string': if (value !== null && typeof value === 'object') throw new Error('Cannot stringify structured value'); return String(value);
    case 'environment-values': return environment(value, options, context);
    case 'command-array': {
      if (!isRecord(value) || typeof value.command !== 'string' || value.args !== undefined && !Array.isArray(value.args)) throw new Error('Expected a command and optional argument list');
      const args = (value.args ?? []) as Data[];
      return environment([value.command, ...args], options, context);
    }
    case 'literal-string': {
      const resolved = context.resolve(text(value));
      if (/\$\{/.test(resolved)) throw new Error('Cannot interpolate executable or URL; supply a literal');
      return resolved;
    }
    case 'literal-arguments': {
      if (!Array.isArray(value)) throw new Error('Conversion expects arguments');
      const result = value.map(entry => {
        const resolved = context.resolve(text(entry));
        if (/\$\{/.test(resolved)) context.notes.push('Placeholders in arguments are passed literally; supply literal arguments or a server that reads its environment.');
        return resolved;
      });
      return result.length ? result : undefined;
    }
    case 'literal-environment': case 'forwarded-environment': {
      const literals: DataMap = {};
      const forwarded: string[] = [];
      for (const [key, entry] of Object.entries(strings(value))) {
        const resolved = context.resolve(entry);
        if (resolved === `\${${key}}`) forwarded.push(key);
        else if (/\$\{/.test(resolved)) throw new Error('Cannot alias/interpolate env; use a same-name variable or literal');
        else literals[key] = resolved;
      }
      return name === 'literal-environment' ? Object.keys(literals).length ? literals : undefined : forwarded.length ? forwarded : undefined;
    }
    case 'literal-headers': case 'forwarded-headers': {
      const literals: DataMap = {};
      const forwarded: DataMap = {};
      for (const [key, entry] of Object.entries(strings(value))) {
        const resolved = context.resolve(entry);
        const match = /^\$\{([A-Za-z_][A-Za-z0-9_]*)\}$/.exec(resolved);
        if (match) forwarded[key] = match[1];
        else if (/\$\{/.test(resolved)) throw new Error('Cannot interpolate header; use a literal or exact variable');
        else literals[key] = resolved;
      }
      const result = name === 'literal-headers' ? literals : forwarded;
      return Object.keys(result).length ? result : undefined;
    }
    case 'permission-actions': {
      if (!Array.isArray(value)) throw new Error('Conversion expects permission entries');
      const result: Data[] = [];
      for (const entry of value) {
        if (!isRecord(entry) || typeof entry.action !== 'string') throw new Error('Expected a permission action');
        const action = entry.action;
        if (options.unsupported?.includes(action)) { context.notes.push(`${action}: no verified native permission binding; remains an operation requirement.`); continue; }
        const native = action.includes('.') ? action.replace(/[^a-zA-Z0-9_*?-]/g, options.separator ?? '_') :
          options.aliases && Object.hasOwn(options.aliases, action) ? options.aliases[action] : undefined;
        if (!native) throw new Error(`Unmapped client capability: ${action}`);
        result.push({ ...entry as DataMap, action: native });
      }
      return result;
    }
  }
}
