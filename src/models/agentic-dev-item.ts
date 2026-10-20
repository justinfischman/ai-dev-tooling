import type { Definition } from '../definitions/index.js';
import type { DataMap, DirectoryPackage, EntityPackage } from '../types.js';
import { AgenticDevItemFile } from './agentic-dev-item-file.js';

/** An installable canonical item with its owned resources and dependency snapshot. */
export class AgenticDevItem<D extends Definition = Definition> extends AgenticDevItemFile<D> implements EntityPackage<D> {
  /** Discovered package contents; the manifest is transformed, other entries are copied. */
  public get package(): DirectoryPackage {
    return { type: 'directory', entrypoint: this.entryPath.slice(this.resourceBase.length + 1), directories: [...this.directories], files: this.resources.map(resource => resource.path) };
  }
  public readonly id: EntityPackage<D>['id'];
  public readonly dependencies: EntityPackage<D>['dependencies'];
  public readonly directories: string[];
  public readonly resources: EntityPackage<D>['resources'];
  public readonly entryPath: string;
  public readonly resourceBase: string;
  public readonly digest: string;
  protected override metadata(): DataMap { return { ID: this.id, DEPENDENCIES: [...this.dependencies] }; }
  public constructor(snapshot: EntityPackage<D>) {
    super(snapshot.definition, snapshot.entryPath);
    this.id = snapshot.id;
    this.dependencies = [...snapshot.dependencies];
    this.directories = [...snapshot.directories ?? []];
    this.resources = snapshot.resources.map(resource => ({ ...resource, bytes: Buffer.from(resource.bytes) }));
    this.entryPath = snapshot.entryPath;
    this.resourceBase = snapshot.resourceBase;
    this.digest = snapshot.digest;
  }
}
