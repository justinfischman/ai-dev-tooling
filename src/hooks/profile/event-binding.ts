import type { ConfigValueTemplate } from '../../config-types.js';
import type { HookEffect, HookEventName, HookOutcome } from '../../definitions/hook.js';
import type { HookEventProfile } from '../../types.js';
import type { SelectorMapper } from './selector-mapper.js';

/** One event as a client supports it: native name, honoured effects, selector mapping and mapping templates. */
export class EventBinding {
  constructor(
    private readonly event: HookEventName,
    private readonly profile: HookEventProfile,
    private readonly mapper: SelectorMapper,
  ) {}

  canonicalName(): HookEventName { return this.event; }
  nativeName(): string { return this.profile.native; }
  /** Whether the client guarantees a deny beats another hook's allow on this event. */
  guaranteesDenyPrecedence(): boolean { return this.profile.denyPrecedence === true; }
  supports(effect: HookEffect): boolean { return this.profile.effects.includes(effect); }
  effects(): readonly HookEffect[] { return this.profile.effects; }
  selectorMapper(): SelectorMapper { return this.mapper; }
  input(): Readonly<Record<string, ConfigValueTemplate>> | undefined { return this.profile.input; }
  output(): Readonly<Record<string, ConfigValueTemplate>> | undefined { return this.profile.output; }
  snippet(): string | undefined { return this.profile.snippet; }
  /** The outcome a hook event requests on this client: its declared one (default `any`) when the event carries outcomes, else undefined. */
  outcomeFor(event: { outcome?: HookOutcome }): HookOutcome | undefined { return this.profile.outcomes ? event.outcome ?? 'any' : undefined; }
  /** Requested outcomes an effect is honoured with, or undefined when it works with every outcome the event supports. */
  outcomesFor(effect: HookEffect): readonly HookOutcome[] | undefined { return this.profile.effectOutcomes?.[effect]; }
  /** Native event names for an outcome; events without outcomes use their single native name; undefined = unsupported. */
  nativesFor(outcome: HookOutcome): readonly string[] | undefined { return this.profile.outcomes ? this.profile.outcomes[outcome] : [this.profile.native]; }
}
