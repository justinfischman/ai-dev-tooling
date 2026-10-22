import type { ConfigOtherSource, DataMap, HookEventProfile, HookProfileDefinition } from '../types.js';
import { createEventCatalog, type EventCatalog } from '../hooks/index.js';
import type { HookEffect, HookEventName } from '../definitions/hook.js';
import { dataMap, nonempty, relativePath } from './validation.js';

/** Profile paths may carry `{name}` (the hook name) and nothing else. */
function hookPath(value: unknown, context: string): string {
  const target = relativePath(nonempty(value, context));
  if (/[{}]/.test(target.replaceAll('{name}', ''))) throw new Error(`Unknown path token: ${target}`);
  return target;
}

function eventProfile(event: string, value: unknown, catalog: EventCatalog): HookEventProfile {
  const spec = catalog.get(event);
  if (!spec) throw new Error(`hooks.events.${event}: unknown canonical event (known: ${catalog.names().join(', ')})`);
  const raw = dataMap(value, `hooks.events.${event}`);
  const effects = raw.effects as HookEffect[];
  for (const effect of effects) if (!spec.allows(effect)) throw new Error(`hooks.events.${event}.effects: ${effect} is not allowed for this event`);
  return {
    native: raw.native as string, effects,
    ...(raw.selector === undefined ? {} : { selector: raw.selector as HookEventProfile['selector'] }),
    ...(raw.matcherJoin === undefined ? {} : { matcherJoin: raw.matcherJoin as string }),
    ...(raw.denyPrecedence === undefined ? {} : { denyPrecedence: raw.denyPrecedence as boolean }),
    ...(raw.input === undefined ? {} : { input: raw.input as NonNullable<HookEventProfile['input']> }),
    ...(raw.output === undefined ? {} : { output: raw.output as NonNullable<HookEventProfile['output']> }),
    ...(raw.snippet === undefined ? {} : { snippet: raw.snippet as string }),
    ...(raw.outcomes === undefined ? {} : { outcomes: raw.outcomes as NonNullable<HookEventProfile['outcomes']> }),
    ...(raw.effectOutcomes === undefined ? {} : { effectOutcomes: raw.effectOutcomes as NonNullable<HookEventProfile['effectOutcomes']> }),
  };
}

/**
 * Builds the typed `hooks` block from schema-validated data and enforces what the schema cannot: which of
 * `config` / `file` / `events` / `resourcePath` each `mode` requires or forbids, and that every event and effect is canonical.
 */
export function parseHookProfile(value: unknown, catalog: EventCatalog = createEventCatalog()): HookProfileDefinition {
  const hooks = dataMap(value, 'hooks');
  const notes = hooks.notes === undefined ? {} : { notes: hooks.notes as string };
  const rawEvents = dataMap(hooks.events ?? {}, 'hooks.events');
  if (hooks.mode === 'none') {
    for (const key of ['events', 'config', 'file', 'resourcePath']) if (hooks[key] !== undefined) throw new Error(`hooks.${key}: not allowed when mode is none`);
    return { mode: 'none', ...notes };
  }
  const resourcePath = hookPath(hooks.resourcePath, 'hooks.resourcePath');
  if (!Object.keys(rawEvents).length) throw new Error(`hooks.events: required when mode is ${String(hooks.mode)}; use mode none for a client without hooks`);
  const events: Partial<Record<HookEventName, HookEventProfile>> = {};
  for (const [event, profile] of Object.entries(rawEvents)) events[event as HookEventName] = eventProfile(event, profile, catalog);
  if (hooks.mode === 'config') {
    if (hooks.file !== undefined) throw new Error('hooks.file: not allowed when mode is config');
    if (hooks.config === undefined) throw new Error('hooks.config: required when mode is config');
    const config = dataMap(hooks.config, 'hooks.config');
    const section = nonempty(config.section, 'hooks.config.section');
    if (section.split('.').some(key => ['__proto__', 'constructor', 'prototype'].includes(key))) throw new Error('Unsafe config section');
    const otherSources = ((config.otherSources ?? []) as DataMap[]).map((other, index): ConfigOtherSource => {
      const otherSection = nonempty(other.section, `hooks.config.otherSources[${index}].section`);
      if (otherSection.split('.').some(key => ['__proto__', 'constructor', 'prototype'].includes(key))) throw new Error('Unsafe config section');
      return { path: hookPath(other.path, `hooks.config.otherSources[${index}].path`), format: other.format as 'json' | 'toml', section: otherSection, ...(other.ignoreKeys === undefined ? {} : { ignoreKeys: other.ignoreKeys as string[] }) };
    });
    return { mode: 'config', resourcePath, events, ...notes, config: { path: hookPath(config.path, 'hooks.config.path'), format: config.format as 'json' | 'toml', section, group: config.group as DataMap, ...(otherSources.length ? { otherSources } : {}) } };
  }
  if (hooks.config !== undefined) throw new Error('hooks.config: not allowed when mode is file');
  if (hooks.file === undefined) throw new Error('hooks.file: required when mode is file');
  const file = dataMap(hooks.file, 'hooks.file');
  return { mode: 'file', resourcePath, events, ...notes, file: { path: hookPath(file.path, 'hooks.file.path'), encoding: 'text', template: nonempty(file.template, 'hooks.file.template') } };
}
