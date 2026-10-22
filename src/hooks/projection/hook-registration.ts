import type { HookEventName } from '../../definitions/hook.js';
import type { Matcher } from '../profile/matcher.js';

/** The resolved fact "run this command on native event X for tools matching M within T seconds". Immutable. */
export class HookRegistration {
  constructor(
    readonly hookName: string,
    readonly canonicalEvent: HookEventName,
    readonly nativeEvent: string,
    readonly matcher: Matcher,
    readonly timeoutSeconds: number,
    readonly command: string,
    /** The same runner as an argument vector, for clients whose hook is code rather than a command line. */
    readonly argv: readonly string[],
  ) {}
}
