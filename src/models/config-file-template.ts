import type { ConfigFileValue, ConfigReferenceContext } from '../config-types.js';

/** One reusable rule for recognizing and deriving a template string. */
export abstract class ConfigFileTemplate {
  public abstract matches(template: string): boolean;
  public abstract deriveValue(template: string, context: ConfigReferenceContext): ConfigFileValue;
}

export class ObjectReferenceTemplate extends ConfigFileTemplate {
  public matches(template: string): boolean { return template.startsWith('$') && !template.startsWith('$$'); }
  public deriveValue(template: string, context: ConfigReferenceContext): ConfigFileValue {
    if (!/^\$[A-Za-z_][A-Za-z0-9_]*(\[\])?(\.[A-Za-z_][A-Za-z0-9_]*(\[\])?)*$/.test(template)) throw new Error(`Invalid object reference: ${template}`);
    const [root, ...parts] = template.slice(1).split('.');
    if (root.endsWith('[]')) return context.resolve(root.slice(0, -2), ['[]', ...parts]);
    return context.resolve(root, parts);
  }
}

/**
 * Boolean expressions over object references: `$a.b && !$c.d || ($e.f)`. Operands must be
 * boolean; a missing operand counts as false. Nothing is evaluated as code.
 */
export class BooleanExpressionTemplate extends ConfigFileTemplate {
  public matches(template: string): boolean { return /^[(!\s]*\$(?!\$)/.test(template) && /&&|\|\||^\s*!/.test(template); }
  public deriveValue(template: string, context: ConfigReferenceContext): boolean {
    const tokens = [...template.matchAll(/\s*(&&|\|\||!|\(|\)|\$[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*)\s*/gy)];
    if (tokens.map(match => match[0]).join('') !== template) throw new Error(`Invalid boolean expression: ${template}`);
    const items = tokens.map(match => match[1]);
    let position = 0;
    const operand = (reference: string): boolean => {
      const [root, ...parts] = reference.slice(1).split('.');
      const value = context.resolve(root, parts);
      if (value !== undefined && typeof value !== 'boolean') throw new Error(`Boolean expression operand is not a boolean: ${reference}`);
      return value ?? false;
    };
    const unary = (): boolean => {
      const token = items[position++];
      if (token === '!') return !unary();
      if (token === '(') {
        const inner = disjunction();
        if (items[position++] !== ')') throw new Error(`Invalid boolean expression: ${template}`);
        return inner;
      }
      if (token?.startsWith('$')) return operand(token);
      throw new Error(`Invalid boolean expression: ${template}`);
    };
    const conjunction = (): boolean => {
      let result = unary();
      while (items[position] === '&&') { position++; const next = unary(); result = result && next; }
      return result;
    };
    const disjunction = (): boolean => {
      let result = conjunction();
      while (items[position] === '||') { position++; const next = conjunction(); result = result || next; }
      return result;
    };
    const result = disjunction();
    if (position !== items.length) throw new Error(`Invalid boolean expression: ${template}`);
    return result;
  }
}

/**
 * Text with embedded references: `mcp__{$server}__{$operation}`. Each `{$reference}` must resolve to a
 * scalar; a missing or structured value is an error rather than a silently shorter string.
 */
export class InterpolatedTextTemplate extends ConfigFileTemplate {
  private static readonly piece = /\{\$([A-Za-z_][A-Za-z0-9_]*(?:\[\])?(?:\.[A-Za-z_][A-Za-z0-9_]*(?:\[\])?)*)\}/g;
  public matches(template: string): boolean { return !template.startsWith('$$') && new RegExp(InterpolatedTextTemplate.piece.source).test(template); }
  public deriveValue(template: string, context: ConfigReferenceContext): string {
    return template.replace(InterpolatedTextTemplate.piece, (_match, reference: string) => {
      const [root, ...parts] = reference.split('.');
      const value = root.endsWith('[]') ? context.resolve(root.slice(0, -2), ['[]', ...parts]) : context.resolve(root, parts);
      if (value === undefined) throw new Error(`Missing value for {$${reference}} in "${template}"`);
      if (value !== null && typeof value === 'object') throw new Error(`Cannot interpolate structured value {$${reference}} in "${template}"`);
      return String(value);
    });
  }
}

export class LiteralValueTemplate extends ConfigFileTemplate {
  public matches(template: string): boolean { return !template.startsWith('$') || template.startsWith('$$'); }
  public deriveValue(template: string): string { return template.startsWith('$$') ? template.slice(1) : template; }
}
