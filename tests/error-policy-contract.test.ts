import test from 'node:test';
import assert from 'node:assert/strict';
import { FailClosed, FailOpen, errorPolicyFor, type ErrorPolicy } from '../src/runtime/error-policy.js';

/** Every policy must resolve any message to a decision without throwing; the double proves the contract is implementable. */
const double: ErrorPolicy = { resolve: () => ({ decision: {} }) };
const policies: [string, ErrorPolicy][] = [['FailOpen', new FailOpen()], ['FailClosed', new FailClosed()], ['double', double]];

test('every ErrorPolicy resolves any message without throwing', () => {
  for (const [name, policy] of policies) for (const message of ['', 'timed out', 'x'.repeat(10000)]) {
    const resolution = policy.resolve(message);
    assert.equal(typeof resolution.decision, 'object', name);
    assert.ok(resolution.decision.decision === undefined || ['allow', 'deny'].includes(resolution.decision.decision), name);
  }
});

test('FailOpen gives no objection with a diagnostic; FailClosed denies; the factory follows onError', () => {
  assert.deepEqual(new FailOpen().resolve('boom'), { decision: {}, diagnostic: 'hook error (allowed): boom' });
  assert.deepEqual(new FailClosed().resolve('boom'), { decision: { decision: 'deny', reason: 'hook error: boom' } });
  assert.ok(errorPolicyFor('allow') instanceof FailOpen);
  assert.ok(errorPolicyFor('deny') instanceof FailClosed);
});
