import test from 'node:test';
import assert from 'node:assert/strict';
import { sourceNeutralityProblems } from '../src/lib/source-neutrality.js';

const constraints = [{ label: 'fixture client', pattern: /fictional-client/gi }, { label: 'fixture event', pattern: /BeforeInvoke/ }];
test('source neutrality checks every line using only caller-supplied forbidden patterns', () => {
  const problems = sourceNeutralityProblems([{ path: 'sample.ts', text: 'fictional-client\nfictional-client\nBeforeInvoke\nordinary' }], constraints);
  assert.deepEqual(problems, ['sample.ts:1 fixture client: fictional-client', 'sample.ts:2 fixture client: fictional-client', 'sample.ts:3 fixture event: BeforeInvoke']);
});
test('source neutrality exceptions must match, name a known constraint and explain themselves', () => {
  const files = [{ path: 'sample.ts', text: 'fictional-client' }];
  assert.deepEqual(sourceNeutralityProblems(files, constraints, { 'sample.ts': { label: 'fixture client', reason: 'Fixture-specific declaration.' } }), []);
  const problems = sourceNeutralityProblems(files, constraints, { 'missing.ts': { label: 'fixture client', reason: '' }, 'other.ts': { label: 'unknown', reason: 'x' } });
  assert.ok(problems.includes('missing.ts: exception needs a reason'));
  assert.ok(problems.includes('missing.ts: stale exception for fixture client'));
  assert.ok(problems.includes('other.ts: unknown exception label unknown'));
});
