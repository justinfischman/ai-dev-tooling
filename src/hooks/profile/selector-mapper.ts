import type { ConfigValueTemplate } from '../../config-types.js';
import type { DataMap } from '../../types.js';
import type { HookSelector } from '../../definitions/hook.js';
import type { DirectiveEvaluator } from './directive-evaluator.js';
import { Matcher } from './matcher.js';
import type { ToolNameTable } from '../../definitions/tools.js';
import { toolRef } from './tool-ref.js';
import type { ToolDescriptorSet } from '../../definitions/tools.js';

/** Resolves a tool selector to the view templates read, including `native.<context>` names; implemented by the profile's tool catalog. */
export interface ToolResolver {
  resolve(selector: string): DataMap;
  /** `registry` adds the MCP descriptors of the install closure; without it the resolver's own registry is used. */
  nativeNames(registry?: ToolDescriptorSet): ToolNameTable;
  rewritesResult(selector: string, registry?: ToolDescriptorSet): boolean;
}

/**
 * Turns a canonical selector into a native `Matcher` using the profile's directive template. The template reads
 * `$hook.selector.tools[]` and sees each tool as `{selector, type, server?, operation, qualified}`.
 */
export class SelectorMapper {
  constructor(
    private readonly template: ConfigValueTemplate | undefined,
    private readonly join: string,
    private readonly evaluator: DirectiveEvaluator,
    private readonly tools?: ToolResolver,
  ) {}

  matcherFor(selector: HookSelector, notes: string[] = []): Matcher {
    if (selector.kind === 'all') return Matcher.all();
    if (this.template === undefined) throw new Error('profile declares no selector mapping for tool selectors');
    const tools = selector.tools.map(entry => this.tools ? this.tools.resolve(entry) : toolRef(entry));
    // A tool the client cannot express is dropped by the template; say so, as a `$map` entry set to null does.
    for (const tool of tools) if (this.tools && tool.native === undefined) notes.push(`${String(tool.selector)}: no native equivalent; remains an operation requirement.`);
    const value = this.evaluator.evaluate(this.template, { hook: { selector: { kind: 'tools', tools } } }, notes);
    const names = value === undefined ? [] : Array.isArray(value) ? value : [value];
    if (!names.every((name): name is string => typeof name === 'string')) throw new Error('selector mapping must produce native tool names (strings)');
    const unique = [...new Set(names)];
    if (!unique.length) throw new Error(`selector maps to no native tool: ${selector.tools.join(', ')}`);
    return Matcher.of(unique.join(this.join), unique);
  }
}
