import type { HookDefinition } from '../../definitions/hook.js';
import type { HookProfile } from '../profile/hook-profile.js';
import type { HookRegistration } from './hook-registration.js';
import type { OutputSink } from './output-sink.js';

export type HookMode = ReturnType<HookProfile['mode']>;

export interface EmitContext {
  readonly definition: HookDefinition;
  readonly profile: HookProfile;
  /** Absolute installed location of the hook's resources. */
  readonly resourceRoot: string;
  readonly sink: OutputSink;
}

/**
 * Writes registrations in one profile mode, only through the `OutputSink`. Must not throw for registrations that passed
 * compatibility and must be idempotent for equal input.
 */
export interface HookEmitter {
  emit(registrations: readonly HookRegistration[], context: EmitContext): void;
}

/** Resolves a profile `mode` to its emitter; undefined when no emitter is registered. */
export interface EmitterLookup {
  forMode(mode: HookMode): HookEmitter | undefined;
}

/** The only place a mode string is resolved to behaviour. */
export class EmitterRegistry implements EmitterLookup {
  private readonly byMode = new Map<HookMode, HookEmitter>();

  constructor(emitters: ReadonlyMap<HookMode, HookEmitter> = new Map()) {
    for (const [mode, emitter] of emitters) this.byMode.set(mode, emitter);
  }

  forMode(mode: HookMode): HookEmitter | undefined { return this.byMode.get(mode); }
}
