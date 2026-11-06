import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import { fakeProfiles, fixture } from './helpers.js';
import { reportUsage, type UsageReport } from '../src/lib/usage.js';
import { UsageFilter } from '../src/lib/usage-filter.js';
import { SessionMeta } from '../src/lib/session-meta.js';
import { main } from '../src/cli.js';
import type { UsageProfile } from '../src/types.js';

const lines = (...records: unknown[]): string => records.map(record => typeof record === 'string' ? record : JSON.stringify(record)).join('\n');
const flatCall = (id: string, timestamp: string | null, cwd: string | null, input = 10): unknown => ({
  type: 'assistant', ...(timestamp === null ? {} : { timestamp }), ...(cwd === null ? {} : { cwd }),
  message: { id, usage: { input_tokens: input, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, output_tokens: 1 } },
});
const headerMeta = (timestamp: string, cwd: string): unknown => ({ type: 'session_meta', timestamp, payload: { cwd } });
const headerCall = (timestamp: string | null, input = 10): unknown => ({
  type: 'event_msg', ...(timestamp === null ? {} : { timestamp }),
  payload: { type: 'token_count', info: { last_token_usage: { input_tokens: input, cached_input_tokens: 0, output_tokens: 1 } } },
});

const flatProfile = {
  sources: [{ label: 'sessions', glob: 'flat/*/*.jsonl' }, { label: 'subagents', glob: 'flat/*/*/subagents/*.jsonl' }],
  call: { match: { type: 'assistant' }, dedupeBy: 'message.id', contextTokens: ['message.usage.input_tokens'] },
  session: { timestamp: 'timestamp', project: { path: 'cwd' } },
} satisfies UsageProfile;

async function flatRoot(root: string): Promise<void> {
  const directory = path.join(root, 'flat/-p');
  await mkdir(path.join(directory, 'sess/subagents'), { recursive: true });
  await writeFile(path.join(directory, 'old.jsonl'), lines({ type: 'user', timestamp: '2026-01-01T00:00:00.000Z', cwd: '/work/alpha/' }, flatCall('a', '2026-01-01T00:05:00.000Z', '/work/alpha')));
  await writeFile(path.join(directory, 'new.jsonl'), lines(flatCall('b', '2026-06-01T10:00:00.000Z', '/work/alpha'), flatCall('c', '2026-06-01T11:30:00.000Z', '/work/alpha', 20)));
  await writeFile(path.join(directory, 'other.jsonl'), lines(flatCall('d', '2026-06-02T09:00:00.000Z', '/work/beta')));
  await writeFile(path.join(directory, 'bare.jsonl'), lines(flatCall('e', null, null), 'not json'));
  await writeFile(path.join(directory, 'sess/subagents/sub.jsonl'), lines(flatCall('f', '2026-06-03T00:00:00.000Z', '/work/alpha')));
}

async function headerRoot(root: string): Promise<void> {
  const directory = path.join(root, 'sessions/2026/06');
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, 'a.jsonl'), lines(headerMeta('2026-06-01T10:00:00.000Z', '/work/alpha'), headerCall('2026-06-01T10:01:00.000Z'), headerCall('2026-06-01T10:09:00.000Z', 30)));
  await writeFile(path.join(directory, 'b.jsonl'), lines(headerMeta('2026-01-01T00:00:00.000Z', '/work/beta'), headerCall('2026-01-01T00:01:00.000Z')));
  await writeFile(path.join(directory, 'c.jsonl'), lines(headerCall(null)));
}

const files = (report: UsageReport): string[] => report.sessions.map(session => path.basename(session.file)).sort();
const headerProfile = {
  sources: [{ label: 'sessions', glob: 'sessions/**/*.jsonl' }],
  call: { match: { type: 'event_msg', 'payload.type': 'token_count' }, contextTokens: ['payload.info.last_token_usage.input_tokens'], cachedTokens: ['payload.info.last_token_usage.cached_input_tokens'], outputTokens: ['payload.info.last_token_usage.output_tokens'] },
  session: { timestamp: 'timestamp', project: { match: { type: 'session_meta' }, path: 'payload.cwd' } },
} satisfies UsageProfile;

test('profile with the project on every record reports firstAt, lastAt and project, and tolerates missing fields', async t => {
  const f = await fixture(t); await flatRoot(f.root);
  const usage = flatProfile;
  const report = await reportUsage(usage, f.root, 20);
  const byName = new Map(report.sessions.map(session => [path.basename(session.file), session]));
  assert.deepEqual([byName.get('new.jsonl')!.firstAt, byName.get('new.jsonl')!.lastAt, byName.get('new.jsonl')!.project], ['2026-06-01T10:00:00.000Z', '2026-06-01T11:30:00.000Z', path.resolve('/work/alpha')]);
  assert.equal(byName.get('old.jsonl')!.firstAt, '2026-01-01T00:00:00.000Z', 'timestamps are read from every record, not only calls');
  assert.equal(byName.get('old.jsonl')!.project, path.resolve('/work/alpha'), 'trailing slashes normalize');
  const bare = byName.get('bare.jsonl')!;
  assert.deepEqual([bare.firstAt, bare.lastAt, bare.project, bare.calls], [null, null, null, 1]);
  assert.deepEqual(report.filters, { since: null, project: null });
});

test('profile with the project on every record filters by since and project; absent data never excludes', async t => {
  const f = await fixture(t); await flatRoot(f.root);
  const usage = flatProfile;
  const since = await reportUsage(usage, f.root, 20, UsageFilter.parse('2026-06-01T12:00:00Z', undefined));
  assert.deepEqual(files(since), ['bare.jsonl', 'other.jsonl', 'sub.jsonl'], 'new.jsonl ended before the cut-off; bare.jsonl has no timestamp so it stays');
  assert.equal(since.filters.since, '2026-06-01T12:00:00.000Z');
  const project = await reportUsage(usage, f.root, 20, UsageFilter.parse(undefined, '/work/alpha'));
  assert.deepEqual(files(project), ['bare.jsonl', 'new.jsonl', 'old.jsonl', 'sub.jsonl']);
  assert.equal(project.filters.project, path.resolve('/work/alpha'));
  assert.equal(project.sources.sessions.sessions, 3, 'totals only count admitted sessions');
  const both = await reportUsage(usage, f.root, 20, UsageFilter.parse('2026-06-02', '/work/alpha'));
  assert.deepEqual(files(both), ['bare.jsonl', 'sub.jsonl']);
});

test('profile with the project in a header record reads the project from the session header and timestamps from every record', async t => {
  const f = await fixture(t); await headerRoot(f.root);
  const usage = headerProfile;
  const all = await reportUsage(usage, f.root, 20);
  const a = all.sessions.find(session => session.file.endsWith('a.jsonl'))!;
  assert.deepEqual([a.firstAt, a.lastAt, a.project, a.calls], ['2026-06-01T10:00:00.000Z', '2026-06-01T10:09:00.000Z', path.resolve('/work/alpha'), 2]);
  assert.deepEqual(files(await reportUsage(usage, f.root, 20, UsageFilter.parse(undefined, '/work/alpha'))), ['a.jsonl', 'c.jsonl']);
  assert.deepEqual(files(await reportUsage(usage, f.root, 20, UsageFilter.parse('2026-03-01', undefined))), ['a.jsonl', 'c.jsonl']);
  const c = all.sessions.find(session => session.file.endsWith('c.jsonl'))!;
  assert.deepEqual([c.firstAt, c.lastAt, c.project], [null, null, null]);
});

test('relative --since values are measured from now and the interval is inclusive of the last timestamp', () => {
  const now = new Date('2026-06-10T00:00:00Z');
  assert.equal(UsageFilter.parse('7d', undefined, now).sinceIso, '2026-06-03T00:00:00.000Z');
  assert.equal(UsageFilter.parse('90m', undefined, now).sinceIso, '2026-06-09T22:30:00.000Z');
  assert.equal(UsageFilter.parse('2w', undefined, now).sinceIso, '2026-05-27T00:00:00.000Z');
  assert.equal(UsageFilter.parse('2026-06-01T09:30:00', undefined, now).sinceIso, '2026-06-01T09:30:00.000Z', 'no zone means UTC');
  assert.equal(UsageFilter.parse('2026-06-01T09:30:00+02:00', undefined, now).sinceIso, '2026-06-01T07:30:00.000Z');
  const meta = new SessionMeta({ timestamp: 't' }); meta.observe({ t: '2026-06-03T00:00:00Z' });
  assert.equal(UsageFilter.parse('2026-06-03T00:00:00Z', undefined).admits(meta), true);
});

test('timestamps accept epoch milliseconds and reject other values', () => {
  const meta = new SessionMeta({ timestamp: 't' });
  for (const value of [Date.UTC(2026, 0, 2), 'garbage', {}, null, Number.NaN]) meta.observe({ t: value });
  assert.deepEqual([meta.firstAt, meta.lastAt], ['2026-01-02T00:00:00.000Z', '2026-01-02T00:00:00.000Z']);
});

test('without a session section the report degrades to null metadata and filters keep every session', async t => {
  const f = await fixture(t); await flatRoot(f.root);
  const usage: UsageProfile = { sources: flatProfile.sources, call: flatProfile.call };
  const report = await reportUsage(usage, f.root, 20, UsageFilter.parse('1d', '/nowhere'));
  assert.equal(report.sessions.length, 5);
  assert.ok(report.sessions.every(session => session.firstAt === null && session.lastAt === null && session.project === null));
});

test('the usage command applies --since and --project and rejects bad values', async t => {
  const f = await fixture(t); await flatRoot(f.root);
  const profiles = fakeProfiles({ alpha: { usage: flatProfile } });
  const run = async (...extra: string[]): Promise<UsageReport> => {
    const out: string[] = []; const original = console.log; console.log = (line: string) => { out.push(line); };
    try { await main(['usage', '--harness', 'alpha', '--target', f.root, '--top', '20', ...extra], profiles); } finally { console.log = original; }
    return JSON.parse(out.join('')) as UsageReport;
  };
  assert.deepEqual(files(await run('--project', '/work/beta', '--since', '2026-06-02')), ['bare.jsonl', 'other.jsonl']);
  assert.equal((await run('--since', '3650d')).sessions.length, 5);
  for (const bad of ['yesterday', '7', '2026-13-45', '-3d', '7days', '']) {
    await assert.rejects(main(['usage', '--harness', 'alpha', '--target', f.root, '--since', bad], profiles), /--since|Missing value/, `--since ${bad}`);
  }
  await assert.rejects(main(['usage', '--harness', 'alpha', '--target', f.root, '--project', ''], profiles), /Missing value|--project/);
  await assert.rejects(main(['usage', '--harness', 'alpha', '--since'], profiles), /Missing value for --since/);
  await assert.rejects(main(['install', '--since', '7d'], profiles), /--since is not supported by install/);
});
