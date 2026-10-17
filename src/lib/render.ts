import path from 'node:path';
import { stringify as yaml } from 'yaml';
import { stringify as toml } from 'smol-toml';
import { isRecord, type Data, type DataMap, type FieldBinding, type Harness, type Projection, type Selection, type EntityPackage } from '../types.js';
import { dataMap, mcpConfig, relativePath } from './validation.js';
import { mapMarkdownLinks } from './references.js';
import { instructionsFor, type MCPDefinition } from '../definitions/index.js';

const expand = (template: string, name: string): string => relativePath(template.replaceAll('{name}', name));

function field(entity: EntityPackage, binding: FieldBinding, body: string): Data | undefined {
  const definition = entity.definition;
  const reference = typeof binding === 'string' ? binding : binding.source;
  let value: Data | undefined;
  switch (reference) {
    case 'body': value = body; break;
    case 'skills': value = entity.dependencies.filter(id => id.startsWith('skill:')).map(id => id.slice(6)); break;
    case 'paths': value = definition.kind === 'rule' && definition.activation.mode === 'paths' ? definition.activation.paths : undefined; break;
    default: {
      let current: Data | undefined = dataMap(definition, entity.id);
      for (const key of reference.split('.')) current = isRecord(current) && Object.hasOwn(current, key) ? current[key] as Data : undefined;
      value = current;
    }
  }
  if (value === undefined || typeof binding === 'string' || !binding.transform) return value;
  if (binding.transform === 'not') {
    if (typeof value !== 'boolean') throw new Error(`Expected boolean for ${reference}`);
    return !value;
  }
  if (value !== null && typeof value === 'object') throw new Error(`Cannot stringify structured field ${reference}`);
  return String(value);
}

function nativeFields(entity: EntityPackage, mappings: Record<string, FieldBinding>, body: string, defaults: DataMap = {}): DataMap {
  const result = structuredClone(defaults);
  for (const [target, binding] of Object.entries(mappings)) {
    const value = field(entity, binding, body);
    if (value === undefined) continue;
    const keys = target.split('.');
    if (keys.some(key => !key || ['__proto__', 'constructor', 'prototype'].includes(key))) throw new Error(`Unsafe native field: ${target}`);
    let object = result;
    for (const key of keys.slice(0, -1)) {
      if (object[key] === undefined) object[key] = {};
      object = dataMap(object[key], target);
    }
    object[keys.at(-1)!] = value;
  }
  return result;
}

function env(value: string): string {
  if (/\$\{[^}]*[:-]/.test(value)) throw new Error('OpenCode cannot represent environment placeholder defaults');
  return value.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g, '{env:$1}');
}

function renderMcp(definition: MCPDefinition, id: string, harness: Harness, resolve: (value: string) => string, notes: string[]): DataMap {
  const config = mcpConfig(definition.transport, id);
  const local = typeof config.command === 'string';
  const dialect = harness.mcp.dialect;
  if (config.type === 'sse' && dialect !== 'standard') throw new Error(`${id}: ${harness.name} cannot represent SSE transport`);
  const strings = (value: Data | undefined): Record<string, string> => Object.fromEntries(
    Object.entries(dataMap(value ?? {}, id)).map(([key, entry]) => [key, resolve(String(entry))]),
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
      else if (/\$\{/.test(value)) throw new Error(`${id}: Codex cannot alias/interpolate env ${key}; use \${${key}} or a literal`);
      else literals[key] = value;
    }
    const literalHeaders: DataMap = {};
    const envHeaders: DataMap = {};
    for (const [key, value] of Object.entries(headers)) {
      const match = /^\$\{([A-Za-z_][A-Za-z0-9_]*)\}$/.exec(value);
      if (match) envHeaders[key] = match[1];
      else if (/\$\{/.test(value)) throw new Error(`${id}: Codex cannot interpolate header ${key}`);
      else literalHeaders[key] = value;
    }
    if (/\$\{/.test(resolve(String(local ? config.command : config.url)))) throw new Error(`${id}: Codex cannot interpolate ${local ? 'executable' : 'URL'}; supply a literal`);
    if (args.some(arg => /\$\{/.test(arg))) notes.push(`${id}: Codex passes placeholders in arguments literally; supply literal arguments or a server that reads its environment.`);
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

function entryTarget(entity: EntityPackage, harness: Harness): string {
  if (entity.definition.kind === 'mcp') return harness.mcp.path;
  if (entity.definition.kind === 'plugin') return `${expand(harness.plugin.resourcePath, entity.definition.name)}/PLUGIN.yaml`;
  const transform = harness.transforms[entity.definition.kind];
  const template = entity.definition.kind === 'rule' && entity.definition.activation.mode === 'on-demand' ? transform.onDemandPath : transform.path;
  if (!template) throw new Error(`${harness.name}: profile cannot represent on-demand rules`);
  return expand(template, entity.definition.name);
}

function resourceTarget(entity: EntityPackage, harness: Harness): string | undefined {
  const kind = entity.definition.kind;
  const template = kind === 'mcp' ? harness.mcp.resourcePath : kind === 'plugin' ? harness.plugin.resourcePath : harness.transforms[kind].resourcePath;
  return template ? expand(template, entity.definition.name) : undefined;
}

/** Pure transformation: all bytes come from an immutable, validated collection snapshot. */
export function render(selection: Selection, harness: Harness, destination: string): Projection {
  const projection: Projection = { files: [], configs: [], notes: [] };
  const paths = new Map<string, string>();
  const entrypoints = new Map<string, string>();
  for (const entity of selection.items) {
    const target = entryTarget(entity, harness);
    if (!['mcp', 'plugin'].includes(entity.definition.kind)) entrypoints.set(entity.id, target);
    paths.set(entity.entryPath, target);
    const resourceRoot = resourceTarget(entity, harness);
    if (resourceRoot) paths.set(entity.resourceBase, resourceRoot);
    for (const resource of entity.resources) {
      if (!resourceRoot) throw new Error(`${entity.id}: profile lacks resourcePath`);
      const sourcePath = `${entity.resourceBase}/${resource.path}`;
      const outputPath = `${resourceRoot}/${resource.path}`;
      paths.set(sourcePath, outputPath);
      let sourceDirectory = path.posix.dirname(sourcePath);
      let outputDirectory = path.posix.dirname(outputPath);
      while (sourceDirectory.startsWith(`${entity.resourceBase}/`)) {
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
  for (const entity of [...selection.items].sort((a, b) => a.id.localeCompare(b.id))) {
    const canonical = relativePath(harness.canonicalPath.replaceAll('{kind}', entity.definition.kind).replaceAll('{name}', entity.definition.name));
    // These derivative copies are byte-identical across harnesses; the source remains canonical.
    addFile(canonical, Buffer.from(yaml(entity.definition, { lineWidth: 0, blockQuote: 'literal' })));
    for (const reference of harness.advisoryFields[entity.definition.kind]) {
      if (field(entity, reference, '') !== undefined) projection.notes.push(`${entity.id}: ${reference} is preserved in the canonical contract${['mcp', 'plugin'].includes(entity.definition.kind) ? '' : ' and instructions'}; this profile does not enforce it natively.`);
    }
    const resourceRoot = resourceTarget(entity, harness);
    const rewrite = (body: string, sourceFile: string, targetFile: string): string => mapMarkdownLinks(body, reference => {
      if (/^(?:[a-z][a-z0-9+.-]*:|#|\/)/i.test(reference)) return reference;
      const suffix = /[?#].*$/.exec(reference)?.[0] ?? '';
      const clean = decodeURIComponent(reference.slice(0, reference.length - suffix.length));
      const logical = path.posix.normalize(path.posix.join(path.posix.dirname(sourceFile), clean));
      const mapped = paths.get(logical);
      if (!mapped) throw new Error(`${entity.id}: unresolved resource link ${reference}`);
      return `${path.posix.relative(path.posix.dirname(targetFile), mapped)}${suffix}`;
    });
    for (const resource of entity.resources) {
      if (!resourceRoot) throw new Error(`${entity.id}: missing resource path`);
      const target = `${resourceRoot}/${resource.path}`;
      addFile(target, resource.path.endsWith('.md') ? Buffer.from(rewrite(resource.bytes.toString('utf8'), `${entity.resourceBase}/${resource.path}`, target)) : resource.bytes, resource.executable);
    }
    if (entity.definition.kind === 'plugin') {
      projection.notes.push(`${entity.id}: installed as a portable dependency bundle; native plugin hooks and runtime code are not executed.`);
      addFile(entryTarget(entity, harness), Buffer.from(yaml(entity.definition, { lineWidth: 0 })));
      continue;
    }
    if (entity.definition.kind === 'mcp') {
      servers[entity.definition.name] = renderMcp(entity.definition, entity.id, harness, resolveHome, projection.notes);
      continue;
    }
    const transform = harness.transforms[entity.definition.kind];
    const target = entryTarget(entity, harness);
    const sourceEntry = entity.entryPath;
    let body = rewrite(instructionsFor(entity.definition).trim(), sourceEntry, target);
    const contract = { ...dataMap(entity.definition, entity.id) };
    delete contract.instructions; delete contract.prompt;
    body += `\n\n## Canonical definition contract\n\n\`\`\`yaml\n${yaml(contract, { lineWidth: 0, blockQuote: 'literal' })}\`\`\`\n`;
    const related = entity.dependencies.filter(id => entrypoints.has(id)).map(id => {
      const dependency = entrypoints.get(id)!;
      return `- ${id}: [instructions](<${path.posix.relative(path.posix.dirname(target), dependency)}>)`;
    });
    if (related.length) body += `\n\nRequired instructions:\n${related.join('\n')}`;
    if (entity.definition.kind === 'agent' && entity.definition.capabilities.length) {
      body += `\n\nRequired capabilities: ${entity.definition.capabilities.join(', ')}.`;
      projection.notes.push(`${entity.id}: capability names remain in instructions; no native permission policy is inferred.`);
    }
    if (entity.definition.kind === 'rule' && entity.definition.activation.mode === 'paths' && harness.name !== 'claude-code') {
      throw new Error(`${entity.id}: ${harness.name} cannot preserve path-scoped rules`);
    }
    if (transform.aggregate && !(entity.definition.kind === 'rule' && entity.definition.activation.mode === 'on-demand')) {
      const blocks = aggregated.get(target) ?? [];
      blocks.push(`## ${entity.definition.name}\n\n${body}\n`);
      aggregated.set(target, blocks);
    } else {
      const front = nativeFields(entity, transform.fields, body, transform.defaults);
      const content = transform.encoding === 'toml' ? toml(front) : transform.encoding === 'markdown' ?
        `${Object.keys(front).length ? `---\n${yaml(front, { lineWidth: 0 })}---\n` : ''}${body}\n` : `${body}\n`;
      addFile(target, Buffer.from(content));
    }
    for (const companion of transform.companions ?? []) {
      const content = nativeFields(entity, companion.fields, body);
      if (Object.keys(content).length) addFile(expand(companion.path, entity.definition.name), Buffer.from(yaml(content, { lineWidth: 0 })));
    }
  }
  for (const [target, blocks] of aggregated) addFile(target, Buffer.from(blocks.join('\n')));
  if (Object.keys(servers).length) {
    if (occupied.has(harness.mcp.path)) throw new Error(`Harness config collision: ${harness.mcp.path}`);
    projection.configs.push({ path: harness.mcp.path, alternatePaths: harness.mcp.alternatePaths, format: harness.mcp.format, section: harness.mcp.section, entries: servers });
  }
  projection.files.sort((a, b) => a.path.localeCompare(b.path));
  return projection;
}
