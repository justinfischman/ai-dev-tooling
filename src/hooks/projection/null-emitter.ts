import type { HookEmitter } from './hook-emitter.js';

/** `mode: none`: never reached, because compatibility already failed; present so the registry lookup is total. */
export class NullEmitter implements HookEmitter {
  emit(): void { /* nothing to write: a profile without hook support is rejected before emission */ }
}
