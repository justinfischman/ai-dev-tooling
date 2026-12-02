import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Harness } from '../src/models/harness.js';
import { grantTargetKind } from '../src/lib/contracts.js';
import { fileURLToPath } from 'node:url';
import { loadHarnessFile } from '../src/lib/harness.js';
import { parseProfile } from '../src/lib/profile-loader.js';
import { canonicalTools, parseToolsProfile } from '../src/lib/tool-catalog.js';
import { describeTools, nativeToolNames, reverseTool, toolCoverageProblems, toolLiteralProblems, unknownToolReferences } from '../src/lib/tool-names.js';
import { yamlMap } from '../src/lib/validation.js';
import type { DataMap } from '../src/types.js';

// Everything here uses the fake profile in tests/fixtures/profiles/synthetic.yaml or inline data, never a real harness.
const synthetic = async (): Promise<Harness> => {
  const raw = yamlMap(await readFile(new URL('../../tests/fixtures/profiles/synthetic.yaml', import.meta.url), 'utf8'), 'synthetic');
  return new Harness(await parseProfile(raw, 'synthetic'), 'test', '', undefined, await grantTargetKind());
};
const parse = (operations: DataMap) => parseToolsProfile({ operations, mcp: { native: 'm__{server}__{operation}' } }, canonicalTools());
const everyId = (): DataMap => Object.fromEntries(canonicalTools().ids().map(id => [id, { note: 'none' }]));

test('coverage: every catalog tool must be mapped or noted, without duplicated payload schemas', () => {
  const { shell: _shell, ...others } = everyId();
  assert.deepEqual(toolCoverageProblems('p', parse(others)), ['p: tools.operations.shell is neither mapped nor noted']);
  const mapped = { ...others, shell: { native: ['Sh'] } };
  assert.deepEqual(toolCoverageProblems('p', parse(mapped)), []);
});

test('definitions may only use catalog tools; MCP tools are open-ended', () => {
  assert.deepEqual(unknownToolReferences(['$tools.shell', '$tools.nope', '$tools.mcp.fs.anything']), ['$tools.nope']);
});

test('literal guard: quoted native names and old selector strings are found, canonical ids are not', async () => {
  const natives = nativeToolNames([(await synthetic()).tools]);
  assert.deepEqual(natives, ['CmdRun', 'CmdRunAlt', 'FileFetch']);
  const files = [{ path: 'a.ts', text: "const a = 'CmdRun';\nconst b = 'shell';\nconst c = \"client:read\";\nconst d = `mcp:fs.x`;\nconst e = 'CmdRunner';" }];
  assert.deepEqual(toolLiteralProblems(natives, files).map(problem => problem.slice(0, problem.indexOf(' ', 8))), ['a.ts:1 native', 'a.ts:3 old', 'a.ts:4 old']);
});

test('describeTools lists every catalog tool with its native names, note; unknown ids fail', async () => {
  const profile = await synthetic();
  const all = describeTools(profile, []);
  assert.deepEqual(all.tools.map(tool => tool.id), canonicalTools().ids());
  const shell = all.tools.find(tool => tool.id === 'shell');
  assert.deepEqual(shell?.native?.default, ['CmdRun', 'CmdRunAlt']);
  assert.equal(all.tools.find(tool => tool.id === 'question')?.note, 'Synthetic clients cannot ask questions.');
  assert.equal(all.tools.find(tool => tool.id === 'grep')?.note, 'not mapped by this profile');
  assert.deepEqual(describeTools(profile, ['read']).tools.map(tool => tool.id), ['read']);
  assert.throws(() => describeTools(profile, ['nope']), /Unknown tool nope \(known: /);
});

test('reverseTool gives the id the runner derives: listed names, MCP names by template, otherwise null', async () => {
  const profile = await synthetic();
  assert.equal(reverseTool(profile, 'CmdRunAlt').id, 'shell');
  assert.equal(reverseTool(profile, 'FileFetch').id, 'read');
  assert.equal(reverseTool(profile, 'ext::fs::read_file').id, 'mcp.fs.read_file');
  assert.equal(reverseTool(profile, 'Unknown').id, null);
});

test('a profile loads from an explicit file path, for profiles written outside the package', async () => {
  const profile = await loadHarnessFile(fileURLToPath(new URL('../../tests/fixtures/profiles/synthetic.yaml', import.meta.url)));
  assert.equal(profile.name, 'synthetic');
  assert.ok(toolCoverageProblems(profile.name, profile.tools).length > 0);
});
