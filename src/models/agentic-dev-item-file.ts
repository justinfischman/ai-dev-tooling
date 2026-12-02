import type { Definition } from '../definitions/index.js';
import type { DataMap } from '../types.js';
import { dataMap } from '../lib/validation.js';
import { ConfigFile } from './config-file.js';

/** A canonical skill, agent, rule, command, bundle, or MCP document. */
export class AgenticDevItemFile<D extends Definition = Definition> extends ConfigFile {
  public readonly definition: D;
  public constructor(definition: D, filePath = '') {
    super(dataMap(definition, 'definition'), definition.kind, filePath);
    this.definition = this.document as unknown as D;
  }
  /**
   * What `$<kind>` resolves to: the definition plus tool-provided uppercase keys that exist for every kind
   * (`KIND`, `NAME`, and any `extra` such as `BODY`). Values a profile binds (such as an agent's `TOOLS`) arrive through `extra`
   * from the registered binding providers. Uppercase names never collide with contract fields.
   */
  public reference(extra: DataMap = {}): DataMap {
    const definition = this.definition;
    return { ...this.toObject(), KIND: definition.kind, NAME: definition.name, ...this.metadata(), ...extra };
  }
  protected metadata(): DataMap { return {}; }
}
