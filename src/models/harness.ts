import type { HarnessDefinition } from '../types.js';
import { HarnessFile } from './harness-file.js';

/** A loaded harness profile, its identity, and its reusable configuration file. */
export class Harness extends HarnessFile implements HarnessDefinition {
  public readonly schemaVersion: 1;
  public readonly name: string;
  public readonly canonicalPath: string;
  public readonly advisoryFields: HarnessDefinition['advisoryFields'];
  public readonly transforms: HarnessDefinition['transforms'];
  public readonly plugin: HarnessDefinition['plugin'];
  public readonly mcp: HarnessDefinition['mcp'];
  public constructor(definition: HarnessDefinition, public readonly digest: string, filePath = '') {
    super(definition, filePath);
    this.schemaVersion = this.definition.schemaVersion;
    this.name = this.definition.name;
    this.canonicalPath = this.definition.canonicalPath;
    this.advisoryFields = this.definition.advisoryFields;
    this.transforms = this.definition.transforms;
    this.plugin = this.definition.plugin;
    this.mcp = this.definition.mcp;
  }
}
