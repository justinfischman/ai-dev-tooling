import type { Data, DataMap } from '../../types.js';
import type { EmitContext } from './hook-emitter.js';
import type { HookRegistration } from './hook-registration.js';

function toData(value: unknown, label: string): Data {
  if (value === null || typeof value === 'boolean' || typeof value === 'number' || typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map((entry, index) => toData(entry, `${label}[${index}]`));
  if (typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined).map(([key, entry]) => [key, toData(entry, `${label}.${key}`)]));
  }
  throw new Error(`${label}: not representable as JSON`);
}

/**
 * Builds the text of a hook's `hook.json`: the definition's handler, the profile's `input` and `output` mapping data for
 * the event, and the profile name as inert data. The mapping data is passed through verbatim; the runner interprets it.
 */
export class RunnerConfigBuilder {
  build(registration: HookRegistration, context: EmitContext): string {
    const binding = context.profile.binding(registration.canonicalEvent);
    if (!binding) throw new Error(`hook:${context.definition.name}: event ${registration.canonicalEvent} has no binding; run compatibility first`);
    const handler = context.handler;
    const document: DataMap = {
      schemaVersion: 1,
      hookId: `hook:${context.definition.name}`,
      event: registration.canonicalEvent,
      harness: context.harness,
      handler: { command: handler.command, args: handler.args, cwd: handler.cwd, timeoutSeconds: handler.timeoutSeconds, onError: handler.onError },
      effects: [...context.definition.effects],
      input: toData(binding.input() ?? {}, 'input'),
      output: toData(binding.output() ?? {}, 'output'),
    };
    const tools = context.profile.toolNames(context.tools);
    if (tools) document.tools = toData(tools, 'tools');
    return `${JSON.stringify(document, null, 2)}\n`;
  }
}
