import type { ConfigFileValue, ConfigValueTemplate } from '../../config-types.js';
import type { DataMap } from '../../types.js';

/**
 * Evaluates a profile directive template (`$from`, `$map`, `$key`, `$else`, ...) against bound objects. Implemented by
 * the existing template engine in `src/models`, so hook objects never re-implement directives or import `models`.
 */
export interface DirectiveEvaluator {
  /** `bindings` become `$<name>` objects; `notes` receives "no native equivalent" remarks. */
  evaluate(template: ConfigValueTemplate, bindings: DataMap, notes: string[]): ConfigFileValue;
}
