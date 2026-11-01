import test from 'node:test';
import assert from 'node:assert/strict';
import { ProfileCheckSuite } from '../scripts/profile-check-runner.js';

test('CLI profile checks await work, run cleanup in reverse order and report the executed count', async () => {
  const suite = new ProfileCheckSuite();
  const events: string[] = [];
  suite.add('first', context => { context.after(() => { events.push('cleanup one'); }); context.after(async () => { events.push('cleanup two'); }); events.push('first'); });
  suite.add('second', async () => { events.push('second'); });
  assert.equal(await suite.run(), 2);
  assert.deepEqual(events, ['first', 'cleanup two', 'cleanup one', 'second']);
});

test('a failing native-profile check names its regression and still cleans up', async () => {
  const suite = new ProfileCheckSuite();
  let cleaned = false;
  suite.add('invented mapping', context => { context.after(() => { cleaned = true; }); throw new Error('wrong output'); });
  await assert.rejects(suite.run(), /Profile regression invented mapping: wrong output/);
  assert.equal(cleaned, true);
});
