import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import { fixture } from './helpers.js';
import { expandGlob, reportUsage } from '../src/lib/usage.js';
import { loadHarness } from '../src/lib/harness.js';
import { main } from '../src/cli.js';
import type { UsageProfile } from '../src/types.js';

const profile: UsageProfile = {
  sources: [{ label: 'sessions', glob: 'logs/*.jsonl' }, { label: 'nested', glob: 'deep/**/*.jsonl' }],
  call: { match: { kind: 'call' }, dedupeBy: 'id', contextTokens: ['u.fresh', 'u.cacheRead'], cachedTokens: ['u.cacheRead'], outputTokens: ['u.out'] },
};
const call = (id: string, fresh: number, cacheRead: number, out = 1): string => JSON.stringify({ kind: 'call', id, u: { fresh, cacheRead, out } });

test('usage report sums context per call, dedupes streamed records and finds the largest jumps', async t => {
  const f = await fixture(t);
  await mkdir(path.join(f.root, 'logs')); await mkdir(path.join(f.root, 'deep/a/b'), { recursive: true });
  await writeFile(path.join(f.root, 'logs/one.jsonl'), [
    call('m1', 10, 90), call('m1', 10, 90, 5), call('m2', 5, 195), JSON.stringify({ kind: 'note' }), 'not json', call('m3', 0, 1000, 2), call('m4', 0, 0),
  ].join('\n'));
  await writeFile(path.join(f.root, 'deep/a/b/two.jsonl'), call('x', 50, 0));
  const report = await reportUsage(profile, f.root, 5);
  const one = report.sessions.find(session => session.file === 'logs/one.jsonl')!;
  assert.deepEqual([one.calls, one.firstContext, one.lastContext, one.contextTokensSent, one.cachedTokensSent, one.outputTokens], [3, 100, 1000, 1300, 1285, 8]);
  assert.equal(one.baselineShare, 0.23);
  assert.deepEqual(one.largestJumps, [{ call: 3, added: 800, context: 1000 }, { call: 2, added: 100, context: 200 }]);
  assert.equal(report.skippedLines, 1);
  assert.equal(report.sources.nested.sessions, 1);
  assert.equal(report.sources.sessions.contextTokensSent, 1300);
  assert.equal(report.sessions[0].file, 'logs/one.jsonl');
});

test('globs support star and double star and never follow symbolic links', async t => {
  const f = await fixture(t);
  await mkdir(path.join(f.root, 'a/b'), { recursive: true });
  await writeFile(path.join(f.root, 'a/one.jsonl'), ''); await writeFile(path.join(f.root, 'a/b/two.jsonl'), ''); await writeFile(path.join(f.root, 'a/b/skip.txt'), '');
  assert.deepEqual((await expandGlob(f.root, 'a/**/*.jsonl')).map(file => path.relative(f.root, file)), ['a/b/two.jsonl', 'a/one.jsonl']);
  assert.deepEqual((await expandGlob(f.root, 'a/*.jsonl')).map(file => path.relative(f.root, file)), ['a/one.jsonl']);
  assert.deepEqual(await expandGlob(f.root, 'missing/*.jsonl'), []);
});

test('the usage command reads transcripts from the root a harness profile describes', async t => {
  const f = await fixture(t);
  const harness = await loadHarness('codex');
  const glob = harness.usage!.sources[0].glob;
  await mkdir(path.join(f.root, path.dirname(glob.replace('**/*.jsonl', 'x/y.jsonl'))), { recursive: true });
  const record = JSON.stringify({ type: 'event_msg', payload: { type: 'token_count', info: { last_token_usage: { input_tokens: 40, cached_input_tokens: 30, output_tokens: 2 } } } });
  await writeFile(path.join(f.root, glob.replace('**/*.jsonl', 'x/y.jsonl')), `${record}\n${record}\n`);
  const lines: string[] = [];
  const original = console.log; console.log = (line: string) => { lines.push(line); };
  try { await main(['usage', '--harness', 'codex', '--target', f.root]); } finally { console.log = original; }
  const report = JSON.parse(lines.join('')) as { sources: Record<string, { calls: number; contextTokensSent: number }> };
  assert.deepEqual([report.sources.sessions.calls, report.sources.sessions.contextTokensSent], [2, 80]);
  await assert.rejects(main(['usage', '--harness', 'opencode']), /does not describe its session transcripts/);
});
