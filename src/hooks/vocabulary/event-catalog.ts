import type { HookEffect, HookEventName } from '../../definitions/hook.js';

/** One canonical event: the effects it may ever carry and whether it takes a tool selector. */
export class EventSpec {
  constructor(
    readonly name: HookEventName,
    private readonly effects: readonly HookEffect[],
    private readonly takesSelector: boolean,
  ) {}

  allows(effect: HookEffect): boolean { return this.effects.includes(effect); }
  acceptsSelector(): boolean { return this.takesSelector; }
}

/** The closed canonical event vocabulary. Adding an event is registering one more `EventSpec`. */
export class EventCatalog {
  private readonly specs = new Map<string, EventSpec>();

  constructor(specs: readonly EventSpec[]) {
    for (const spec of specs) {
      if (this.specs.has(spec.name)) throw new Error(`duplicate event in catalog: ${spec.name}`);
      this.specs.set(spec.name, spec);
    }
  }

  get(name: string): EventSpec | undefined { return this.specs.get(name); }
  names(): string[] { return [...this.specs.keys()].sort(); }
}
