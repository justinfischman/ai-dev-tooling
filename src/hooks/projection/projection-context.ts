import type { HookProfile } from '../profile/hook-profile.js';
import type { ToolDescriptorSet } from '../../definitions/tools.js';

/** What a projector may learn before any output path exists: the harness it renders for. */
export interface ProjectionProfile {
  /** The harness's hook profile (a mode `none` profile means the client cannot run hooks). */
  readonly hookProfile: HookProfile;
  /** Profile name, carried into hook mapping files as inert data. */
  readonly harnessName: string;
}

/** Narrow read-only view of the render run that a projector may use; deliberately not the whole render closure. */
export interface ProjectionContext extends ProjectionProfile {
  /** The tool descriptors in scope: the catalog, the profile's defined tools and the `tools` of the MCP definitions in the install closure. */
  readonly tools: ToolDescriptorSet;
  /** Relative output path of a canonical resource reference; throws when unresolved. */
  outputPath(reference: string): string;
  /** Installed absolute location of a canonical resource reference (`{path:}` semantics); throws when unresolved. */
  resolvePath(reference: string): string;
}
