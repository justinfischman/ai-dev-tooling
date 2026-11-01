import test from 'node:test';
import assert from 'node:assert/strict';
import { parse as parseJsonc } from 'jsonc-parser';
import { EntryMerge, GroupMerge, MergeStrategyRegistry, defaultMergeStrategies, type ConfigMergeStrategy, type MergeContext } from '../src/lib/config-merge.js';
import type { DataMap } from '../src/types.js';

const group = (command: string): DataMap => ({ matcher: 'CommandInvoke', hooks: [{ type: 'command', command }] });
const ctx = (change: Partial<MergeContext>): MergeContext => {
  const entries = change.entries ?? {};
  return { target: 't.json', entries, ownedEntries: entries, previousEntries: {}, desired: {}, migration: false, ...change };
};
/** Contract: apply of desired data is idempotent, removing owned data restores the rest, unrelated entries are untouched. */
const cases: { name: string; strategy: ConfigMergeStrategy; desired: DataMap; unrelated: DataMap }[] = [
  { name: 'EntryMerge', strategy: new EntryMerge(), desired: { server: { command: 'a' } }, unrelated: { mine: { command: 'm' } } },
  { name: 'GroupMerge', strategy: new GroupMerge(), desired: { BeforeInvoke: [group('a')] }, unrelated: { AfterInvoke: [group('m')], BeforeInvoke: [group('mine')] } },
];
for (const { name, strategy, desired, unrelated } of cases) test(`merge contract: ${name}`, () => {
  assert.deepEqual(strategy.conflicts(ctx({ entries: unrelated, desired })), []);
  const installed = strategy.apply(ctx({ entries: unrelated, desired }));
  for (const [key, value] of Object.entries(unrelated)) if (!Object.hasOwn(desired, key)) assert.deepEqual(installed[key], value);
  assert.deepEqual(strategy.drift(installed, desired), []);
  const again = ctx({ entries: installed, previousEntries: desired, desired });
  assert.deepEqual(strategy.conflicts(again), []);
  assert.deepEqual(strategy.apply(again), installed);
  const removed = strategy.apply(ctx({ entries: installed, previousEntries: desired }));
  assert.deepEqual(removed, unrelated);
  assert.notDeepEqual(strategy.drift(unrelated, desired), []);
  const text = strategy.editJson(JSON.stringify({ s: unrelated }, null, 2), ['s'], Object.keys(desired)[0], ctx({ entries: unrelated, desired }), installed);
  assert.deepEqual(parseJsonc(text), { s: installed });
});

test('GroupMerge ownership is per group: user groups coexist, modification and duplicates conflict', () => {
  const strategy = new GroupMerge();
  const mine = group('mine');
  const owned = group('owned');
  const live = { BeforeInvoke: [mine, owned] };
  assert.deepEqual(strategy.conflicts(ctx({ entries: live, previousEntries: { BeforeInvoke: [owned] }, desired: { BeforeInvoke: [owned] } })), []);
  assert.deepEqual(strategy.conflicts(ctx({ entries: { BeforeInvoke: [mine, group('edited')] }, previousEntries: { BeforeInvoke: [owned] } })), ['Modified managed configuration: t.json:BeforeInvoke']);
  assert.deepEqual(strategy.conflicts(ctx({ entries: { BeforeInvoke: [owned] }, desired: { BeforeInvoke: [owned] } })), ['Unmanaged configuration: t.json:BeforeInvoke']);
  assert.deepEqual(strategy.conflicts(ctx({ entries: { BeforeInvoke: 'x' }, desired: { BeforeInvoke: [owned] } })), ['Unmanaged configuration: t.json:BeforeInvoke']);
  assert.match(strategy.conflicts(ctx({ migration: true }))[0], /cannot migrate/);
  assert.deepEqual(strategy.drift({ BeforeInvoke: [mine] }, { BeforeInvoke: [owned], Other: [] }), ['BeforeInvoke']);
  assert.deepEqual(strategy.apply(ctx({ entries: live, previousEntries: { BeforeInvoke: [owned] }, desired: { BeforeInvoke: [group('new')] } })), { BeforeInvoke: [mine, group('new')] });
  assert.deepEqual(strategy.apply(ctx({ entries: { BeforeInvoke: [owned] }, previousEntries: { BeforeInvoke: [owned] } })), {});
});

test('MergeStrategyRegistry defaults to entries and rejects unknown names', () => {
  const registry = defaultMergeStrategies();
  assert.ok(registry.forName() instanceof EntryMerge);
  assert.ok(registry.forName('groups') instanceof GroupMerge);
  assert.throws(() => new MergeStrategyRegistry(new Map()).forName('groups'), /No config merge strategy/);
});
