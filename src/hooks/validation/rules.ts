import type { HookDefinition } from '../../definitions/hook.js';
import type { EventCatalog } from '../vocabulary/event-catalog.js';
import type { HookRule } from './hook-rule.js';

export class EventKnownRule implements HookRule {
  constructor(private readonly catalog: EventCatalog) {}
  check(definition: HookDefinition): string[] {
    return definition.events.flatMap((event, index) => this.catalog.get(event.name) ? [] :
      [`events[${index}]: unknown event "${event.name}" (known: ${this.catalog.names().join(', ')})`]);
  }
}

/** Every declared effect must be legal on every declared event. Unknown events are `EventKnownRule`'s concern. */
export class EffectsAllowedForEventRule implements HookRule {
  constructor(private readonly catalog: EventCatalog) {}
  check(definition: HookDefinition): string[] {
    const messages: string[] = [];
    for (const event of definition.events) {
      const spec = this.catalog.get(event.name);
      if (!spec) continue;
      for (const effect of definition.effects) if (!spec.allows(effect)) messages.push(`effects: "${effect}" is not allowed for event "${event.name}"`);
    }
    return messages;
  }
}

export class SelectorMatchesEventRule implements HookRule {
  constructor(private readonly catalog: EventCatalog) {}
  check(definition: HookDefinition): string[] {
    if (definition.selector.kind !== 'tools') return [];
    return definition.events.flatMap(event => this.catalog.get(event.name)?.acceptsSelector() === false ?
      [`selector: event "${event.name}" does not accept a tools selector`] : []);
  }
}

export class ToolsNonEmptyRule implements HookRule {
  check(definition: HookDefinition): string[] {
    if (definition.selector.kind !== 'tools') return [];
    const { tools } = definition.selector;
    if (!tools.length) return ['selector.tools: list at least one tool'];
    return tools.flatMap((tool, index) => tool.trim() ? [] : [`selector.tools[${index}]: blank tool selector`]);
  }
}

export class OutcomeOnlyOnToolAfterRule implements HookRule {
  check(definition: HookDefinition): string[] {
    return definition.events.flatMap((event, index) => event.outcome !== undefined && event.name !== 'tool.after' ?
      [`events[${index}].outcome: only allowed on "tool.after"`] : []);
  }
}

const SECRET_PATTERNS: readonly RegExp[] = [
  /\bsk-[A-Za-z0-9_-]{20,}/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bBearer\s+[A-Za-z0-9._~+/=-]{20,}/i,
  /(?:password|passwd|secret|token|api[_-]?key)\s*[=:]\s*(?!\$\{|\{env:)[^\s'"]{8,}/i,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
];

/** Definitions reference credentials symbolically (`${NAME}`, `{env:NAME}`); literal secret-like values are refused. */
export class NoSecretLiteralRule implements HookRule {
  check(definition: HookDefinition): string[] {
    const { command, args } = definition.handler;
    const messages: string[] = [];
    const scan = (field: string, value: string): void => {
      if (SECRET_PATTERNS.some(pattern => pattern.test(value))) messages.push(`${field}: looks like a literal secret; reference it by environment variable instead`);
    };
    scan('handler.command', command);
    args.forEach((arg, index) => scan(`handler.args[${index}]`, arg));
    return messages;
  }
}
