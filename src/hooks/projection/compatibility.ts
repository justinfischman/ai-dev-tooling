import type { HookDefinition } from '../../definitions/hook.js';
import type { HookProfile } from '../profile/hook-profile.js';
import type { ToolDescriptorSet } from '../../definitions/tools.js';

export type CompatibilityResult =
  | { status: 'supported' }
  | { status: 'unsupported'; reason: string }
  | { status: 'skipped'; note: string };

/** Decides whether one profile can honour one hook. Pure: no output side effects. */
export interface CompatibilityPolicy {
  check(definition: HookDefinition, profile: HookProfile, tools?: ToolDescriptorSet): CompatibilityResult;
}

/** Every declared event, effect and selector must be representable; the first unmet requirement set is the reason. */
export class StrictCompatibility implements CompatibilityPolicy {
  check(definition: HookDefinition, profile: HookProfile, tools?: ToolDescriptorSet): CompatibilityResult {
    if (profile.mode() === 'none') {
      const notes = profile.notes();
      return { status: 'unsupported', reason: `this profile cannot run hooks${notes ? ` (${notes})` : ''}` };
    }
    const problems: string[] = [];
    for (const event of definition.events) {
      const binding = profile.binding(event.name);
      if (!binding) {
        problems.push(`event ${event.name} is not supported (supported: ${profile.eventNames().join(', ') || 'none'})`);
        continue;
      }
      const outcome = binding.outcomeFor(event);
      if (outcome !== undefined && !binding.nativesFor(outcome)) problems.push(`outcome ${outcome} is not supported on ${event.name}`);
      for (const effect of definition.effects) {
        if (!binding.supports(effect)) {
          problems.push(`effect ${effect} is not supported on ${event.name} (supported: ${binding.effects().join(', ')})`);
          continue;
        }
        const allowed = outcome === undefined ? undefined : binding.outcomesFor(effect);
        if (outcome !== undefined && allowed && !allowed.includes(outcome)) {
          problems.push(`effect ${effect} is not supported with outcome ${outcome} on ${event.name} (supported outcomes: ${allowed.join(', ')})`);
        }
      }
      if (definition.effects.includes('rewrite-output') && definition.selector.kind === 'tools') {
        for (const tool of definition.selector.tools) {
          if (!profile.rewritesResult(tool, tools)) problems.push(`effect rewrite-output on ${event.name} needs a result mapping for ${tool}, which this profile does not declare under tools.io`);
        }
      }
      try {
        binding.selectorMapper().matcherFor(definition.selector);
      } catch (error) {
        problems.push(`selector is not representable on ${event.name}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    return problems.length ? { status: 'unsupported', reason: problems.join('; ') } : { status: 'supported' };
  }
}

/** Turns `unsupported` into `skipped` when the hook says `onUnsupported: skip`; leaves the inner policy ignorant of skipping. */
export class SkipAwareCompatibility implements CompatibilityPolicy {
  constructor(private readonly inner: CompatibilityPolicy) {}

  check(definition: HookDefinition, profile: HookProfile, tools?: ToolDescriptorSet): CompatibilityResult {
    const result = this.inner.check(definition, profile, tools);
    if (result.status === 'unsupported' && definition.onUnsupported === 'skip') {
      return { status: 'skipped', note: `hook:${definition.name}: skipped, ${result.reason}` };
    }
    return result;
  }
}
