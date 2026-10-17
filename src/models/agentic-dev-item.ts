import type { Definition } from '../definitions/index.js';
import type { EntityPackage } from '../types.js';
import { AgenticDevItemFile } from './agentic-dev-item-file.js';

/** An installable canonical item with its owned resources and dependency snapshot. */
export class AgenticDevItem<D extends Definition = Definition> extends AgenticDevItemFile<D> implements EntityPackage<D> {
  public readonly id: EntityPackage<D>['id'];
  public readonly dependencies: EntityPackage<D>['dependencies'];
  public readonly resources: EntityPackage<D>['resources'];
  public readonly entryPath: string;
  public readonly resourceBase: string;
  public readonly digest: string;
  public constructor(snapshot: EntityPackage<D>) {
    super(snapshot.definition, snapshot.entryPath);
    this.id = snapshot.id;
    this.dependencies = [...snapshot.dependencies];
    this.resources = snapshot.resources.map(resource => ({ ...resource, bytes: Buffer.from(resource.bytes) }));
    this.entryPath = snapshot.entryPath;
    this.resourceBase = snapshot.resourceBase;
    this.digest = snapshot.digest;
  }
}
