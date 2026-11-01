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

  /** An allow hook next to a deny hook on one event needs a client that guarantees deny precedence (ADR-0015). */
  checkSelection(entities: readonly EntityPackage[], context: ProjectionContext): void {
    const hooks = entities.flatMap(entity => entity.definition.kind === 'hook' ? [{ id: entity.id, definition: entity.definition }] : []);
    for (const event of ['permission.request'] as const) {
      const binding = context.hookProfile.binding(event);
      if (!binding || binding.guaranteesDenyPrecedence()) continue;
      const on = hooks.filter(hook => hook.definition.events.some(entry => entry.name === event));
      const allowing = on.filter(hook => hook.definition.effects.includes('allow'));
      const denying = on.filter(hook => hook.definition.effects.includes('deny'));
      for (const hook of allowing) {
        const other = denying.find(candidate => candidate.id !== hook.id);
        if (other) throw new Error(`${hook.id}: effect allow cannot be installed with ${other.id} (deny on ${event}): ${context.harnessName} does not guarantee that a deny from one hook beats an allow from another`);
      }
    }
  }

  project(entity: EntityPackage, context: ProjectionContext, sink: OutputSink): void {
    const definition = entity.definition;
    if (definition.kind !== 'hook') throw new Error(`${entity.id}: HookProjector received a ${definition.kind}`);
    const profile = context.hookProfile;
    const result = this.compatibility.check(definition, profile, context.tools);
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
      resourceRoot, resourceDirectory: context.outputPath(entity.resourceBase), sink, tools: context.tools,
    });
    if (definition.effects.includes('allow')) sink.addNote(`${entity.id}: can auto-approve permission requests (effect allow); review its handler before connecting`);
    const activation = profile.notes();
    if (activation) sink.addNote(`${entity.id}: ${activation}`);
  }
}
