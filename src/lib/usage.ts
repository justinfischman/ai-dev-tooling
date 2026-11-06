import { createReadStream } from 'node:fs';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { isErrno, type UsageProfile } from '../types.js';
import { matchesAll, sumAt, valueAt } from './record-path.js';
import { SessionMeta } from './session-meta.js';
import { UsageFilter } from './usage-filter.js';

export interface CallJump { call: number; added: number; context: number }
export interface SessionUsage {
  file: string;
  source: string;
  /** Project directory the transcript records, or null when the profile does not say or the field is absent. */
  project: string | null;
  /** Earliest and latest record timestamps (ISO 8601, UTC), or null when absent or unparseable. */
  firstAt: string | null;
  lastAt: string | null;
  calls: number;
  firstContext: number;
  lastContext: number;
  contextTokensSent: number;
  cachedTokensSent: number;
  outputTokens: number;
  /** Share of all tokens sent that is the first call's fixed prefix re-sent on every later call. */
  baselineShare: number;
  largestJumps: CallJump[];
}
export interface SourceTotals { sessions: number; calls: number; contextTokensSent: number; cachedTokensSent: number; outputTokens: number; baselineShare: number }
export interface UsageReport { root: string; filters: { since: string | null; project: string | null }; sources: Record<string, SourceTotals>; sessions: SessionUsage[]; skippedLines: number }

interface Call { id?: string; context: number; cached: number; output: number }

function segmentPattern(segment: string): RegExp {
  return new RegExp(`^${segment.split('*').map(part => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')}$`);
}

/** Expand `*` (within one path segment) and `**` (any number of directories). Symbolic links are never followed. */
export async function expandGlob(root: string, pattern: string): Promise<string[]> {
  const found = new Set<string>();
  const walk = async (directory: string, segments: string[]): Promise<void> => {
    if (!segments.length) return;
    const [head, ...rest] = segments;
    let entries;
    try { entries = await readdir(directory, { withFileTypes: true }); } catch (error) {
      if (isErrno(error, 'ENOENT') || isErrno(error, 'ENOTDIR')) return;
      throw error;
    }
    if (head === '**') {
      await walk(directory, rest);
      for (const entry of entries) if (entry.isDirectory()) await walk(path.join(directory, entry.name), segments);
      return;
    }
    const matches = segmentPattern(head);
    for (const entry of entries) {
      if (!matches.test(entry.name)) continue;
      if (!rest.length) { if (entry.isFile()) found.add(path.join(directory, entry.name)); }
      else if (entry.isDirectory()) await walk(path.join(directory, entry.name), rest);
    }
  };
  await walk(root, pattern.split('/'));
  return [...found].sort();
}

async function readCalls(file: string, profile: UsageProfile): Promise<{ calls: Call[]; skipped: number; meta: SessionMeta }> {
  const meta = new SessionMeta(profile.session);
  const calls: Call[] = [];
  const byId = new Map<string, number>();
  let skipped = 0;
  for await (const line of createInterface({ input: createReadStream(file), crlfDelay: Infinity })) {
    if (!line.trim()) continue;
    let record: unknown;
    try { record = JSON.parse(line); } catch { skipped++; continue; }
    meta.observe(record);
    if (!matchesAll(record, profile.call.match)) continue;
    const context = sumAt(record, profile.call.contextTokens);
    if (context <= 0) continue;
    const idValue = profile.call.dedupeBy ? valueAt(record, profile.call.dedupeBy) : undefined;
    const call: Call = { ...(typeof idValue === 'string' ? { id: idValue } : {}), context, cached: sumAt(record, profile.call.cachedTokens), output: sumAt(record, profile.call.outputTokens) };
    const existing = call.id === undefined ? undefined : byId.get(call.id);
    if (existing === undefined) {
      if (call.id !== undefined) byId.set(call.id, calls.length);
      calls.push(call);
    } else calls[existing] = call;
  }
  return { calls, skipped, meta };
}

function summarize(file: string, source: string, calls: Call[]): Omit<SessionUsage, 'project' | 'firstAt' | 'lastAt'> {
  const sent = calls.reduce((total, call) => total + call.context, 0);
  const jumps = calls.slice(1).map((call, index) => ({ call: index + 2, added: call.context - calls[index].context, context: call.context }));
  return {
    file, source, calls: calls.length, firstContext: calls[0].context, lastContext: calls[calls.length - 1].context, contextTokensSent: sent,
    cachedTokensSent: calls.reduce((total, call) => total + call.cached, 0), outputTokens: calls.reduce((total, call) => total + call.output, 0),
    baselineShare: Math.round(Math.min(1, calls[0].context * calls.length / sent) * 100) / 100,
    largestJumps: jumps.filter(jump => jump.added > 0).sort((a, b) => b.added - a.added).slice(0, 3),
  };
}

/** Report per-session context growth from the transcripts a harness profile describes. */
export async function reportUsage(profile: UsageProfile, root: string, top: number, filter: UsageFilter = UsageFilter.NONE): Promise<UsageReport> {
  const sessions: SessionUsage[] = [];
  let skippedLines = 0;
  const seen = new Set<string>();
  for (const source of profile.sources) {
    for (const file of await expandGlob(root, source.glob)) {
      if (seen.has(file)) continue;
      seen.add(file);
      const { calls, skipped, meta } = await readCalls(file, profile);
      skippedLines += skipped;
      if (!calls.length || !filter.admits(meta)) continue;
      sessions.push({ ...summarize(path.relative(root, file), source.label, calls), project: meta.project, firstAt: meta.firstAt, lastAt: meta.lastAt });
    }
  }
  const sources: Record<string, SourceTotals> = {};
  for (const { label } of profile.sources) {
    const own = sessions.filter(session => session.source === label);
    const sent = own.reduce((total, session) => total + session.contextTokensSent, 0);
    const prefix = own.reduce((total, session) => total + session.firstContext * session.calls, 0);
    sources[label] = {
      sessions: own.length, calls: own.reduce((total, session) => total + session.calls, 0), contextTokensSent: sent,
      cachedTokensSent: own.reduce((total, session) => total + session.cachedTokensSent, 0), outputTokens: own.reduce((total, session) => total + session.outputTokens, 0),
      baselineShare: sent ? Math.round(Math.min(1, prefix / sent) * 100) / 100 : 0,
    };
  }
  sessions.sort((a, b) => b.contextTokensSent - a.contextTokensSent);
  return { root, filters: { since: filter.sinceIso, project: filter.project }, sources, sessions: sessions.slice(0, top), skippedLines };
}
