import { DEFAULT_REASON, type Decision } from './types.js';

export interface Resolution { decision: Decision; diagnostic?: string }

/** What a handler or pipeline error means. */
export interface ErrorPolicy {
  resolve(message: string): Resolution;
}

/** `onError: allow`: no objection, with a diagnostic on stderr. */
export class FailOpen implements ErrorPolicy {
  resolve(message: string): Resolution { return { decision: {}, diagnostic: `hook error (allowed): ${message}` }; }
}

/** `onError: deny`: the error becomes a deny. */
export class FailClosed implements ErrorPolicy {
  resolve(message: string): Resolution { return { decision: { decision: 'deny', reason: `hook error: ${message || DEFAULT_REASON}` } }; }
}

export const errorPolicyFor = (onError: 'allow' | 'deny'): ErrorPolicy => onError === 'deny' ? new FailClosed() : new FailOpen();
