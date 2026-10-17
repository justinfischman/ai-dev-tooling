import type { Definition } from '../definitions/index.js';
import { dataMap } from '../lib/validation.js';
import { ConfigFile } from './config-file.js';

/** A canonical skill, agent, rule, command, plugin, or MCP document. */
export class AgenticDevItemFile<D extends Definition = Definition> extends ConfigFile {
  public readonly definition: D;
  public constructor(definition: D, filePath = '') {
    super(dataMap(definition, 'definition'), definition.kind, filePath);
    this.definition = this.document as unknown as D;
  }
}
