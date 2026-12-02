import test from 'node:test';
import assert from 'node:assert/strict';
import { PathTemplate, ScopePathMapper } from '../src/models/path-template.js';
import { load, newProfileData, oldProfileData } from './fixtures/profile-data.js';
import { comparable } from './fixtures/profile-data.js';

test('PathTemplate.mapped replaces the longest source prefix that is the path or a leading directory', () => {
  const mappings = { a: 'x', 'a/b': 'y' };
  assert.equal(PathTemplate.of('a/b/c.md').mapped(mappings).text, 'y/c.md');
  assert.equal(PathTemplate.of('a/c.md').mapped(mappings).text, 'x/c.md');
  assert.equal(PathTemplate.of('a').mapped(mappings).text, 'x');
  assert.equal(PathTemplate.of('a/b').mapped(mappings).text, 'y');
});

test('PathTemplate.mapped ignores a prefix that is not a whole directory name', () => {
  const template = PathTemplate.of('.synthetic/rules/{name}.md');
  assert.equal(template.mapped({ '.synth': '.' }).text, '.synthetic/rules/{name}.md');
  assert.equal(PathTemplate.of('other/x.md').mapped({ a: 'x' }).text, 'other/x.md');
});

test('PathTemplate.mapped normalizes the result, keeps placeholders and does not mutate the original', () => {
  const template = PathTemplate.of('.synth/skills/{name}/SKILL.md');
  const mapped = template.mapped({ '.synth': '.' });
  assert.equal(mapped.text, 'skills/{name}/SKILL.md');
  assert.deepEqual(mapped.variables, ['name']);
  assert.equal(template.text, '.synth/skills/{name}/SKILL.md');
});

test('PathTemplate.with fixes some variables and keeps the rest open; expand needs the rest', () => {
  const template = PathTemplate.of('{dir}/skills/{name}.md').with({ dir: '.synth' });
  assert.equal(template.text, '.synth/skills/{name}.md');
  assert.deepEqual(template.variables, ['name']);
  assert.equal(template.expand({ name: 'inspect' }), '.synth/skills/inspect.md');
  assert.throws(() => template.expand({}), /Missing value for \{name\}/);
});

test('PathTemplate rejects unsafe paths, unknown tokens and stray braces', () => {
  assert.throws(() => PathTemplate.of('../escape/{name}.md'));
  assert.throws(() => PathTemplate.of('/absolute/{name}.md'));
  assert.throws(() => PathTemplate.of('a/{colour}.md'), /unknown token \{colour\}/);
  assert.throws(() => PathTemplate.of('a/{name.md'), /stray brace/);
  assert.throws(() => PathTemplate.of('a/{id}.md'), /unknown token \{id\}/);
  assert.equal(PathTemplate.of('a/{id}.md', ['id']).expand({ id: 'x' }), 'a/x.md');
});

test('PathTemplate.expand re-validates so a value cannot escape the root', () => {
  assert.throws(() => PathTemplate.of('a/{name}.md').expand({ name: '../../outside' }));
});

test('ScopePathMapper fixes {dir}, applies the longest mapping and leaves {name}, {kind} and {id} open', () => {
  const mapper = new ScopePathMapper({ '.synth': '.', '.synth/special': 'elsewhere' }, '.synth');
  assert.equal(mapper.apply('{dir}/skills/{name}/SKILL.md'), 'skills/{name}/SKILL.md');
  assert.equal(mapper.apply('{dir}/special/{kind}/{id}.md'), 'elsewhere/{kind}/{id}.md');
  assert.equal(new ScopePathMapper({}).apply('plain/{name}.md'), 'plain/{name}.md');
});

test('ProfileModel.forScope maps every template of both layouts the same way', async () => {
  const old = (await load(await oldProfileData())).forScope('global');
  const next = (await load(await newProfileData())).forScope('global');
  assert.equal(old.canonicalPath, 'definitions/{kind}/{name}.yaml');
  assert.equal(next.canonicalPath, old.canonicalPath);
  assert.equal(next.entries.get('skill')!.base.outputs![0].path, 'skills/{name}/SKILL.md');
  assert.equal(next.entries.get('skill')!.base.resources!.path, 'skills/{name}');
  assert.equal(next.entries.get('mcp')!.base.outputs![0].path, 'mcp.json');
  assert.equal(next.sinks.get('cfg')!.path, 'mcp.json');
  for (const kind of ['skill', 'command', 'agent', 'bundle']) assert.deepEqual(comparable(old.entries.get(kind)!), comparable(next.entries.get(kind)!), kind);
  assert.deepEqual(comparable(old.entries.get('mcp')!, ['encoding']), comparable(next.entries.get('mcp')!, ['encoding']), 'mcp');
});

test('forScope for the project scope leaves paths unchanged', async () => {
  const model = await load(await newProfileData());
  assert.equal(model.forScope('project').entries.get('skill')!.base.outputs![0].path, '.synth/skills/{name}/SKILL.md');
});
