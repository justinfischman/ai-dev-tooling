import type { ConfigFileValue, ConfigValueTemplate } from '../../config-types.js';
import type { HookEventName } from '../../definitions/hook.js';
import type { DataMap, HookConfigTarget, HookFileTarget, HookProfileDefinition } from '../../types.js';
import type { ToolNameTable } from '../../definitions/tools.js';
import type { ToolDescriptorSet } from '../../definitions/tools.js';
import type { DirectiveEvaluator } from './directive-evaluator.js';
import { EventBinding } from './event-binding.js';
import type { ToolResolver } from './selector-mapper.js';
import { SelectorMapper } from './selector-mapper.js';

const DEFAULT_JOIN = '|';

/** Read-only view of one harness's parsed `hooks` block. Profiles stay the single source of client knowledge. */
export class HookProfile {
  private readonly bindings = new Map<string, EventBinding>();

  constructor(private readonly definition: HookProfileDefinition, private readonly evaluator: DirectiveEvaluator, private readonly tools?: ToolResolver) {
    if (definition.mode === 'none') return;
    for (const [event, profile] of Object.entries(definition.events)) {
      this.bindings.set(event, new EventBinding(event as HookEventName, profile, new SelectorMapper(profile.selector, profile.matcherJoin ?? DEFAULT_JOIN, evaluator, tools)));
    }
  }

  mode(): HookProfileDefinition['mode'] { return this.definition.mode; }
  /** Where the runner and mapping files go; absent for `mode: none`. */
  resourcePath(): string | undefined { return this.definition.mode === 'none' ? undefined : this.definition.resourcePath; }
  notes(): string | undefined { return this.definition.notes; }
  /** The binding for a canonical event; undefined when the client does not support it. */
  /** The profile's native-to-canonical tool names, for the runner; undefined when the profile has no tool catalog. */
  toolNames(registry?: ToolDescriptorSet): ToolNameTable | undefined { return this.tools?.nativeNames(registry); }
  /** True when a canonical result for this tool can be rebuilt natively (the profile maps its result fields). Without a tool catalog nothing can. */
  rewritesResult(selector: string, registry?: ToolDescriptorSet): boolean { return this.tools?.rewritesResult(selector, registry) ?? false; }
  binding(event: string): EventBinding | undefined { return this.bindings.get(event); }
  eventNames(): string[] { return [...this.bindings.keys()].sort(); }
  /** Evaluates one of this profile's templates (for example the registration group) with the existing directive engine. */
  evaluate(template: ConfigValueTemplate, bindings: DataMap, notes: string[] = []): ConfigFileValue { return this.evaluator.evaluate(template, bindings, notes); }
  /** Present only for `mode: config`. */
  config(): HookConfigTarget | undefined { return this.definition.mode === 'config' ? this.definition.config : undefined; }
  /** Present only for `mode: file`. */
  file(): HookFileTarget | undefined { return this.definition.mode === 'file' ? this.definition.file : undefined; }
}
