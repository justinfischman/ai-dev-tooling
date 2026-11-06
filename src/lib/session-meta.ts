import path from 'node:path';
import type { UsageProfile } from '../types.js';
import { matchesAll, valueAt } from './record-path.js';

/** Collects a transcript's time span and project directory from the paths a profile's `session` section names. */
export class SessionMeta {
  private first: number | null = null;
  private last: number | null = null;
  private projectPath: string | null = null;

  constructor(private readonly profile: UsageProfile['session']) {}

  /** Feed every parsed record, matching or not. Missing or unparseable fields are ignored. */
  observe(record: unknown): void {
    if (this.profile?.timestamp !== undefined) {
      const time = SessionMeta.parseTime(valueAt(record, this.profile.timestamp));
      if (time !== null) {
        this.first = this.first === null ? time : Math.min(this.first, time);
        this.last = this.last === null ? time : Math.max(this.last, time);
      }
    }
    const project = this.profile?.project;
    if (project !== undefined && this.projectPath === null && matchesAll(record, project.match ?? {})) {
      const value = valueAt(record, project.path);
      if (typeof value === 'string' && value.trim()) this.projectPath = path.resolve(value);
    }
  }

  get firstAt(): string | null { return this.first === null ? null : new Date(this.first).toISOString(); }
  get lastAt(): string | null { return this.last === null ? null : new Date(this.last).toISOString(); }
  get lastTime(): number | null { return this.last; }
  /** Absolute project directory of the first record that carries one. */
  get project(): string | null { return this.projectPath; }

  /** ISO strings and epoch milliseconds are accepted; anything else is `null`. */
  static parseTime(value: unknown): number | null {
    const time = typeof value === 'string' ? Date.parse(value) : typeof value === 'number' ? value : Number.NaN;
    return Number.isFinite(time) && Math.abs(time) <= 8.64e15 ? time : null;
  }
}
