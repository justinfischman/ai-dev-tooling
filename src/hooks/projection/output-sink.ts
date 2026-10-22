import type { ConfigOutput } from '../../types.js';

/**
 * Where projectors and emitters write. Implemented by `render()` over its existing file, config and note helpers, so
 * code under `src/hooks/` never imports `render.ts` (no cycle; dependency inversion).
 */
export interface OutputSink {
  /** `target` is a relative output path; the sink rejects collisions and unsafe paths. */
  addFile(target: string, bytes: Buffer, options?: { executable?: boolean }): void;
  /** Stages a native configuration entry set; the sink rejects a path already owned by a generated file. */
  addConfig(output: ConfigOutput): void;
  addNote(text: string): void;
}
