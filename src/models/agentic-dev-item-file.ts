import type { Definition } from '../definitions/index.js';
import type { Data, DataMap } from '../types.js';
import { dataMap } from '../lib/validation.js';
import { agentTools, type Tool } from '../lib/capabilities.js';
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
   * (`KIND`, `NAME`, `TOOLS` for agents that declare or are granted tools: every tool once, and any `extra` such as `BODY`). `tools` is the agent's
   * effective set (own plus granted); without it only the agent's own capabilities apply. Uppercase names never collide with contract fields.
   */
  public reference(extra: DataMap = {}, tools?: readonly Tool[]): DataMap {
    const definition = this.definition;
    const own = definition.kind === 'agent' ? tools ?? agentTools(definition) : [];
    const listed: DataMap = definition.kind === 'agent' && (definition.capabilities || own.length) ? { TOOLS: own as unknown as Data } : {};
    return { ...this.toObject(), KIND: definition.kind, NAME: definition.name, ...listed, ...this.metadata(), ...extra };
  }
  protected metadata(): DataMap { return {}; }
}
