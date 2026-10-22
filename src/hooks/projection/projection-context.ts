import type { HookProfile } from '../profile/hook-profile.js';

/** Narrow read-only view of the render run that a projector may use; deliberately not the whole render closure. */
export interface ProjectionContext {
  /** The harness's hook profile (a mode `none` profile means the client cannot run hooks). */
  readonly hookProfile: HookProfile;
  /** Installed absolute location of a canonical resource reference (`{path:}` semantics); throws when unresolved. */
  resolvePath(reference: string): string;
}
