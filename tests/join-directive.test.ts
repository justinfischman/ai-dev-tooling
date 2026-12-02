import test from 'node:test';
import assert from 'node:assert/strict';
import { ConfigFile } from '../src/models/config-file.js';
import type { ConfigFields } from '../src/config-types.js';

const rule = (extra: Record<string, unknown> = {}): ConfigFile => new ConfigFile({ name: 'style', activation: { mode: 'paths', paths: ['src/**', 'docs/*.md'] }, ...extra }, 'rule');
const joined = (fields: ConfigFields, file = rule()) => file.deriveFields(fields);

test('$join renders an array as prefix plus separated items', () => {
  const fields = { note: { $join: '$rule.activation.paths', with: ', ', prefix: 'Applies to: ' } };
  assert.deepEqual(joined(fields), { note: 'Applies to: src/**, docs/*.md' });
});

test('$join without a prefix joins only the items, and one item has no separator', () => {
  assert.deepEqual(joined({ note: { $join: '$rule.activation.paths', with: ' | ' } }), { note: 'src/** | docs/*.md' });
  assert.deepEqual(joined({ note: { $join: '$rule.activation.paths', with: ', ', prefix: 'P: ' } }, rule({ activation: { paths: ['only'] } })), { note: 'P: only' });
});

test('$join of an empty array is an empty string with no prefix', () => {
  const file = rule({ activation: { mode: 'paths', paths: [] } });
  assert.deepEqual(joined({ note: { $join: '$rule.activation.paths', with: ', ', prefix: 'Applies to: ' } }, file), { note: '' });
});

test('$join of an absent source gives no value', () => {
  const file = rule({ activation: { mode: 'always' } });
  assert.deepEqual(joined({ note: { $join: '$rule.activation.paths', with: ', ', prefix: 'Applies to: ' } }, file), {});
});

test('$join stringifies scalar items and splices chained array references', () => {
  const file = new ConfigFile({ name: 'x', groups: [{ ids: [1, 2] }, { ids: [true] }] }, 'rule');
  assert.deepEqual(file.deriveFields({ note: { $join: '$rule.groups[].ids[]', with: '-' } }), { note: '1-2-true' });
});

test('$join rejects a non-array source, structured items, unknown keys and a malformed directive', () => {
  assert.throws(() => joined({ note: { $join: '$rule.name', with: ', ' } }), /Expected an array for \$rule\.name/);
  assert.throws(() => joined({ note: { $join: '$rule.groups', with: ', ' } }, rule({ groups: [{ a: 1 }] })), /Cannot join structured items of \$rule\.groups/);
  assert.throws(() => joined({ note: { $join: '$rule.activation.paths', with: ', ', extra: 1 } as never }), /Unknown directive: extra/);
  assert.throws(() => joined({ note: { $join: '$rule.activation.paths' } as never }), /\$join requires a reference and a `with` separator/);
  assert.throws(() => joined({ note: { $join: '$rule.activation.paths', with: ', ', prefix: 3 } as never }), /\$join requires a reference/);
});

test('$join works inside a nested field and next to ordinary values', () => {
  const fields = { 'meta.applies': { $join: '$rule.activation.paths', with: ',' }, name: '$rule.name' };
  assert.deepEqual(joined(fields), { meta: { applies: 'src/**,docs/*.md' }, name: 'style' });
});

test('{$ref} interpolation still produces text from scalar references', () => {
  const file = rule({ interface: { title: 'Style' } });
  assert.deepEqual(file.deriveFields({ label: '{$rule.name}/{$rule.interface.title}' }), { label: 'style/Style' });
  assert.deepEqual(file.deriveFields({ literal: '$$rule.name' }), { literal: '$rule.name' });
});

test('{$ref} interpolation still fails when a reference is not a scalar', () => {
  assert.throws(() => joined({ label: 'x {$rule.activation.paths}' }));
  assert.throws(() => joined({ label: 'x {$rule.missing}' }));
});
