import test from 'node:test';
import assert from 'node:assert/strict';
import { effectiveTools, grantsOf } from '../src/lib/capabilities.js';
import { grantTargetKind, pickGrantTarget } from '../src/lib/contracts.js';
import type { Grants } from '../src/definitions/base.js';

test('grantsOf reads grants from any kind and is undefined without them', () => {
  const grants: Grants = { tools: ['$tools.read'] };
  assert.deepEqual(grantsOf({ kind: 'skill', grants }), grants);
  assert.deepEqual(grantsOf({ kind: 'rule', grants }), grants);
  assert.equal(grantsOf({ kind: 'agent' }), undefined);
});

test('pickGrantTarget returns the one marked kind and throws for zero or several', () => {
  assert.equal(pickGrantTarget([{ kind: 'skill' }, { kind: 'agent', grantTarget: true }]), 'agent');
  assert.throws(() => pickGrantTarget([{ kind: 'skill' }, { kind: 'agent' }]), /Exactly one contract must set grantTarget: found none/);
  assert.throws(() => pickGrantTarget([{ kind: 'skill', grantTarget: true }, { kind: 'agent', grantTarget: true }]), /found skill, agent/);
});

test('grantTargetKind reads the shipped contracts', async () => {
  assert.equal(await grantTargetKind(), 'agent');
});

test('effectiveTools lends grants only to items of the grant target kind', () => {
  const items = [{ id: 'skill:granter', definition: { kind: 'skill', grants: { agents: ['*'], tools: ['$tools.read'] } } }];
  const carrier = { kind: 'skill', name: 's', capabilities: ['$tools.write'] };
  assert.deepEqual(effectiveTools(carrier, items, 'agent').map(tool => tool.selector), ['$tools.write']);
  assert.deepEqual(effectiveTools(carrier, items, 'skill').map(tool => tool.selector), ['$tools.write', '$tools.read']);
});
