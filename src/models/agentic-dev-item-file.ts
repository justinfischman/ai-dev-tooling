import type { Definition } from '../definitions/index.js';
import type { Data, DataMap } from '../types.js';
import { dataMap } from '../lib/validation.js';
import { agentTools } from '../lib/capabilities.js';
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
   * (`KIND`, `NAME`, `TOOLS` for agents that declare capabilities: every declared tool once, and any `extra` such as `BODY`). Uppercase names never collide with contract fields.
   */
  public reference(extra: DataMap = {}): DataMap {
    return { ...this.toObject(), KIND: this.definition.kind, NAME: this.definition.name, ...(this.definition.kind === 'agent' && this.definition.capabilities ? { TOOLS: agentTools(this.definition) as unknown as Data } : {}), ...this.metadata(), ...extra };
  }
  protected metadata(): DataMap { return {}; }
}
