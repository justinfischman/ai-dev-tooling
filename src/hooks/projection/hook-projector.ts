import type { CommandHandler } from '../../definitions/hook.js';
import type { EntityPackage } from '../../types.js';
import type { CompatibilityPolicy } from './compatibility.js';
import type { EmitterLookup } from './hook-emitter.js';
import type { KindProjector } from './kind-projector.js';
import type { OutputSink } from './output-sink.js';
import type { ProjectionContext, ProjectionProfile } from './projection-context.js';
import type { RegistrationBuilder } from './registration-builder.js';

/** `{path:<reference>}` tokens in the handler become installed absolute locations; nothing else is interpreted. */
function resolveHandler(handler: CommandHandler, resolvePath: (reference: string) => string): CommandHandler {
  const resolve = (text: string): string => text.replace(/\{path:([^}]*)\}/g, (_match, reference: string) => resolvePath(reference));
  return { ...handler, command: resolve(handler.command), args: handler.args.map(resolve) };
}

/** Projects a hook: compatibility decides supported / skipped / unsupported; the rest is delegated. No other branching. */
export class HookProjector implements KindProjector {
  readonly kind = 'hook';

  constructor(
    private readonly compatibility: CompatibilityPolicy,
    private readonly builder: RegistrationBuilder,
    private readonly emitters: EmitterLookup,
  ) {}

  resourceTemplate(profile: ProjectionProfile): string | undefined { return profile.hookProfile.resourcePath(); }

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
    emitter.emit(registrations, {
      definition, profile, harness: context.harnessName, digest: entity.digest, handler: resolveHandler(definition.handler, context.resolvePath),
      resourceRoot, resourceDirectory: context.outputPath(entity.resourceBase), sink,
    });
    const activation = profile.notes();
    if (activation) sink.addNote(`${entity.id}: ${activation}`);
  }
}
