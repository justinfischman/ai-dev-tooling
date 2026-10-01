import { readFile, mkdir, writeFile, copyFile, rename, lstat, unlink } from 'node:fs/promises';
import { constants } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));

export const adapters = {
  'claude-code': { project: '.mcp.json', global: '.claude.json', key: 'mcpServers' },
  cursor: { project: '.cursor/mcp.json', global: '.cursor/mcp.json', key: 'mcpServers' },
  'gemini-cli': { project: '.gemini/settings.json', global: '.gemini/settings.json', key: 'mcpServers' },
  opencode: { project: 'opencode.json', global: '.config/opencode/opencode.json', key: 'mcp' },
};
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);

export async function catalog() {
  const data = JSON.parse(await readFile(join(root, 'mcp.json'), 'utf8'));
  if (!object(data.mcpServers)) throw new Error('Invalid MCP catalog');
  return data.mcpServers;
}

export function convert(server, agent) {
  if (!object(server) || typeof server.command !== 'string' || !server.command.trim()
    || !Array.isArray(server.args) || server.args.some(arg => typeof arg !== 'string')
    || (server.env !== undefined && (!object(server.env) || Object.values(server.env).some(value => typeof value !== 'string')))) {
    throw new Error('Invalid stdio MCP definition: expected command, args, and optional string-valued env');
  }
  const expand = value => value.replaceAll('{{packageRoot}}', root.replace(/\/$/, ''))
    .replace(/\$\{([A-Z_][A-Z0-9_]*)\}/g, (match, name) => agent === 'opencode' ? `{env:${name}}` : agent === 'cursor' ? '${env:' + name + '}' : match);
  const env = Object.fromEntries(Object.entries(server.env ?? {}).map(([key, value]) => [key, expand(value)]));
  const command = expand(server.command);
  const args = server.args.map(expand);
  return agent === 'opencode'
    ? { type: 'local', command: [command, ...args], enabled: true, ...(server.env ? { environment: env } : {}) }
    : { command, args, ...(server.env ? { env } : {}) };
}

async function readConfig(path) {
  try {
    if ((await lstat(path)).isSymbolicLink()) throw new Error(`Refusing config symlink: ${path}`);
    const data = JSON.parse(await readFile(path, 'utf8'));
    if (!object(data)) throw new Error(`Config must be a JSON object: ${path}`);
    return { data, exists: true };
  } catch (error) {
    if (error.code === 'ENOENT') return { data: {}, exists: false };
    throw error;
  }
}

export async function installMcp({ names, agents, global = false, project = process.cwd(),
  home = homedir(), dryRun = false, force = false, remove = false }) {
  const definitions = await catalog();
  if (!names.length || !agents.length) throw new Error('Select at least one MCP and agent');
  for (const name of names) if (!Object.hasOwn(definitions, name)) throw new Error(`Unknown MCP: ${name}`);
  const plans = [];
  // Validate every target and conflict before making any changes.
  for (const agent of new Set(agents)) {
    if (!Object.hasOwn(adapters, agent)) throw new Error(`Unsupported MCP agent: ${agent}`);
    const adapter = adapters[agent];
    const path = global && agent === 'opencode' && process.env.XDG_CONFIG_HOME && home === homedir()
      ? resolve(process.env.XDG_CONFIG_HOME, 'opencode/opencode.json')
      : resolve(global ? home : project, global ? adapter.global : adapter.project);
    if (agent === 'opencode') {
      try {
        await lstat(path.replace(/\.json$/, '.jsonc'));
        throw new Error('Existing OpenCode JSONC config detected; merge manually to avoid precedence conflicts');
      } catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
    const { data, exists } = await readConfig(path);
    if (Object.hasOwn(data, adapter.key) && !object(data[adapter.key])) throw new Error(`Invalid ${adapter.key} in ${path}`);
    const servers = data[adapter.key] ?? {};
    let changed = false;
    for (const name of new Set(names)) {
      const definition = convert(definitions[name], agent);
      const present = Object.hasOwn(servers, name);
      if (remove) {
        if (!present) continue;
        if (!force && !isDeepStrictEqual(servers[name], definition)) throw new Error(`Refusing removal of modified MCP ${name}; use --force`);
        delete servers[name]; changed = true;
      } else {
        if (present && isDeepStrictEqual(servers[name], definition)) continue;
        if (present && !force) throw new Error(`MCP ${name} already exists with different settings; use --force`);
        Object.defineProperty(servers, name, { value: definition, enumerable: true, configurable: true, writable: true });
        changed = true;
      }
    }
    if (changed) data[adapter.key] = servers;
    plans.push({ path, data, exists, changed });
  }
  if (!dryRun) {
    for (const plan of plans.filter(item => item.changed)) {
      await mkdir(dirname(plan.path), { recursive: true });
      if (plan.exists) await copyFile(plan.path, `${plan.path}.backup-${randomUUID()}`, constants.COPYFILE_EXCL);
      const temporary = `${plan.path}.tmp-${randomUUID()}`;
      try {
        await writeFile(temporary, `${JSON.stringify(plan.data, null, 2)}\n`, { flag: 'wx', mode: 0o600 });
        await rename(temporary, plan.path);
      } finally { await unlink(temporary).catch(error => { if (error.code !== 'ENOENT') throw error; }); }
    }
  }
  return plans.map(({ path, changed }) => ({ path, changed, dryRun }));
}
