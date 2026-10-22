import type { EntityPackage } from '../../types.js';
import type { CompatibilityPolicy } from './compatibility.js';
import type { EmitterLookup } from './hook-emitter.js';
import type { KindProjector } from './kind-projector.js';
import type { OutputSink } from './output-sink.js';
import type { ProjectionContext } from './projection-context.js';
import type { RegistrationBuilder } from './registration-builder.js';

/** Projects a hook: compatibility decides supported / skipped / unsupported; the rest is delegated. No other branching. */
export class HookProjector implements KindProjector {
  readonly kind = 'hook';

  constructor(
    private readonly compatibility: CompatibilityPolicy,
    private readonly builder: RegistrationBuilder,
    private readonly emitters: EmitterLookup,
  ) {}

  project(entity: EntityPackage, context: ProjectionContext, sink: OutputSink): void {
    const definition = entity.definition;
    if (definition.kind !== 'hook') throw new Error(`${entity.id}: HookProjector received a ${definition.kind}`);
    const profile = context.hookProfile;
    const result = this.compatibility.check(definition, profile);
    if (result.status === 'unsupported') throw new Error(`${entity.id}: ${result.reason}`);
    if (result.status === 'skipped') { sink.addNote(result.note); return; }
    const resourceRoot = context.resolvePath(entity.resourceBase);
    const notes: string[] = [];
    const registrations = this.builder.build(definition, profile, resourceRoot, notes);
    for (const note of notes) sink.addNote(`${entity.id}: ${note}`);
    const emitter = this.emitters.forMode(profile.mode());
    if (!emitter) throw new Error(`${entity.id}: hook rendering is not implemented yet: no emitter registered for mode ${profile.mode()}`);
    emitter.emit(registrations, { definition, profile, resourceRoot, sink });
  }
}
