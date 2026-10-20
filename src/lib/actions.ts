import { isRecord, type Data } from '../types.js';

/** Runtime actions are written `{name:argument}` inside canonical strings, e.g. `{env:GITHUB_TOKEN}` or `{path:skills/x/run.py}`. */
const ACTION = /\{([a-z][a-z0-9-]*):([^{}]*)\}/g;
const WHOLE_ENV = /^\{env:([^{}]*)\}$/;

export function hasAction(text: string): boolean { return new RegExp(ACTION.source).test(text); }
/** The variable name when the whole string is a single `{env:NAME}` action. */
export function sole(text: string): string | undefined { return WHOLE_ENV.exec(text)?.[1]; }

/** Accept the legacy `${NAME}` / `${AI_DEV_TOOLING_HOME}/rel` spellings and return the single `{action:arg}` form. */
export function normalizeActions(text: string): string {
  return text.replace(/\$\{AI_DEV_TOOLING_HOME\}\/?([^\s"']*)/g, (_match, rel: string) => `{path:${rel}}`)
    .replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (_match, name: string) => `{env:${name}}`);
}
export function normalizeDeep(value: Data): Data {
  if (typeof value === 'string') return normalizeActions(value);
  if (Array.isArray(value)) return value.map(normalizeDeep);
  if (isRecord(value)) return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, normalizeDeep(entry as Data)]));
  return value;
}

/**
 * Replace every action in a derived value. `profile` maps an action name to the harness's native spelling with `<arg>` as
 * the argument (a null entry means the harness cannot represent it); `install` holds actions resolved when installing.
 */
export function renderActions(value: Data, profile: Record<string, string | null>, install: Record<string, (argument: string) => string>): Data {
  if (typeof value === 'string') {
    return value.replace(ACTION, (match, name: string, argument: string) => {
      if (Object.hasOwn(install, name)) return install[name](argument);
      const native = Object.hasOwn(profile, name) ? profile[name] : undefined;
      if (typeof native !== 'string') throw new Error(`Profile cannot represent ${match}`);
      return native.replaceAll('<arg>', argument);
    });
  }
  if (Array.isArray(value)) return value.map(entry => renderActions(entry, profile, install));
  if (isRecord(value)) return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, renderActions(entry as Data, profile, install)]));
  return value;
}
