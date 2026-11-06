import test from 'node:test';
import assert from 'node:assert/strict';
import { parse as parseJsonc } from 'jsonc-parser';
import { EntryMerge, MergeStrategyRegistry, defaultMergeStrategies, type ConfigMergeStrategy, type MergeContext } from '../src/lib/config-merge.js';
import type { DataMap } from '../src/types.js';

const ctx = (change: Partial<MergeContext>): MergeContext => {
  const entries = change.entries ?? {};
  return { target: 't.json', entries, ownedEntries: entries, previousEntries: {}, desired: {}, migration: false, ...change };
};
/** Contract: apply of desired data is idempotent, removing owned data restores the rest, unrelated entries are untouched. */
const cases: { name: string; strategy: ConfigMergeStrategy; desired: DataMap; unrelated: DataMap }[] = [
  { name: 'EntryMerge', strategy: new EntryMerge(), desired: { server: { command: 'a' } }, unrelated: { mine: { command: 'm' } } },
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

test('MergeStrategyRegistry defaults to entries and rejects a missing strategy', () => {
  const registry = defaultMergeStrategies();
  assert.ok(registry.forName() instanceof EntryMerge);
  assert.throws(() => new MergeStrategyRegistry(new Map()).forName(), /No config merge strategy/);
});

test('EntryMerge adopts an unmanaged entry identical to the desired one and refuses a different one', () => {
  const strategy = new EntryMerge();
  const desired = { server: { command: 'a', args: ['x'] } };
  assert.deepEqual(strategy.conflicts(ctx({ entries: { server: { args: ['x'], command: 'a' } }, desired })), []);
  assert.deepEqual(strategy.conflicts(ctx({ entries: { server: { command: 'mine' } }, desired })), ['Unmanaged configuration: t.json:server']);
});
