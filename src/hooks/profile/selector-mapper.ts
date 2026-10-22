import type { ConfigValueTemplate } from '../../config-types.js';
import type { HookSelector } from '../../definitions/hook.js';
import type { DirectiveEvaluator } from './directive-evaluator.js';
import { Matcher } from './matcher.js';
import { toolRef } from './tool-ref.js';

/**
 * Turns a canonical selector into a native `Matcher` using the profile's directive template. The template reads
 * `$hook.selector.tools[]` and sees each tool as `{selector, type, server?, operation, qualified}`.
 */
export class SelectorMapper {
  constructor(
    private readonly template: ConfigValueTemplate | undefined,
    private readonly join: string,
    private readonly evaluator: DirectiveEvaluator,
  ) {}

  matcherFor(selector: HookSelector, notes: string[] = []): Matcher {
    if (selector.kind === 'all') return Matcher.all();
    if (this.template === undefined) throw new Error('profile declares no selector mapping for tool selectors');
    const tools = selector.tools.map(toolRef);
    const value = this.evaluator.evaluate(this.template, { hook: { selector: { kind: 'tools', tools } } }, notes);
    const names = value === undefined ? [] : Array.isArray(value) ? value : [value];
    if (!names.every((name): name is string => typeof name === 'string')) throw new Error('selector mapping must produce native tool names (strings)');
    const unique = [...new Set(names)];
    if (!unique.length) throw new Error(`selector maps to no native tool: ${selector.tools.join(', ')}`);
    return Matcher.of(unique.join(this.join), unique);
  }
}
