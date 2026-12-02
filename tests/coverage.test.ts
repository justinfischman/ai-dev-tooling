import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContract, validateContractData } from '../src/lib/contracts.js';
import { CoverageField, ResolvedEntry, type EntryBody, type VariantSpec } from '../src/models/transform-model.js';
import { CoverageDerivation } from '../src/lib/coverage-derivation.js';
import { viewOf } from './fixtures/profile-data.js';

// Inline schemas only; the two real contracts are read to prove the annotations they carry.
const kind = 'thing';
const oneOf = (...branches: unknown[]) => ({ properties: { schemaVersion: { const: 1 }, mode: { oneOf: branches } } });
const shape = (mode: unknown) => ({ type: 'object', properties: { mode } });

test('const per oneOf branch and a mixed const/enum are unioned per discriminator', () => {
  const fields = CoverageDerivation.derive(kind, oneOf(shape({ const: 'a' }), shape({ enum: ['b', 'c'] })));
  assert.deepEqual(fields.map(field => [field.reference, field.values]), [['$thing.mode.mode', ['a', 'b', 'c']]]);
});

test('a plain enum property is covered; a top-level single const is skipped', () => {
  const fields = CoverageDerivation.derive(kind, { properties: { schemaVersion: { const: 1 }, kind: { const: 'thing' }, flavor: { enum: ['x', 'y'] }, name: { type: 'string' } } });
  assert.deepEqual(fields.map(field => [field.reference, field.values]), [['$thing.flavor', ['x', 'y']]]);
});

test('coverage: false opts a field out and coverage.values (the same values) sets their order', () => {
  const definition = { properties: { off: { enum: ['x'], coverage: false }, inline: { enum: ['x', 'y'], coverage: { values: ['y', 'x'] } }, nested: { type: 'object', properties: { deep: { enum: ['p'] } } } } };
  assert.deepEqual(CoverageDerivation.derive(kind, definition).map(field => [field.reference, field.values]), [['$thing.inline', ['y', 'x']], ['$thing.nested.deep', ['p']]]);
  const branches = { properties: { activation: { oneOf: [{ type: 'object', properties: { mode: { const: 'a', coverage: { values: ['b', 'a'] } } } }, { type: 'object', properties: { mode: { const: 'b' } } }] } } };
  assert.deepEqual(CoverageDerivation.derive(kind, branches)[0]?.values, ['b', 'a']);
  const optedOut = { properties: { activation: { oneOf: [{ type: 'object', properties: { mode: { const: 'a', coverage: false } } }] } } };
  assert.deepEqual(CoverageDerivation.derive(kind, optedOut), []);
});

test('a malformed coverage annotation is an error naming the property', () => {
  assert.throws(() => CoverageDerivation.derive(kind, { properties: { flavor: { enum: ['x'], coverage: { values: [] } } } }), /flavor: coverage must be false or/);
  assert.throws(() => CoverageDerivation.derive(kind, { properties: { flavor: { enum: ['x'], coverage: true } } }), /flavor: coverage must be false or/);
});

test('the rule and mcp contracts carry their coverage and keep validating items despite the unknown keyword', async () => {
  const rule = await loadContract('rule');
  const mcp = await loadContract('mcp');
  assert.deepEqual(CoverageDerivation.derive('rule', rule.definition).map(field => [field.reference, field.values]), [['$rule.activation.mode', ['always', 'on-demand', 'paths']]]);
  assert.deepEqual(CoverageDerivation.derive('mcp', mcp.definition).map(field => [field.reference, field.values]), [['$mcp.transport.type', ['stdio', 'http', 'sse']]]);
  await validateContractData({ mode: 'always' }, { type: 'object', properties: { mode: { const: 'always', coverage: { values: ['always', 'paths'] } } } }, 'item');
  await assert.rejects(validateContractData({ mode: 'paths' }, { type: 'object', properties: { mode: { const: 'always', coverage: { values: ['always'] } } } }, 'item'), /expected "always"/);
});

test('the shared coverage shape accepts false or a value list and nothing else', async () => {
  const schema = { $ref: 'common.yaml#/$defs/coverage' };
  await validateContractData(false, schema, 'coverage');
  await validateContractData({ values: ['a'] }, schema, 'coverage');
  for (const bad of [true, {}, { values: [] }, { values: [1] }, { values: ['a'], extra: 1 }]) await assert.rejects(validateContractData(bad, schema, 'coverage'), /coverage/);
});

const mode = new CoverageField('$thing.mode', ['a', 'b', 'c']);
const body = (path: string): EntryBody => ({ outputs: [{ path, sink: 'file', content: 'body' }] });
const variant = (path: string, when: string): VariantSpec => ({ ...body(path), when });

test('a value inside the coverage set that no variant names uses a concrete base silently; one outside it adds a note', () => {
  const entry = new ResolvedEntry(kind, body('base'), new Map([['a', variant('va', "$thing.mode == 'a'")]]), false, [mode]);
  const inside = entry.select(viewOf([], { '$thing.mode': 'b' }));
  assert.equal(inside.fallback, undefined);
  assert.equal(inside.body.outputs?.[0]?.path, 'base');
  const outside = entry.select(viewOf([], { '$thing.mode': 'z' }));
  assert.deepEqual(outside.fallback, { reference: '$thing.mode', value: 'z' });
  assert.equal(entry.select(viewOf(["$thing.mode == 'a'"], { '$thing.mode': 'a' })).variant, 'a');
});

test('an abstract base fails naming the kind, the value and the variant to add', () => {
  const entry = new ResolvedEntry(kind, {}, new Map([['a', variant('va', "$thing.mode == 'a'")]]), true, [mode]);
  assert.throws(() => entry.select(viewOf([], { '$thing.mode': 'b' })), /profile entry for thing: mode "b" matches no variant and the base is abstract\. Add under variants: b: \{ when: "\$thing\.mode == 'b'"/);
});

const unsupportedB = (message: string): VariantSpec => ({ when: "$thing.mode == 'b'", unsupported: message });

test('an unsupported variant covers its value, throws exactly its message and is listed as information', () => {
  const variants = new Map<string, VariantSpec>([['a', variant('va', "$thing.mode == 'a'")], ['b', unsupportedB('Cannot do b')], ['c', { when: "$thing.mode == 'c'", unsupported: 'No c either' }]]);
  const entry = new ResolvedEntry(kind, {}, variants, true, [mode]);
  assert.throws(() => entry.select(viewOf(["$thing.mode == 'b'"], { '$thing.mode': 'b' })), (error: Error) => error.message === 'Cannot do b');
  assert.equal(entry.select(viewOf(["$thing.mode == 'a'"], { '$thing.mode': 'a' })).variant, 'a');
  assert.deepEqual(entry.coverageGaps(), { fallbacks: [], unsupported: ['thing: $thing.mode "b" declared unsupported: Cannot do b', 'thing: $thing.mode "c" declared unsupported: No c either'], failures: [] });
  const concrete = new ResolvedEntry(kind, body('base'), new Map([['b', unsupportedB('Cannot do b')]]), false, [mode]);
  assert.deepEqual(concrete.coverageGaps().unsupported, ['thing: $thing.mode "b" declared unsupported: Cannot do b']);
  assert.equal(concrete.coverageGaps().fallbacks.length, 2);
});

test('coverage gaps split into fallbacks (concrete base) and failures (abstract base); fields no variant tests are not a concern', () => {
  const concrete = new ResolvedEntry(kind, body('base'), new Map([['a', variant('va', "$thing.mode == 'a'")]]), false, [mode]);
  assert.deepEqual(concrete.coverageGaps(), { fallbacks: ['thing: $thing.mode "b" has no variant; items with it use the default entry', 'thing: $thing.mode "c" has no variant; items with it use the default entry'], unsupported: [], failures: [] });
  assert.deepEqual(new ResolvedEntry(kind, body('base'), new Map(), false, [mode]).coverageGaps(), { fallbacks: [], unsupported: [], failures: [] });
  const strict = new ResolvedEntry(kind, {}, new Map([['a', variant('va', "$thing.mode == 'a'")]]), true, [mode]).coverageGaps();
  assert.equal(strict.fallbacks.length, 0);
  assert.equal(strict.failures.length, 2);
  assert.match(strict.failures[0] ?? '', /base is abstract; add under variants: b: \{ when: "\$thing\.mode == 'b'"/);
});

test('a when expression is evaluated, so negation, compound conditions and prefix-sharing references are not misread', () => {
  const field = new CoverageField('$thing.mode', ['a', 'b']);
  assert.equal(field.names("$thing.mode == 'a'", 'a'), true);
  assert.equal(field.names("$thing.mode == 'a'", 'b'), false);
  assert.equal(field.names("$thing.mode != 'a'", 'a'), false);
  assert.equal(field.names("$thing.mode != 'a'", 'b'), true);
  assert.equal(field.names("!($thing.mode == 'a')", 'a'), false);
  assert.equal(field.names("$thing.mode == 'a' || $thing.mode == 'b'", 'b'), true);
  assert.equal(field.names("$thing.mode == 'a' && $thing.other", 'a'), false);
  assert.equal(field.names("$thing.modes == 'a'", 'a'), false);
  assert.equal(field.mentionedBy("$thing.modes == 'a'"), false);
  assert.equal(field.mentionedBy("$thing.mode == 'a'"), true);
});

test('array items enums are covered; non-text enums and an explicit list that differs from the schema are errors', () => {
  assert.deepEqual(CoverageDerivation.derive(kind, { properties: { tags: { type: 'array', items: { enum: ['x', 'y'] } } } }).map(field => [field.reference, field.values]), [['$thing.tags', ['x', 'y']]]);
  assert.throws(() => CoverageDerivation.derive(kind, { properties: { flag: { enum: [true, false] } } }), /flag: coverage supports text values only; opt the property out with coverage: false/);
  assert.deepEqual(CoverageDerivation.derive(kind, { properties: { flag: { enum: [true, false], coverage: false } } }), []);
  assert.throws(() => CoverageDerivation.derive(kind, { properties: { flavor: { enum: ['x', 'y'], coverage: { values: ['x'] } } } }), /flavor: coverage\.values \[x\] must list exactly the schema values \[x, y\]/);
  assert.throws(() => CoverageDerivation.derive(kind, { properties: { m: { oneOf: [{ properties: { t: { const: 'a', coverage: { values: ['a', 'b'] } } } }] } } }), /m\.t: coverage\.values/);
  assert.deepEqual(CoverageDerivation.derive(kind, { properties: { free: { type: 'string', coverage: { values: ['p', 'q'] } } } }).map(field => field.values), [['p', 'q']]);
});
