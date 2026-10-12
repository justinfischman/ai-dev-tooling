import {isErrno, type ItemId, type ItemKind, type JsonObject, type Metadata} from '../types.js';
import type {OwnedItem} from './state.js';
import {validateServer} from './mcp.js';
export type Client = 'opencode' | 'claude-code' | 'codex' | 'chatgpt-desktop' | 'claude-desktop';
export interface ClientCapabilities {skills?: string; agents?: string; config: string | null; rules?: string; manualSkills?: boolean}
export interface ProjectableItem extends OwnedItem {metadata?: Metadata; config?: JsonObject}
export type ConfigFormat = 'json' | 'jsonc' | 'toml';
export type ConfigSection = 'mcp' | 'mcp.servers' | 'mcp_servers' | 'mcpServers';
/** Historical flat OpenCode ledgers retain `mcp`; new projections use the V2 path. */
export function configSectionPath(section: ConfigSection): string[] { return section === 'mcp.servers' ? ['mcp','servers'] : [section]; }
export interface ProjectedConfig {path: string; format: ConfigFormat; section: ConfigSection; entries: Record<string, JsonObject>}
export interface ClientProjection {files: {path: string; content: string | Buffer}[]; links: {path: string; target: string}[]; configs: ProjectedConfig[]; instructions: {path: string; body: string}[]; manual: string[]; warnings: string[]}
export interface ProjectionOptions {client: Client; universalHome: string; userHome: string; catalog: {items: Map<ItemId, ProjectableItem>}; selection: (ItemId | ProjectableItem)[]; platform?: string; appData?: string}
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { stringify as yamlStringify } from 'yaml';
import { stringify as tomlStringify } from 'smol-toml';
import { zipSync } from 'fflate';
import { parseMarkdown } from './formats.js';

export const CLIENTS: readonly Client[] = ['opencode', 'claude-code', 'codex', 'chatgpt-desktop', 'claude-desktop'];
const codexClient = (client: Client): boolean => ['codex','chatgpt-desktop'].includes(client);
export function clientCapabilities(client: Client, {userHome, platform = process.platform, appData}: {userHome: string; platform?: string; appData?: string}): ClientCapabilities {
  if (!CLIENTS.includes(client)) throw new Error(`Unknown client ${client}`);
  if (!userHome) throw new Error('Client projection requires userHome');
  const shared = path.join(userHome,'.agents','skills');
  if (client === 'opencode') return {skills:shared,agents:path.join(userHome,'.config/opencode/agents'),config:path.join(userHome,'.config/opencode/opencode.json'),rules:path.join(userHome,'.config/opencode/AGENTS.md')};
  if (client === 'claude-code') return {skills:path.join(userHome,'.claude/skills'),agents:path.join(userHome,'.claude/agents'),config:path.join(userHome,'.claude.json'),rules:path.join(userHome,'.claude/rules')};
  if (codexClient(client)) return {skills:shared,agents:path.join(userHome,'.codex/agents'),config:path.join(userHome,'.codex/config.toml'),rules:path.join(userHome,'.codex/AGENTS.md')};
  return {manualSkills:true,config:platform === 'darwin' ? path.join(userHome,'Library/Application Support/Claude/claude_desktop_config.json') : platform === 'win32' ? path.join(appData ?? path.join(userHome,'AppData/Roaming'),'Claude/claude_desktop_config.json') : null};
}
function envReferences(value: string): string { if (/\$\{[^}]+[:-][^}]*\}/.test(value)) throw new Error('OpenCode does not support environment placeholder defaults'); return value.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g,'{env:$1}'); }
export function renderMcp(client: Client, name: string, input: unknown): JsonObject | null {
  const config = validateServer(input);
  const local = typeof config.command === 'string';
  if (client === 'claude-desktop' && !local) return null;
  if ((codexClient(client) || client === 'opencode') && config.type === 'sse') throw new Error(`${client}: MCP ${name} uses unsupported SSE transport`);
  if (client === 'opencode') return local ? {type:'local',command:[config.command as string,...(config.args as string[] ?? [])].map(envReferences),...(config.env ? {environment:Object.fromEntries(Object.entries(config.env as Record<string, string>).map(([k,v])=>[k,envReferences(v)]))} : {})} : {type:'remote',url:envReferences(config.url as string),...(config.headers ? {headers:Object.fromEntries(Object.entries(config.headers as Record<string, string>).map(([k,v])=>[k,envReferences(v)]))} : {})};
  if (codexClient(client)) return local ? {command:config.command,...(config.args ? {args:config.args}:{}),...(config.env ? {env:config.env}:{})} : {url:config.url,...(config.headers ? {http_headers:config.headers}:{})};
  return {...config,...(!local && client === 'claude-code' ? {type:config.type === 'sse' ? 'sse':'http'}:{})};
}
/** Resolve the installer-owned placeholder without expanding client environment variables. */
function resolveMcpHome(input: unknown, universalHome: string): JsonObject {
  const config = validateServer(input);
  const home = path.resolve(universalHome);
  if (home.includes('${AI_DEV_TOOLING_HOME}')) throw new Error('Universal home contains the reserved MCP placeholder');
  const resolve = (value: string): string => value.replaceAll('${AI_DEV_TOOLING_HOME}', home);
  const resolved: JsonObject = {
    ...config,
    ...(typeof config.command === 'string' ? {command:resolve(config.command)} : {}),
    ...(config.args ? {args:(config.args as string[]).map(resolve)} : {}),
    ...(config.env ? {env:Object.fromEntries(Object.entries(config.env as Record<string, string>).map(([key,value])=>[key,resolve(value)]))} : {}),
  };
  if (JSON.stringify(resolved).includes('${AI_DEV_TOOLING_HOME}')) throw new Error('Reserved MCP placeholder is only supported in command, args, and env values');
  return resolved;
}
function rewriteLinks(body: string, entrypoint: string): string {
  return body.replace(/(!?\[[^\]]*\]\()([^\s)]+)(\))/g,(match: string,start: string,target: string,end: string)=> /^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(target) ? match : `${start}<${path.resolve(path.dirname(entrypoint),decodeURIComponent(target))}>${end}`);
}
async function entry(item: ProjectableItem, universalHome: string) {
  const relative = item.kind === 'agent' ? `agents/${item.name}.md` : `${item.kind}s/${item.name}/SKILL.md`;
  const entrypoint = path.join(universalHome,relative);
  const parsed = parseMarkdown(await readFile(entrypoint,'utf8'),item.kind === 'mcp' ? (() => {throw new Error('MCP has no Markdown entrypoint');})() : item.kind,item.name,entrypoint);
  return {entrypoint,metadata:parsed.metadata,body:rewriteLinks(parsed.body,entrypoint)};
}
export async function renderAgent(client: Client,item: ProjectableItem,universalHome: string): Promise<string> {
  const {metadata,body} = await entry(item,universalHome);
  const context: string[] = [];
  for (const kind of ['skills','agents'] as const) for (const name of metadata[kind] ?? []) context.push(`${kind.slice(0,-1)} ${name}: ${path.join(universalHome,kind,kind === 'agents' ? `${name}.md` : `${name}/SKILL.md`)}`);
  for (const rule of metadata.rules ?? []) context.push(typeof rule === 'string' && !/\s/.test(rule) ? `Rule ${rule}: ${path.join(universalHome,'rules',rule,'SKILL.md')}` : typeof rule === 'string' ? rule : rule.inline);
  for (const server of metadata.mcp ?? []) context.push(`MCP dependency ${server}: ${path.join(universalHome,'mcp.json')} (configuration only; verify live availability).`);
  if (metadata.tools?.length) context.push(`Allowed capabilities requested by this role: ${metadata.tools.join(', ')}. Qualified selectors name the configured MCP server and its local tool; unqualified selectors name portable client operations. Bind them to exact advertised identifiers, schemas, and execution wrappers before calling. An equivalent advertised operation is permitted only within the same purpose, scope, and read/write limits; discovery never widens authority. These are instruction restrictions, not client-enforced permissions.`);
  for (const key of ['tool_requirements','inputs','outputs','resources','permissions'] as const) if (metadata[key] !== undefined) context.push(`${key}:\n${yamlStringify(metadata[key]).trim()}`);
  const instructions = `${body.trim()}${context.length ? `\n\nDependencies and capabilities:\n${context.map(x=>`- ${x}`).join('\n')}`:''}\n`;
  if (codexClient(client)) return tomlStringify({name:item.name,description:metadata.description,developer_instructions:instructions});
  // Desktop exports have no native agent loader: retain the full canonical contract.
  const native: JsonObject = client === 'claude-desktop' ? {...metadata} : {name:item.name,description:metadata.description};
  // Canonical tool selectors require runtime binding, not guessed native permissions.
  if (client === 'opencode') {
    native.mode = 'subagent';
    native.permissions = {
      '*': 'deny',
      read: 'allow',
      glob: 'allow',
      write: 'allow',
      shell: 'allow',
      ...Object.fromEntries((metadata.tools ?? []).map(t => [t, 'allow'])),
      ...Object.fromEntries((metadata.mcp ?? []).flatMap(s => [[s, 'allow'], [`${s}.*`, 'allow']]))
    };
  }
  return `---\n${yamlStringify(native)}---\n${instructions}`;
}
export async function buildClientProjection({client,universalHome,userHome,catalog,selection,platform = process.platform, appData}: ProjectionOptions): Promise<ClientProjection> {
  const capabilities = clientCapabilities(client,{userHome,platform,appData});
  const items = selection.map(item=>typeof item === 'string' ? catalog.items.get(item):item);
  if (items.some(item=>!item)) throw new Error('Unknown projection selection');
  const projection: ClientProjection = {files:[],links:[],configs:[],instructions:[],manual:[],warnings:[]};
  const generatedRoot = path.join(universalHome,'clients',client);
  const rules: string[] = [];
  const servers: Record<string, JsonObject> = {};
  for (const item of items) {
    if (!item) throw new Error('Unknown projection selection');
    if (item.kind === 'skill') {
      if (capabilities.manualSkills) {
        const archive: Record<string, Uint8Array> = {};
        for (const file of item.files) archive[`${item.name}/${file.relativePath.split('/').slice(2).join('/')}`] = new Uint8Array(await readFile(path.join(universalHome,file.relativePath)));
        const archivePath = path.join(generatedRoot,'exports',`${item.name}.zip`);
        projection.files.push({path:archivePath,content:Buffer.from(zipSync(archive))});
        projection.manual.push(`Upload ${archivePath} through Claude Customize > Skills > + > + Create skill > Upload a skill; this does not activate the skill automatically.`);
      } else {
        const target = path.join(universalHome,'skills',item.name);
        const destination = path.join(capabilities.skills!,item.name);
        if (target !== destination) projection.links.push({path:destination,target});
      }
    } else if (item.kind === 'agent') {
      if (!capabilities.agents) {
        const exportPath = path.join(generatedRoot,'exports',`${item.name}.md`);
        projection.files.push({path:exportPath,content:await renderAgent(client,item,universalHome)});
        projection.manual.push(`Agent ${item.name} exported to ${exportPath}; Claude desktop has no documented local agent discovery.`);
      } else {
        const extension = codexClient(client) ? 'toml':'md';
        const generated = path.join(generatedRoot,'agents',`${item.name}.${extension}`);
        projection.files.push({path:generated,content:await renderAgent(client,item,universalHome)});
        projection.links.push({path:path.join(capabilities.agents,`${item.name}.${extension}`),target:generated});
        if ((await entry(item,universalHome)).metadata.tools?.length) projection.warnings.push(`${item.id}: canonical tools are described in instructions; native tool permission restrictions require client-specific configuration.`);
      }
    } else if (item.kind === 'rule') {
      const {body} = await entry(item,universalHome);
      if (client === 'claude-code') {
        const generated = path.join(generatedRoot,'rules',`${item.name}.md`);
        projection.files.push({path:generated,content:body});
        projection.links.push({path:path.join(capabilities.rules!,`${item.name}.md`),target:generated});
      } else if (capabilities.rules) rules.push(`## ${item.name}\n\n${body.trim()}`);
      else {
        const exportPath = path.join(generatedRoot,'exports',`rule-${item.name}.md`);
        projection.files.push({path:exportPath,content:body});
        projection.manual.push(`Rule ${item.name} exported to ${exportPath}; add it manually to project instructions.`);
      }
    } else if (item.kind === 'mcp') {
      const rendered = renderMcp(client,item.name,resolveMcpHome(item.config,universalHome));
      if (rendered && /\$\{[^}]+\}/.test(JSON.stringify(rendered)) && (codexClient(client) || client === 'claude-desktop')) {
        const guidance = codexClient(client) ? 'Use native env_vars, env_http_headers, or bearer_token_env_var as appropriate.' : 'Use the server process inherited environment or configure the required values manually.';
        projection.warnings.push(`${item.id}: ${client} preserves ordinary environment placeholders literally; automatic interpolation is not configured. ${guidance}`);
      }
      if (rendered && capabilities.config) servers[item.name] = rendered;
      else projection.manual.push(`MCP ${item.name} requires manual client setup (${rendered ? 'unsupported operating system':'remote connector UI'}).`);
    }
  }
  if (Object.keys(servers).length) projection.configs.push({path:capabilities.config!,format:codexClient(client)?'toml':'json',section:client === 'opencode' ? 'mcp.servers':codexClient(client)?'mcp_servers':'mcpServers',entries:servers});
  if (rules.length && codexClient(client)) {
    try { await readFile(path.join(userHome,'.codex/AGENTS.override.md')); projection.warnings.push('Codex AGENTS.override.md takes precedence over the connected global rules; review the override to activate them.'); } catch (error) { if (!isErrno(error,'ENOENT')) throw error; }
  }
  if (rules.length) projection.instructions.push({path:capabilities.rules!,body:rules.join('\n\n')+'\n'});
  return projection;
}
