import type { EntityPackage, Kind } from '../../types.js';
import type { OutputSink } from './output-sink.js';
import type { ProjectionContext, ProjectionProfile } from './projection-context.js';

/** Open/Closed seam for `render()`: a kind with a projector is projected by it instead of by a branch in `render`. */
export interface KindProjector {
  readonly kind: Kind;
  /** Profile template (`{name}`) of the directory that holds the item's resources; undefined when the profile has none. */
  resourceTemplate(profile: ProjectionProfile): string | undefined;
  project(entity: EntityPackage, context: ProjectionContext, sink: OutputSink): void;
  /** Optional cross-item check over every selected item of this kind, run before any is projected. */
  checkSelection?(entities: readonly EntityPackage[], context: ProjectionContext): void;
}

/** Lookup of projectors by kind; at most one projector per kind. */
export class ProjectorRegistry {
  private readonly byKind = new Map<Kind, KindProjector>();

  constructor(projectors: readonly KindProjector[]) {
    for (const projector of projectors) {
      if (this.byKind.has(projector.kind)) throw new Error(`duplicate projector for kind: ${projector.kind}`);
      this.byKind.set(projector.kind, projector);
    }
  }

  find(kind: Kind): KindProjector | undefined { return this.byKind.get(kind); }
}
