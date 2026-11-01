import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { stringify } from 'yaml';
export interface CleanupContext { after(callback: () => unknown): void }
import * as installation from '../src/lib/installation.js';
import { Harness } from '../src/models/harness.js';
import { type ProfileProvider, parseHarnessDefinition } from '../src/lib/harness.js';
import { canonicalTools } from '../src/lib/tool-catalog.js';
import { digest, yamlMap } from '../src/lib/validation.js';
import { kindFolder, type DataMap, type Kind } from '../src/types.js';

export async function fixture(t: CleanupContext) {
  const root = await mkdtemp(path.join(tmpdir(), 'ai-dev-tooling-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const source = path.join(root, 'collection');
  const home = path.join(root, 'artifacts');
  const target = path.join(root, 'project');
  await mkdir(source);
  return { root, source, home, target };
}

export async function writeEntity(source: string, kind: Kind, name: string, fields: DataMap = {}) {
  const directory = path.join(source, kindFolder(kind), name);
  await mkdir(directory, { recursive: true });
  const defaults: Record<Kind, DataMap> = {
    skill: { instructions: `Follow ${name} instructions.`, inputSchema: { type: 'object' }, keywords: [] },
    rule: { instructions: `Follow ${name} instructions.`, activation: { mode: 'always' } },
    agent: { instructions: `Follow ${name} instructions.` },
    command: { prompt: `Follow ${name} instructions.` },
    mcp: { transport: { type: 'stdio', command: 'fixture-mcp' } },
    plugin: { components: ['skill:inspect'] },
    hook: { events: [{ name: 'tool.before' }], selector: { kind: 'all' }, effects: ['observe'], onUnsupported: 'fail',
      handler: { type: 'command', command: 'node', args: ['guard.js'], cwd: 'project', timeoutSeconds: 10, onError: 'allow' } },
  };
  await writeFile(path.join(directory, `${kind.toUpperCase()}.yaml`), stringify({
    schemaVersion: 1, kind, name, description: `${name} description`, version: '1.0.0', ...defaults[kind], ...fields,
  }));
  return directory;
}

export async function completeCollection(source: string) {
  const skill = await writeEntity(source, 'skill', 'inspect', { instructions: 'Read [reference](references/details.md).' });
  await mkdir(path.join(skill, 'references'));
  await writeFile(path.join(skill, 'references/details.md'), 'Inspect the implementation.\n');
  await writeEntity(source, 'rule', 'quality', { instructions: 'Verify observable behavior.' });
  await writeEntity(source, 'agent', 'reviewer', { dependencies: ['skill:inspect', 'rule:quality', 'mcp:search'] });
  await writeEntity(source, 'command', 'review', { prompt: 'Review $ARGUMENTS.', dependencies: ['agent:reviewer'] });
  await writeEntity(source, 'mcp', 'search', { transport: { type: 'stdio', command: 'search-mcp', args: [], env: { TOKEN: '${TOKEN}' } } });
  await writeEntity(source, 'plugin', 'review-kit', { components: ['command:review'] });
}


/** Merge fixture objects recursively; arrays and scalar values replace defaults. */
function fixtureOverrides(base: DataMap, overrides: DataMap): DataMap {
  const merged = { ...base };
  for (const [key, value] of Object.entries(overrides)) {
    const previous = merged[key];
    merged[key] = value !== null && typeof value === 'object' && !Array.isArray(value) && previous !== null && typeof previous === 'object' && !Array.isArray(previous)
      ? fixtureOverrides(previous as DataMap, value as DataMap) : value;
  }
  if (Object.hasOwn(overrides, 'native')) delete merged.note;
  if (Object.hasOwn(overrides, 'note')) { delete merged.native; delete merged.contexts; }
  return merged;
}

/** A controlled, complete invented profile; override any nested field or name without loading a real profile. */
export async function fakeHarness(overrides: DataMap = {}): Promise<Harness> {
  const raw = yamlMap(await readFile(new URL('../../tests/fixtures/profiles/synthetic.yaml', import.meta.url), 'utf8'), 'synthetic');
  const defaults = fixtureOverrides(raw, { tools: {
    operations: Object.fromEntries(canonicalTools().ids().filter(id => !['shell', 'read', 'question'].includes(id)).map(id => [id, { note: 'Not provided by this fixture.' }])),
    io: { shell: { input: { command: 'cmd' }, result: { output: 'out' } }, read: { input: { path: 'path' }, unmapped: ['result'] } },
  } });
  const definition = fixtureOverrides(defaults, overrides);
  return new Harness(await parseHarnessDefinition(definition), digest(stringify(definition)));
}


/** A named set of invented profiles for CLI and installer tests; unknown names fail just like package discovery. */
export function fakeProfiles(definitions: Record<string, DataMap> = { alpha: {}, beta: {} }): ProfileProvider {
  return {
    list: async () => Object.keys(definitions).sort(),
    load: async name => {
      if (!Object.hasOwn(definitions, name)) throw new Error(`Unknown harness: ${name}`);
      return fakeHarness({ ...definitions[name], name });
    },
  };
}


/** Bind every lifecycle lookup to one fixture provider, including nested cross-profile operations. */
export function installationWith(profiles: ProfileProvider): typeof installation {
  return {
    ...installation,
    planInstall: (collection, selectors, options) => installation.planInstall(collection, selectors, options, profiles),
    planSnapshot: (root, next, previous, harness) => installation.planSnapshot(root, next, previous, harness, profiles),
    planRemove: (root, selectors, all, harness) => installation.planRemove(root, selectors, all, harness, profiles),
    planConnect: (home, target, update, scope, harness) => installation.planConnect(home, target, update, scope, harness, profiles),
    planUpdate: (root, harness) => installation.planUpdate(root, harness, profiles),
    installationStatus: (root, harness) => installation.installationStatus(root, harness, profiles),
    installationStatuses: root => installation.installationStatuses(root, profiles),
    checkUpdates: (root, harness) => installation.checkUpdates(root, harness, profiles),
  };
}
