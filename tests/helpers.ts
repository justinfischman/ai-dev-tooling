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

export async function writeTool(source: string, kind: Kind, name: string, fields: DataMap = {}) {
  const directory = path.join(source, kindFolder(kind), name);
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, 'tool.yaml'), stringify({
    schemaVersion: 1, kind, name, description: `${name} description`, version: '1.0.0',
    ...(!['mcp', 'plugin'].includes(kind) ? { body: `Follow ${name} instructions.` } : {}), ...fields,
  }));
  return directory;
}

export async function completeCollection(source: string) {
  const skill = await writeTool(source, 'skill', 'inspect', { body: 'Read [reference](references/details.md).' });
  await mkdir(path.join(skill, 'references'));
  await writeFile(path.join(skill, 'references/details.md'), 'Inspect the implementation.\n');
  await writeTool(source, 'rule', 'quality', { body: 'Verify observable behavior.' });
  await writeTool(source, 'agent', 'reviewer', { dependencies: ['skill:inspect', 'rule:quality', 'mcp:search'] });
  await writeTool(source, 'command', 'review', { body: 'Review $ARGUMENTS.', dependencies: ['agent:reviewer'] });
  await writeTool(source, 'mcp', 'search', { config: { command: 'search-mcp', args: [], env: { TOKEN: '${TOKEN}' } } });
  await writeTool(source, 'plugin', 'review-kit', { dependencies: ['command:review'] });
}
