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

export class LiteralValueTemplate extends ConfigFileTemplate {
  public matches(template: string): boolean { return !template.startsWith('$') || template.startsWith('$$'); }
  public deriveValue(template: string): string { return template.startsWith('$$') ? template.slice(1) : template; }
}
