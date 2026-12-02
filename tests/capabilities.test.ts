import test from 'node:test';
import assert from 'node:assert/strict';
import { grantsOf } from '../src/lib/capabilities.js';
import type { Grants } from '../src/definitions/base.js';

test('grantsOf reads grants from any kind and is undefined without them', () => {
  const grants: Grants = { tools: ['$tools.read'] };
  assert.deepEqual(grantsOf({ kind: 'skill', grants }), grants);
  assert.deepEqual(grantsOf({ kind: 'rule', grants }), grants);
  assert.equal(grantsOf({ kind: 'agent' }), undefined);
});
