import path from 'node:path';
import type { SessionMeta } from './session-meta.js';

const UNIT_MS: Record<string, number> = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000, w: 604_800_000 };
const RELATIVE = /^(\d+)([smhdw])$/;
const ISO = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

/** Selects sessions by time and project. A criterion only excludes a session whose own data is present and does not match. */
export class UsageFilter {
  private constructor(readonly since: number | null, readonly project: string | null) {}

  static readonly NONE = new UsageFilter(null, null);

  /** `since` is `<n>s|m|h|d|w` (relative to `now`) or an ISO 8601 date or date-time (no zone means UTC); `project` is a directory. */
  static parse(since: string | undefined, project: string | undefined, now: Date = new Date()): UsageFilter {
    return new UsageFilter(since === undefined ? null : UsageFilter.parseSince(since, now), project === undefined ? null : UsageFilter.parseProject(project));
  }

  private static parseSince(text: string, now: Date): number {
    const relative = RELATIVE.exec(text);
    if (relative) return now.getTime() - Number(relative[1]) * UNIT_MS[relative[2]];
    const time = ISO.test(text) ? Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/.test(text) || !text.includes(':') ? text : `${text.replace(' ', 'T')}Z`) : Number.NaN;
    if (!Number.isFinite(time)) throw new Error(`--since must be an ISO date or date-time (2026-11-01, 2026-11-01T09:30:00Z) or a relative age such as 90m, 12h, 7d, 2w; got "${text}"`);
    return time;
  }

  private static parseProject(text: string): string {
    if (!text.trim()) throw new Error('--project must be a non-empty directory path');
    return path.resolve(text);
  }

  get sinceIso(): string | null { return this.since === null ? null : new Date(this.since).toISOString(); }

  /** Keep a session unless its last timestamp is before `since`, or its project directory differs from `project`. */
  admits(meta: SessionMeta): boolean {
    if (this.since !== null && meta.lastTime !== null && meta.lastTime < this.since) return false;
    if (this.project !== null && meta.project !== null && meta.project !== this.project) return false;
    return true;
  }
}
