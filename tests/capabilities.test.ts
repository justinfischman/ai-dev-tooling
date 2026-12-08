import test from 'node:test';
import assert from 'node:assert/strict';
import { directDependencyIds, effectiveTools, grantsOf, validateGrants } from '../src/lib/capabilities.js';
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

const dependentsGranter = { id: 'skill:lend', definition: { kind: 'skill', grants: { agents: ['@dependents'], tools: ['$tools.shell'] } } };
const toolsFor = (agent: { name: string; dependencies?: string[] }, items: Parameters<typeof effectiveTools>[1]): string[] =>
  effectiveTools({ kind: 'agent', ...agent }, items, 'agent').map(tool => tool.selector);

test('@dependents lends only to agents that directly depend on the granter', () => {
  const items = [dependentsGranter];
  assert.deepEqual(toolsFor({ name: 'a', dependencies: ['skill:lend'] }, items), ['$tools.shell']);
  assert.deepEqual(toolsFor({ name: 'b', dependencies: ['skill:other'] }, items), []);
  assert.deepEqual(toolsFor({ name: 'c' }, items), []);
});

test('@dependents counts a dependency through bundles but not through another skill', () => {
  const items = [
    dependentsGranter,
    { id: 'bundle:outer', definition: { kind: 'bundle', components: ['bundle:inner'] } },
    { id: 'bundle:inner', definition: { kind: 'bundle', components: ['skill:lend'] } },
    { id: 'skill:wrapper', definition: { kind: 'skill', dependencies: ['skill:lend'] } },
  ];
  assert.deepEqual(toolsFor({ name: 'viaBundle', dependencies: ['bundle:outer'] }, items), ['$tools.shell']);
  assert.deepEqual(toolsFor({ name: 'viaSkill', dependencies: ['skill:wrapper'] }, items), []);
  assert.deepEqual([...directDependencyIds({ kind: 'agent', name: 'x', dependencies: ['bundle:outer'] }, items)].sort(), ['bundle:inner', 'bundle:outer', 'skill:lend']);
});

test('@dependents never matches a same-named agent and validates as a sole entry', () => {
  assert.deepEqual(toolsFor({ name: 'dependents' }, [dependentsGranter]), []);
  assert.doesNotThrow(() => validateGrants({ kind: 'skill', grants: { agents: ['@dependents'], tools: ['$tools.shell'] } }));
  assert.throws(() => validateGrants({ kind: 'skill', grants: { agents: ['@dependents', 'a'], tools: ['$tools.shell'] } }), /cannot be combined/);
  assert.throws(() => validateGrants({ kind: 'skill', grants: { agents: ['*', '@dependents'], tools: ['$tools.shell'] } }), /cannot be combined/);
  assert.throws(() => validateGrants({ kind: 'skill', grants: { agents: ['@dependents'], except: ['a'], tools: ['$tools.shell'] } }), /except: valid only/);
});
