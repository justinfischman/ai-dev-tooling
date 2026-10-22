import type { HookDefinition } from '../../definitions/hook.js';
import type { HookRule } from './hook-rule.js';

/** Runs every injected rule and aggregates the messages; the only class `parseDefinition` calls for hooks. */
export class HookValidator {
  constructor(private readonly rules: readonly HookRule[]) {}

  check(definition: HookDefinition): string[] {
    return this.rules.flatMap(rule => rule.check(definition));
  }

  assertValid(definition: HookDefinition): void {
    const messages = this.check(definition);
    if (messages.length) throw new Error(`hook:${definition.name}: ${messages.join('; ')}`);
  }
}
