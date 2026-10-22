import type { EntityPackage, Kind } from '../../types.js';
import type { OutputSink } from './output-sink.js';
import type { ProjectionContext } from './projection-context.js';

/** Open/Closed seam for `render()`: a kind with a projector is projected by it instead of by a branch in `render`. */
export interface KindProjector {
  readonly kind: Kind;
  project(entity: EntityPackage, context: ProjectionContext, sink: OutputSink): void;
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
