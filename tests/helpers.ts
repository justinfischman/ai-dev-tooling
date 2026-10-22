import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { stringify } from 'yaml';
import type { TestContext } from 'node:test';
import { kindFolder, type DataMap, type Kind } from '../src/types.js';

export async function fixture(t: TestContext) {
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
