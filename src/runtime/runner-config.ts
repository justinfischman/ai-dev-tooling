import { resultOmitPaths } from './json.js';
import { isObject, type JsonValue } from './json.js';
import { MAPPABLE_ENVELOPE_FIELDS, type OutputAction, type OutputRule, type RunnerConfig, type ToolIo, type ToolIoField, type ToolNames } from './types.js';

const ACTIONS: readonly OutputAction[] = ['deny', 'rewrite-input', 'rewrite-output', 'add-context', 'continue-turn', 'allow'];
const DEFAULT_MAX_INPUT_BYTES = 1024 * 1024;

function text(value: unknown, label: string): string {
  if (typeof value !== 'string' || !value) throw new Error(`hook.json: ${label} must be a non-empty string`);
  return value;
}

function outputRule(value: JsonValue | undefined, action: string): OutputRule {
  if (!isObject(value)) throw new Error(`hook.json: output.${action} must be an object`);
  const rule: OutputRule = {};
  for (const [key, entry] of Object.entries(value)) {
    if (key === 'exitCode') {
      if (typeof entry !== 'number' || !Number.isInteger(entry) || entry < 0 || entry > 255) throw new Error(`hook.json: output.${action}.exitCode must be an integer 0-255`);
      rule.exitCode = entry;
    } else if (key === 'stdout') rule.stdout = entry;
    else if (key === 'stderr') {
      if (typeof entry !== 'string') throw new Error(`hook.json: output.${action}.stderr must be a string`);
      rule.stderr = entry;
    } else throw new Error(`hook.json: output.${action}.${key}: unknown field`);
  }
  return rule;
}

function ioSide(value: JsonValue | undefined, label: string): Record<string, ToolIoField> | undefined {
  if (value === undefined) return undefined;
  if (!isObject(value)) throw new Error(`hook.json: ${label} must be an object`);
  const side: Record<string, ToolIoField> = {};
  for (const [name, field] of Object.entries(value)) {
    if (!isObject(field) || typeof field.required !== 'boolean' || !Array.isArray(field.paths) || !field.paths.length || !field.paths.every((path): path is string => typeof path === 'string' && path.length > 0)) throw new Error(`hook.json: ${label}.${name} must be {paths, required}`);
    side[name] = { paths: field.paths, required: field.required };
  }
  return side;
}

function toolIo(value: JsonValue | undefined): ToolIo {
  if (value === undefined) return {};
  if (!isObject(value)) throw new Error('hook.json: tools.io must be an object');
  const io: ToolIo = {};
  for (const [id, entry] of Object.entries(value)) {
    if (!isObject(entry)) throw new Error(`hook.json: tools.io.${id} must be an object`);
    const input = ioSide(entry.input, `tools.io.${id}.input`);
    const result = ioSide(entry.result, `tools.io.${id}.result`);
    const resultOmit = resultOmitPaths(entry.resultOmit, Object.values(result ?? {}).flatMap(field => field.paths), `tools.io.${id}.resultOmit`);
    io[id] = { ...input ? { input } : {}, ...result ? { result } : {}, ...resultOmit ? { resultOmit } : {} };
  }
  return io;
}

function pathList(value: JsonValue | undefined, label: string): Record<string, string[]> | undefined {
  if (value === undefined) return undefined;
  if (!isObject(value)) throw new Error(`hook.json: ${label} must be an object`);
  const side: Record<string, string[]> = {};
  for (const [name, paths] of Object.entries(value)) {
    if (!Array.isArray(paths) || !paths.length || !paths.every((path): path is string => typeof path === 'string' && path.length > 0)) throw new Error(`hook.json: ${label}.${name} must be a non-empty list of paths`);
    side[name] = paths;
  }
  return side;
}

function mcpIo(value: JsonValue | undefined): NonNullable<ToolNames['mcpIo']> {
  if (value === undefined || !isObject(value)) throw new Error('hook.json: tools.mcpIo must be an object');
  const inputRoot = value.inputRoot;
  if (inputRoot !== undefined && (!Array.isArray(inputRoot) || !inputRoot.length || !inputRoot.every((entry): entry is string => typeof entry === 'string' && entry.length > 0))) throw new Error('hook.json: tools.mcpIo.inputRoot must be a non-empty list of paths');
  const input = pathList(value.input, 'tools.mcpIo.input');
  const result = pathList(value.result, 'tools.mcpIo.result');
  const resultOmit = resultOmitPaths(value.resultOmit, Object.values(result ?? {}).flat(), "tools.mcpIo.resultOmit");
  return { ...inputRoot ? { inputRoot } : {}, ...input ? { input } : {}, ...result ? { result } : {}, ...resultOmit ? { resultOmit } : {} };
}

function declaredFields(value: JsonValue | undefined, label: string): Record<string, { optional?: boolean }> | undefined {
  if (value === undefined) return undefined;
  if (!isObject(value)) throw new Error(`hook.json: ${label} must be an object`);
  return Object.fromEntries(Object.entries(value).map(([name, field]) => {
    if (!isObject(field)) throw new Error(`hook.json: ${label}.${name} must be an object`);
    return [name, field.optional === true ? { optional: true } : {}];
  }));
}

function mcpTools(value: JsonValue | undefined): NonNullable<ToolNames['mcpTools']> {
  if (value === undefined || !isObject(value)) throw new Error('hook.json: tools.mcpTools must be an object');
  const tools: NonNullable<ToolNames['mcpTools']> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (!isObject(entry)) throw new Error(`hook.json: tools.mcpTools.${key} must be an object`);
    const input = declaredFields(entry.input, `tools.mcpTools.${key}.input`);
    const result = declaredFields(entry.result, `tools.mcpTools.${key}.result`);
    tools[key] = { ...input ? { input } : {}, ...result ? { result } : {} };
  }
  return tools;
}

/** Validates the mapping file; the runner never trusts its shape. */
export function parseRunnerConfig(source: string): RunnerConfig {
  let raw: JsonValue;
  try { raw = JSON.parse(source) as JsonValue; } catch { throw new Error('hook.json: not valid JSON'); }
  if (!isObject(raw)) throw new Error('hook.json: expected an object');
  if (raw.schemaVersion !== 1) throw new Error('hook.json: unsupported schemaVersion');
  const handler = raw.handler;
  if (!isObject(handler)) throw new Error('hook.json: handler must be an object');
  if (handler.cwd !== 'project' && handler.cwd !== 'package') throw new Error('hook.json: handler.cwd must be project or package');
  if (handler.onError !== 'allow' && handler.onError !== 'deny') throw new Error('hook.json: handler.onError must be allow or deny');
  if (typeof handler.timeoutSeconds !== 'number' || !(handler.timeoutSeconds > 0)) throw new Error('hook.json: handler.timeoutSeconds must be a positive number');
  if (!Array.isArray(handler.args) || !handler.args.every((arg): arg is string => typeof arg === 'string')) throw new Error('hook.json: handler.args must be strings');
  const input: RunnerConfig['input'] = {};
  for (const [field, path] of Object.entries(raw.input ?? {})) {
    if (!(MAPPABLE_ENVELOPE_FIELDS as readonly string[]).includes(field)) throw new Error(`hook.json: input.${field}: not a mappable envelope field`);
    input[field as keyof RunnerConfig['input']] = text(path, `input.${field}`);
  }
  const output: RunnerConfig['output'] = {};
  const rawOutput = raw.output ?? {};
  if (!isObject(rawOutput)) throw new Error('hook.json: output must be an object');
  for (const [action, rule] of Object.entries(rawOutput)) {
    if (!(ACTIONS as readonly string[]).includes(action)) throw new Error(`hook.json: output.${action}: unknown action`);
    output[action as OutputAction] = outputRule(rule, action);
  }
  const rawEffects = raw.effects ?? [];
  if (!Array.isArray(rawEffects) || !rawEffects.every((effect): effect is string => typeof effect === 'string')) throw new Error('hook.json: effects must be strings');
  let tools: RunnerConfig['tools'];
  if (raw.tools !== undefined) {
    const table = raw.tools;
    if (!isObject(table) || !isObject(table.names) || typeof table.mcp !== 'string' || !table.mcp.includes('{server}') || !table.mcp.includes('{operation}')) throw new Error('hook.json: tools must be {names, mcp}');
    const names: Record<string, string> = {};
    for (const [native, id] of Object.entries(table.names)) names[native] = text(id, `tools.names.${native}`);
    tools = { names, mcp: table.mcp, io: toolIo(table.io) };
    if (table.mcpIo !== undefined || table.mcpTools !== undefined) {
      tools.mcpIo = mcpIo(table.mcpIo);
      tools.mcpTools = mcpTools(table.mcpTools);
    }
  }
  const maxInput = raw.maxInputBytes ?? DEFAULT_MAX_INPUT_BYTES;
  if (typeof maxInput !== 'number' || !Number.isInteger(maxInput) || maxInput < 1024) throw new Error('hook.json: maxInputBytes must be an integer of at least 1024');
  return {
    schemaVersion: 1, hookId: text(raw.hookId, 'hookId'), event: text(raw.event, 'event'), harness: text(raw.harness, 'harness'),
    handler: { command: text(handler.command, 'handler.command'), args: handler.args, cwd: handler.cwd, timeoutSeconds: handler.timeoutSeconds, onError: handler.onError },
    input, ...tools ? { tools } : {}, output, effects: rawEffects, maxInputBytes: maxInput,
  };
}
