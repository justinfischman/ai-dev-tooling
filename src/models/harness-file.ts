import type { HarnessDefinition } from '../types.js';
import { dataMap } from '../lib/validation.js';
import { ConfigFile } from './config-file.js';
import { AgenticDevItemFile } from './agentic-dev-item-file.js';

/** A harness configuration using exactly the same template facilities as item files. */
export class HarnessFile extends ConfigFile {
  public readonly definition: HarnessDefinition;
  public constructor(definition: HarnessDefinition, filePath = '') {
    super(dataMap(definition, 'harness'), 'harness', filePath);
    this.definition = this.document as unknown as HarnessDefinition;
  }
  public forItem(item: AgenticDevItemFile): HarnessFile {
    return new HarnessFile(this.definition, this.filePath).bind(item.definition.kind, item).bind('definition', item);
  }
}
