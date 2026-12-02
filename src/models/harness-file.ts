import type { DataMap, ProfileSections } from '../types.js';
import { dataMap } from '../lib/validation.js';
import { ConfigFile } from './config-file.js';
import type { Tool } from '../lib/capabilities.js';
import { AgenticDevItemFile } from './agentic-dev-item-file.js';

/** A harness configuration (the profile's kind-independent sections) using exactly the same template facilities as item files. */
export class HarnessFile extends ConfigFile {
  public readonly definition: ProfileSections;
  public constructor(definition: ProfileSections, filePath = '') {
    super(dataMap(definition, 'harness'), 'harness', filePath);
    this.definition = this.document as unknown as ProfileSections;
  }
  /** Bind the item as `$<kind>` (definition plus uppercase metadata); `extra` adds more, e.g. `BODY`; `tools` replaces an agent's own tools with its effective set. */
  public forItem(item: AgenticDevItemFile, extra: DataMap = {}, tools?: readonly Tool[]): HarnessFile {
    return new HarnessFile(this.definition, this.filePath).bind(item.definition.kind, item.reference(extra, tools));
  }
}
