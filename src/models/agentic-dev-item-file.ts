import type { Definition } from '../definitions/index.js';
import type { Data, DataMap } from '../types.js';
import { dataMap } from '../lib/validation.js';
import { ConfigFile } from './config-file.js';

/** A canonical skill, agent, rule, command, plugin, or MCP document. */
export class AgenticDevItemFile<D extends Definition = Definition> extends ConfigFile {
  public readonly definition: D;
  public constructor(definition: D, filePath = '') {
    super(dataMap(definition, 'definition'), definition.kind, filePath);
    this.definition = this.document as unknown as D;
  }
  /**
   * What `$<kind>` resolves to: the definition plus tool-provided uppercase keys that exist for every kind
   * (`KIND`, `NAME`, and any `extra` such as `BODY`). Uppercase names never collide with contract fields.
   */
  public reference(extra: DataMap = {}): DataMap {
    return { ...this.toObject(), KIND: this.definition.kind, NAME: this.definition.name, ...this.metadata(), ...extra };
  }
  protected metadata(): DataMap { return {}; }
}
