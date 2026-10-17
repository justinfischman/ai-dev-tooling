import path from 'node:path';
import { stringify as yaml } from 'yaml';
import { stringify as toml } from 'smol-toml';
import { type Data, type DataMap, type Harness, type Projection, type Selection, type Tool } from '../types.js';
import { dataMap, mcpConfig, relativePath } from './validation.js';
import { mapMarkdownLinks } from './references.js';

const expand = (template: string, name: string): string => relativePath(template.replaceAll('{name}', name));

function field(tool: Tool, reference: string, body: string): Data | undefined {
  if (reference === 'body') return body;
  if (reference === 'name') return tool.name;
  if (reference === 'description') return tool.description;
  return tool.metadata[reference.slice('metadata.'.length)];
}

function env(value: string): string {
  if (/\$\{[^}]*[:-]/.test(value)) throw new Error('OpenCode cannot represent environment placeholder defaults');
  return value.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g, '{env:$1}');
}

function renderMcp(tool: Tool, harness: Harness, resolve: (value: string) => string, notes: string[]): DataMap {
  const config = mcpConfig(tool.metadata.config, tool.id);
  const local = typeof config.command === 'string';
  const dialect = harness.mcp.dialect;
  if (config.type === 'sse' && dialect !== 'standard') throw new Error(`${tool.id}: ${harness.name} cannot represent SSE transport`);
  const strings = (value: Data | undefined): Record<string, string> => Object.fromEntries(
    Object.entries(dataMap(value ?? {}, tool.id)).map(([key, entry]) => [key, resolve(String(entry))]),
  );
  const args = (config.args as string[] | undefined)?.map(resolve) ?? [];
  const environment = strings(config.env);
  const headers = strings(config.headers);
  if (dialect === 'opencode') {
    return local ? {
      type: 'local', command: [resolve(String(config.command)), ...args].map(env),
      ...(config.env ? { environment: Object.fromEntries(Object.entries(environment).map(([key, value]) => [key, env(value)])) } : {}),
    } : {
      type: 'remote', url: env(resolve(String(config.url))),
      ...(config.headers ? { headers: Object.fromEntries(Object.entries(headers).map(([key, value]) => [key, env(value)])) } : {}),
    };
  }
  if (dialect === 'codex') {
    // Codex supports environment forwarding by name, not shell interpolation.
    const literals: DataMap = {};
    const forwarded: string[] = [];
    for (const [key, value] of Object.entries(environment)) {
      if (value === `\${${key}}`) forwarded.push(key);
      else if (/\$\{/.test(value)) throw new Error(`${tool.id}: Codex cannot alias/interpolate env ${key}; use \${${key}} or a literal`);
      else literals[key] = value;
    }
    const literalHeaders: DataMap = {};
    const envHeaders: DataMap = {};
    for (const [key, value] of Object.entries(headers)) {
      const match = /^\$\{([A-Za-z_][A-Za-z0-9_]*)\}$/.exec(value);
      if (match) envHeaders[key] = match[1];
      else if (/\$\{/.test(value)) throw new Error(`${tool.id}: Codex cannot interpolate header ${key}`);
      else literalHeaders[key] = value;
    }
    if (args.some(arg => /\$\{/.test(arg))) notes.push(`${tool.id}: Codex passes placeholders in arguments literally; supply literal arguments or a server that reads its environment.`);
    return local ? {
      command: resolve(String(config.command)), ...(args.length ? { args } : {}),
      ...(Object.keys(literals).length ? { env: literals } : {}), ...(forwarded.length ? { env_vars: forwarded } : {}),
    } : {
      url: resolve(String(config.url)),
      ...(Object.keys(literalHeaders).length ? { http_headers: literalHeaders } : {}),
      ...(Object.keys(envHeaders).length ? { env_http_headers: envHeaders } : {}),
    };
  }
  return local ? { command: resolve(String(config.command)), ...(config.args ? { args } : {}), ...(config.env ? { env: environment } : {}) } :
    { type: config.type === 'sse' ? 'sse' : 'http', url: resolve(String(config.url)), ...(config.headers ? { headers } : {}) };
}

/** Pure transformation: all bytes come from an immutable, validated collection snapshot. */
export function render(selection: Selection, harness: Harness, destination: string): Projection {
  const projection: Projection = { files: [], configs: [], notes: [] };
  const paths = new Map<string, string>();
  const entrypoints = new Map<string, string>();
  for (const tool of selection.items) {
    if (tool.kind === 'mcp' || tool.kind === 'plugin') continue;
    const transform = harness.transforms[tool.kind];
    const target = expand(transform.path, tool.name);
    entrypoints.set(tool.id, target);
    paths.set(tool.entryPath, target);
    if (transform.resourcePath) paths.set(tool.resourceBase, expand(transform.resourcePath, tool.name));
    for (const resource of tool.resources) {
      if (!transform.resourcePath) throw new Error(`${tool.id}: profile lacks resourcePath`);
      const sourcePath = `${tool.resourceBase}/${resource.path}`;
      const outputPath = `${expand(transform.resourcePath, tool.name)}/${resource.path}`;
      paths.set(sourcePath, outputPath);
      let sourceDirectory = path.posix.dirname(sourcePath);
      let outputDirectory = path.posix.dirname(outputPath);
      while (sourceDirectory.startsWith(`${tool.resourceBase}/`)) {
        paths.set(sourceDirectory, outputDirectory);
        sourceDirectory = path.posix.dirname(sourceDirectory);
        outputDirectory = path.posix.dirname(outputDirectory);
      }
    }
  }
  const resolveHome = (value: string): string => value.replace(/\$\{AI_DEV_TOOLING_HOME\}\/([^\s"']+)/g, (_match, reference: string) => {
    const target = paths.get(reference);
    if (!target) throw new Error(`Unresolved installer resource: ${reference}`);
    return path.resolve(destination, target);
  }).replaceAll('${AI_DEV_TOOLING_HOME}', path.resolve(destination));
  const occupied = new Set<string>();
  const aggregated = new Map<string, string[]>();
  const servers: DataMap = {};
  const addFile = (target: string, bytes: Buffer, executable = false): void => {
    relativePath(target);
    if (target.startsWith('.ai-dev-tooling/')) throw new Error('Harness output overlaps installer metadata');
    if (occupied.has(target)) throw new Error(`Harness output collision: ${target}`);
    occupied.add(target);
    projection.files.push({ path: target, bytes, executable });
  };
  for (const tool of [...selection.items].sort((a, b) => a.id.localeCompare(b.id))) {
    if (tool.kind === 'plugin') {
      projection.notes.push(`${tool.id}: installed as a portable dependency bundle; native plugin hooks and runtime code are not executed.`);
      continue;
    }
    if (tool.kind === 'mcp') {
      servers[tool.name] = renderMcp(tool, harness, resolveHome, projection.notes);
      continue;
    }
    const transform = harness.transforms[tool.kind];
    const target = expand(transform.path, tool.name);
    const resourceRoot = transform.resourcePath ? expand(transform.resourcePath, tool.name) : undefined;
    const sourceBase = tool.resourceBase;
    const sourceEntry = tool.entryPath;
    const rewrite = (body: string, sourceFile: string, targetFile: string): string => {
      const link = (reference: string): string => {
        if (/^(?:[a-z][a-z0-9+.-]*:|#|\/)/i.test(reference)) return reference;
        const suffix = /[?#].*$/.exec(reference)?.[0] ?? '';
        const clean = decodeURIComponent(reference.slice(0, reference.length - suffix.length));
        const logical = path.posix.normalize(path.posix.join(path.posix.dirname(sourceFile), clean));
        const mapped = paths.get(logical);
        if (!mapped) throw new Error(`${tool.id}: unresolved resource link ${reference}`);
        return `${path.posix.relative(path.posix.dirname(targetFile), mapped)}${suffix}`;
      };
      return mapMarkdownLinks(body, link);
    };
    let body = rewrite(tool.body.trim(), sourceEntry, target);
    const related = tool.dependencies.filter(id => entrypoints.has(id)).map(id => {
      const dependency = entrypoints.get(id)!;
      return `- ${id}: [instructions](<${path.posix.relative(path.posix.dirname(target), dependency)}>)`;
    });
    if (related.length) body += `\n\nRequired instructions:\n${related.join('\n')}`;
    if (Array.isArray(tool.metadata.rules)) for (const rule of tool.metadata.rules) {
      if (typeof rule === 'string' && /\s/.test(rule)) body += `\n\n${rule}`;
      else if (rule && typeof rule === 'object' && !Array.isArray(rule) && typeof rule.inline === 'string') body += `\n\n${rule.inline}`;
    }
    if (Array.isArray(tool.metadata.tools) && tool.metadata.tools.length) {
      body += `\n\nRequired tool capabilities: ${tool.metadata.tools.join(', ')}.`;
      projection.notes.push(`${tool.id}: tool capability names remain in instructions; no native permission policy is inferred.`);
    }
    if (tool.kind === 'rule' && tool.metadata.paths && harness.name !== 'claude-code') {
      throw new Error(`${tool.id}: ${harness.name} cannot preserve path-scoped rules`);
    }
    if (transform.aggregate) {
      const blocks = aggregated.get(target) ?? [];
      blocks.push(`## ${tool.name}\n\n${body}\n`);
      aggregated.set(target, blocks);
    } else {
      const front: DataMap = { ...transform.defaults };
      for (const [key, reference] of Object.entries(transform.fields)) {
        const value = field(tool, reference, body);
        if (value !== undefined) front[key] = value;
      }
      const content = transform.encoding === 'toml' ? toml(front) : transform.encoding === 'markdown' ?
        `${Object.keys(front).length ? `---\n${yaml(front, { lineWidth: 0 })}---\n` : ''}${body}\n` : `${body}\n`;
      addFile(target, Buffer.from(content));
    }
    for (const resource of tool.resources) {
      if (!resourceRoot) throw new Error(`${tool.id}: missing resource path`);
      const resourceTarget = `${resourceRoot}/${resource.path}`;
      const bytes = resource.path.endsWith('.md') ? Buffer.from(rewrite(resource.bytes.toString('utf8'), `${sourceBase}/${resource.path}`, resourceTarget)) : resource.bytes;
      addFile(resourceTarget, bytes, resource.executable);
    }
  }
  for (const [target, blocks] of aggregated) addFile(target, Buffer.from(blocks.join('\n')));
  if (Object.keys(servers).length) {
    if (occupied.has(harness.mcp.path)) throw new Error(`Harness config collision: ${harness.mcp.path}`);
    projection.configs.push({ path: harness.mcp.path, format: harness.mcp.format, section: harness.mcp.section, entries: servers });
  }
  projection.files.sort((a, b) => a.path.localeCompare(b.path));
  return projection;
}
