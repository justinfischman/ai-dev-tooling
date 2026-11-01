import { isObject, readPath, writePath, type JsonObject, type JsonValue } from './json.js';
import { ToolTranslator } from './tool-io.js';
import type { Envelope, EnvelopeTool, RunnerConfig, RunnerEnvironment } from './types.js';

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The canonical name of a native tool: the catalog id its native name maps to, `mcp.<server>.<operation>` when it matches
 * the client's MCP template, otherwise undefined (the tool stays opaque, identified by `nativeName`). An MCP server name is
 * `[a-z0-9-]+`, so the first separator after it ends the server.
 */
function canonicalName(nativeName: string, tools: RunnerConfig['tools']): string | undefined {
  if (!tools) return undefined;
  if (Object.hasOwn(tools.names, nativeName)) return tools.names[nativeName];
  const pattern = escape(tools.mcp).replace('\\{server\\}', '([a-z0-9-]+)').replace('\\{operation\\}', '(.+)');
  const match = new RegExp(`^${pattern}$`).exec(nativeName);
  return match ? `mcp.${match[1]}.${match[2]}` : undefined;
}

/** The error as text: a string as is, an object's `message`, otherwise its JSON. The raw value stays in `tool.native.error`. */
function errorText(error: JsonValue): string {
  if (typeof error === 'string') return error;
  if (isObject(error) && typeof error.message === 'string') return error.message;
  return JSON.stringify(error);
}

/**
 * Identity fields as is; input, result and error as canonical values (the native ones stay in `tool.native`).
 * Anything else mapped under `tool` is not part of the envelope.
 */
function toEnvelopeTool(mapped: JsonObject, tools: RunnerConfig['tools']): EnvelopeTool {
  const tool: EnvelopeTool = {};
  if (typeof mapped.nativeName === 'string') {
    tool.nativeName = mapped.nativeName;
    const name = canonicalName(mapped.nativeName, tools);
    if (name !== undefined) tool.name = name;
  }
  if (typeof mapped.callId === 'string') tool.callId = mapped.callId;
  if (typeof mapped.wrapper === 'string') tool.wrapper = mapped.wrapper;
  const translator = new ToolTranslator(tools?.io);
  const input = translator.input(tool.name, mapped.input);
  const result = translator.result(tool.name, mapped.result);
  if (input !== undefined) tool.input = input;
  if (result !== undefined) tool.result = result;
  if (mapped.error !== undefined) tool.error = errorText(mapped.error);
  const native: NonNullable<EnvelopeTool['native']> = {};
  if (mapped.input !== undefined) native.input = mapped.input;
  if (mapped.result !== undefined) native.result = mapped.result;
  if (mapped.error !== undefined) native.error = mapped.error;
  if (Object.keys(native).length) tool.native = native;
  return tool;
}

/** Native stdin payload to canonical `Envelope`, driven only by the `input` mapping data. */
export class InputMapper {
  constructor(private readonly config: RunnerConfig, private readonly environment: RunnerEnvironment) {}

  map(stdin: string): Envelope {
    let native: JsonValue;
    try { native = JSON.parse(stdin) as JsonValue; } catch { throw new Error('native payload is not valid JSON'); }
    if (!isObject(native)) throw new Error('native payload is not a JSON object');
    const mapped: JsonObject = {};
    for (const [field, path] of Object.entries(this.config.input)) {
      const value = readPath(native, path);
      if (value !== undefined) writePath(mapped, field, value);
    }
    const cwd = typeof mapped.cwd === 'string' ? mapped.cwd : this.environment.cwd;
    const envelope: Envelope = {
      schemaVersion: 2, hookId: this.config.hookId, event: this.config.event, harness: this.config.harness,
      projectRoot: this.environment.env.HOOK_PROJECT_ROOT ?? cwd, cwd, native,
    };
    if (typeof mapped.sessionId === 'string') envelope.sessionId = mapped.sessionId;
    if (typeof mapped.prompt === 'string') envelope.prompt = mapped.prompt;
    if (typeof mapped.source === 'string') envelope.source = mapped.source;
    if (typeof mapped.continuation === 'boolean') envelope.continuation = mapped.continuation;
    if (typeof mapped.agentType === 'string') envelope.agentType = mapped.agentType;
    if (typeof mapped.agent === 'string') envelope.agent = mapped.agent;
    if (typeof mapped.reason === 'string') envelope.reason = mapped.reason;
    if (isObject(mapped.tool)) envelope.tool = toEnvelopeTool(mapped.tool, this.config.tools);
    return this.bounded(envelope);
  }

  /** Over the size bound: drop the untouched native copy first, then the bulky tool and prompt fields; flag `truncated`. */
  private bounded(envelope: Envelope): Envelope {
    const fits = (candidate: Envelope): boolean => Buffer.byteLength(JSON.stringify(candidate)) <= this.config.maxInputBytes;
    if (fits(envelope)) return envelope;
    const { native: _native, ...withoutNative } = envelope;
    let slim: Envelope = { ...withoutNative, native: null, truncated: true };
    if (slim.tool?.native) { const { native: _toolNative, ...tool } = slim.tool; slim = { ...slim, tool }; }
    if (fits(slim)) return slim;
    const { tool, prompt: _prompt, ...rest } = slim;
    slim = { ...rest, native: null, truncated: true, ...(tool ? { tool: { ...(tool.name !== undefined ? { name: tool.name } : {}), ...(tool.nativeName !== undefined ? { nativeName: tool.nativeName } : {}), ...(tool.callId !== undefined ? { callId: tool.callId } : {}), ...(tool.wrapper !== undefined ? { wrapper: tool.wrapper } : {}) } } : {}) };
    return slim;
  }
}
