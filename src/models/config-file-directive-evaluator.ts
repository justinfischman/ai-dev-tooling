import type { ConfigFileValue, ConfigValueTemplate } from '../config-types.js';
import type { DirectiveEvaluator } from '../hooks/profile/directive-evaluator.js';
import type { DataMap } from '../types.js';
import { ConfigFile } from './config-file.js';

/** Adapts the `ConfigFile` directive engine to the narrow interface hook objects depend on. */
export class ConfigFileDirectiveEvaluator implements DirectiveEvaluator {
  /** `shared` objects (for example `$tools`) are bound, closed, into every evaluation alongside the caller's bindings. */
  constructor(private readonly shared: DataMap = {}) {}
  evaluate(template: ConfigValueTemplate, bindings: DataMap, notes: string[]): ConfigFileValue {
    const file = new ConfigFile({}, 'profile');
    for (const [name, value] of Object.entries(this.shared)) file.bind(name, value, true);
    for (const [name, value] of Object.entries(bindings)) file.bind(name, value);
    return file.deriveFields({ value: template }, {}, { notes }).value;
  }
}
