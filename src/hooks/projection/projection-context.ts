import type { HookProfile } from '../profile/hook-profile.js';

/** Narrow read-only view of the render run that a projector may use; deliberately not the whole render closure. */
export interface ProjectionContext {
  /** The harness's hook profile (a mode `none` profile means the client cannot run hooks). */
  readonly hookProfile: HookProfile;
  /** Profile name, carried into hook mapping files as inert data. */
  readonly harnessName: string;
  /** Relative output path of a canonical resource reference; throws when unresolved. */
  outputPath(reference: string): string;
  /** Installed absolute location of a canonical resource reference (`{path:}` semantics); throws when unresolved. */
  resolvePath(reference: string): string;
}
