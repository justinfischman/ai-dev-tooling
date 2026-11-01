import { agentTools } from './capabilities.js';
import path from 'node:path';
import { stringify as yaml } from 'yaml';
import { stringify as toml } from 'smol-toml';
import { type DataMap, type FileTransform, type Harness, type Kind, type Projection, type Selection, type EntityPackage } from '../types.js';
import { dataMap, relativePath } from './validation.js';
import type { RuleSection } from './instruction-block.js';
import { mapMarkdownLinks } from './references.js';
import { HarnessFile } from '../models/harness-file.js';
import { instructionsFor } from '../definitions/index.js';
import { createProjectorRegistry, type OutputSink, type ProjectionContext, type ProjectorRegistry } from '../hooks/index.js';

const expand = (template: string, name: string): string => relativePath(template.replaceAll('{name}', name));

/** The `transforms` entry of a kind, or undefined for kinds that render through their own profile block or a projector. */
const transformOf = (kind: Kind, harness: Harness): FileTransform | undefined => (harness.transforms as Partial<Record<Kind, FileTransform>>)[kind];

function entryTarget(entity: EntityPackage, harness: Harness): string {
  if (entity.definition.kind === 'mcp') return harness.mcp.path;
  if (entity.definition.kind === 'plugin') return `${expand(harness.plugin.resourcePath, entity.definition.name)}/PLUGIN.yaml`;
  const transform = transformOf(entity.definition.kind, harness);
  if (!transform) throw new Error(`${entity.id}: profile has no transform for ${entity.definition.kind}`);
  const template = entity.definition.kind === 'rule' && entity.definition.activation.mode === 'on-demand' ? transform.onDemandPath : transform.path;
  if (!template) throw new Error(`${harness.name}: profile cannot represent on-demand rules`);
  return expand(template, entity.definition.name);
}

function resourceTarget(entity: EntityPackage, harness: Harness, projectors: ProjectorRegistry): string | undefined {
  const kind = entity.definition.kind;
  const projector = projectors.find(kind);
  const template = projector ? projector.resourceTemplate({ hookProfile: harness.hookProfile, harnessName: harness.name }) : kind === 'mcp' ? harness.mcp.resourcePath : kind === 'plugin' ? harness.plugin.resourcePath : transformOf(kind, harness)?.resourcePath;
  return template ? expand(template, entity.definition.name) : undefined;
}

/** Longest matching source path relocates a file or a whole directory subtree. */
function resourceEntryTarget(entity: EntityPackage, harness: Harness, projectors: ProjectorRegistry, source: string): string {
  const mappings = transformOf(entity.definition.kind, harness)?.resourceMappings ?? {};
  const prefix = Object.keys(mappings).sort((a, b) => b.length - a.length).find(prefix => source === prefix || source.startsWith(`${prefix}/`));
  if (prefix) return relativePath(`${expand(mappings[prefix], entity.definition.name)}${source.slice(prefix.length)}`);
  const root = resourceTarget(entity, harness, projectors);
  if (!root) throw new Error(`${entity.id}: profile lacks resourcePath`);
  return relativePath(`${root}/${source}`);
}

/** Pure transformation: all bytes come from an immutable, validated collection snapshot. */
export function render(selection: Selection, harness: Harness, destination: string, projectors: ProjectorRegistry = createProjectorRegistry()): Projection {
  const projection: Projection = { directories: [], files: [], configs: [], notes: [] };
  const paths = new Map<string, string>();
  const entrypoints = new Map<string, string>();
  for (const entity of selection.items) {
    // A kind with a projector has no entry file; it only relocates its resources, and only when the profile has a root for them.
    const projected = projectors.find(entity.definition.kind) !== undefined;
    if (!projected) {
      const target = entryTarget(entity, harness);
      if (!['mcp', 'plugin'].includes(entity.definition.kind)) entrypoints.set(entity.id, target);
      paths.set(entity.entryPath, target);
    }
    const resourceRoot = resourceTarget(entity, harness, projectors);
    if (!resourceRoot && projected) continue;
    if (resourceRoot) {
      paths.set(entity.resourceBase, resourceRoot);
      for (const directory of entity.directories) {
        const target = resourceEntryTarget(entity, harness, projectors, directory);
        paths.set(`${entity.resourceBase}/${directory}`, target);
        projection.directories.push(target);
      }
    }
    for (const resource of entity.resources) {
      if (!resourceRoot) throw new Error(`${entity.id}: profile lacks resourcePath`);
      const sourcePath = `${entity.resourceBase}/${resource.path}`;
      const outputPath = resourceEntryTarget(entity, harness, projectors, resource.path);
      paths.set(sourcePath, outputPath);
      let sourceDirectory = path.posix.dirname(sourcePath);
      let outputDirectory = path.posix.dirname(outputPath);
      while (sourceDirectory.startsWith(`${entity.resourceBase}/`)) {
        if (!paths.has(sourceDirectory)) paths.set(sourceDirectory, outputDirectory);
        sourceDirectory = path.posix.dirname(sourceDirectory);
        outputDirectory = path.posix.dirname(outputDirectory);
      }
    }
  }
  // `{path:relative/resource}` becomes the installed location of that resource; an empty argument is the install root.
  const resolvePath = (reference: string): string => {
    if (!reference) return path.resolve(destination);
    const target = paths.get(reference);
    if (!target) throw new Error(`Unresolved installer resource: ${reference}`);
    return path.resolve(destination, target);
  };
  const occupied = new Set<string>();
  const aggregated = new Map<string, RuleSection[]>();
  const servers: DataMap = {};
  const addFile = (target: string, bytes: Buffer, executable = false, sections?: RuleSection[]): void => {
    relativePath(target);
    if (target.startsWith('.ai-dev-tooling/')) throw new Error('Harness output overlaps installer metadata');
    if (occupied.has(target)) throw new Error(`Harness output collision: ${target}`);
    occupied.add(target);
    projection.files.push({ path: target, bytes, executable, ...(sections ? { managedBlock: true, sections } : {}) });
  };
  const sink: OutputSink = {
    addFile: (target, bytes, options) => addFile(target, bytes, options?.executable ?? false),
    addConfig: output => {
      if (occupied.has(output.path)) throw new Error(`Harness config collision: ${output.path}`);
      // Group registrations from several owners of one native file and section combine per key; anything else is a collision.
      const shared = output.merge === 'groups' ? projection.configs.find(other => other.merge === 'groups' && other.path === output.path && other.section === output.section && other.format === output.format) : undefined;
      if (!shared) { projection.configs.push(output); return; }
      for (const [key, groups] of Object.entries(output.entries)) {
        const current = shared.entries[key];
        shared.entries[key] = [...Array.isArray(current) ? current : [], ...Array.isArray(groups) ? groups : [groups]];
      }
    },
    addNote: text => { projection.notes.push(text); },
  };
  const outputPath = (reference: string): string => {
    const target = paths.get(reference);
    if (!target) throw new Error(`Unresolved installer resource: ${reference}`);
    return target;
  };
  const closureTools = harness.toolCatalog.registry.withMcp(selection.items.flatMap(item => item.definition.kind === 'mcp' ? [item.definition] : []));
  const projectionContext: ProjectionContext = { hookProfile: harness.hookProfile, harnessName: harness.name, tools: closureTools, resolvePath, outputPath };
  for (const kind of new Set(selection.items.map(item => item.definition.kind))) projectors.find(kind)?.checkSelection?.(selection.items.filter(item => item.definition.kind === kind), projectionContext);
  for (const entity of [...selection.items].sort((a, b) => a.id.localeCompare(b.id))) {
    const canonical = relativePath(harness.canonicalPath.replaceAll('{kind}', entity.definition.kind).replaceAll('{name}', entity.definition.name));
    // These derivative copies are byte-identical across harnesses; the source remains canonical.
    addFile(canonical, Buffer.from(yaml(entity.definition, { lineWidth: 0, blockQuote: 'literal' })));
    const itemFile = entity;
    const context = (body: string): HarnessFile => harness.forItem(itemFile, { BODY: body });
    const options = { install: { path: resolvePath }, notes: projection.notes };
    for (const reference of harness.advisoryFields[entity.definition.kind]) {
      if (itemFile.deriveValue(`$${entity.definition.kind}.${reference}`) !== undefined) projection.notes.push(`${entity.id}: ${reference} is preserved in the canonical contract${transformOf(entity.definition.kind, harness) ? ' and instructions' : ''}; this profile does not enforce it natively.`);
    }
    const resourceRoot = resourceTarget(entity, harness, projectors);
    const rewrite = (body: string, sourceFile: string, targetFile: string): string => mapMarkdownLinks(body, reference => {
      if (/^(?:[a-z][a-z0-9+.-]*:|#|\/)/i.test(reference)) return reference;
      const suffix = /[?#].*$/.exec(reference)?.[0] ?? '';
      const clean = decodeURIComponent(reference.slice(0, reference.length - suffix.length));
      const logical = path.posix.normalize(path.posix.join(path.posix.dirname(sourceFile), clean)).replace(/\/$/, '');
      const mapped = paths.get(logical);
      if (!mapped) throw new Error(`${entity.id}: unresolved resource link ${reference}`);
      return `${path.posix.relative(path.posix.dirname(targetFile), mapped)}${suffix}`;
    });
    const projector = projectors.find(entity.definition.kind);
    for (const resource of resourceRoot || !projector ? entity.resources : []) {
      if (!resourceRoot) throw new Error(`${entity.id}: missing resource path`);
      const target = resourceEntryTarget(entity, harness, projectors, resource.path);
      addFile(target, resource.path.endsWith('.md') ? Buffer.from(rewrite(resource.bytes.toString('utf8'), `${entity.resourceBase}/${resource.path}`, target)) : resource.bytes, resource.executable);
    }
    if (projector) {
      projector.project(entity, projectionContext, sink);
      continue;
    }
    if (entity.definition.kind === 'plugin') {
      projection.notes.push(`${entity.id}: installed as a portable dependency bundle; hook components are rendered; native plugin hook files are not.`);
      addFile(entryTarget(entity, harness), Buffer.from(yaml(entity.definition, { lineWidth: 0 })));
      continue;
    }
    if (entity.definition.kind === 'mcp') {
      const configuration = harness.mcp.transports[entity.definition.transport.type];
      if (!configuration) throw new Error(`Profile cannot represent ${entity.definition.transport.type.toUpperCase()} transport`);
      servers[entity.definition.name] = context('').deriveFields(configuration.fields, {}, { ...options, actions: harness.mcp.actions ?? {} });
      continue;
    }
    const transform = transformOf(entity.definition.kind, harness);
    if (!transform) throw new Error(`${entity.id}: ${entity.definition.kind} has neither a profile transform nor a registered projector`);
    const target = entryTarget(entity, harness);
    const sourceEntry = entity.entryPath;
    let body = rewrite(instructionsFor(entity.definition).trim(), sourceEntry, target);
    if (entity.definition.kind === 'rule' && entity.definition.activation.mode === 'paths' && harness.advisoryFields.rule.includes('activation.paths')) {
      body += `\n\nApplies to: ${entity.definition.activation.paths.join(', ')}`;
    }
    const contract = { ...dataMap(entity.definition, entity.id) };
    delete contract.instructions; delete contract.prompt;
    if (transform.embedContract !== false) body += `\n\n## Canonical definition contract\n\n\`\`\`yaml\n${yaml(contract, { lineWidth: 0, blockQuote: 'literal' })}\`\`\`\n`;
    const related = entity.dependencies.filter(id => entrypoints.has(id)).map(id => {
      const dependency = entrypoints.get(id)!;
      return `- ${id}: [instructions](<${path.posix.relative(path.posix.dirname(target), dependency)}>)`;
    });
    if (related.length) body += `\n\nRequired instructions (open each file only when its procedure applies; do not read them all up front):\n${related.join('\n')}`;
    if (entity.definition.kind === 'agent' && entity.definition.capabilities?.length) {
      const groups = entity.definition.capabilities;
      const required = groups.filter(group => !group.when).flatMap(group => group.tools);
      if (required.length) body += `\n\nRequired capabilities: ${required.join(', ')}.`;
      const conditional = groups.filter(group => group.when);
      if (conditional.length) body += `\n\nConditional capabilities:\n${conditional.map(group => `- ${group.tools.join(', ')}: when ${group.when}${group.limits ? ` Limits: ${group.limits}` : ''}`).join('\n')}`;
    }
    if (entity.definition.kind === 'rule' && transform.supportedActivations && !transform.supportedActivations.includes(entity.definition.activation.mode)) throw new Error('Profile cannot preserve path-scoped rules');
    if (transform.aggregate && !(entity.definition.kind === 'rule' && entity.definition.activation.mode === 'on-demand')) {
      const blocks = aggregated.get(target) ?? [];
      blocks.push({ name: entity.definition.name, source: entity.digest, text: `## ${entity.definition.name}\n\n${body}\n` });
      aggregated.set(target, blocks);
    } else {
      // A tool the client cannot express never reaches a native field; record it as an unmapped `$map` entry would.
      if (harness.consumesAgentTools && entity.definition.kind === 'agent') {
        for (const tool of agentTools(entity.definition)) {
          const note = harness.toolCatalog.unmappedNote(tool.selector);
          if (note !== undefined) projection.notes.push(note);
        }
      }
      const front = context(body).deriveFields(transform.fields, transform.defaults, options);
      const content = transform.encoding === 'toml' ? toml(front) : transform.encoding === 'json' ? `${JSON.stringify(front, null, 2)}\n` : transform.encoding === 'yaml' ? yaml(front, { lineWidth: 0 }) : transform.encoding === 'markdown' ?
        `${Object.keys(front).length ? `---\n${yaml(front, { lineWidth: 0 })}---\n` : ''}${body}\n` : `${body}\n`;
      addFile(target, Buffer.from(content));
    }
    for (const companion of transform.companions ?? []) {
      const content = context(body).deriveFields(companion.fields, {}, options);
      if (Object.keys(content).length) addFile(expand(companion.path, entity.definition.name), Buffer.from(yaml(content, { lineWidth: 0 })));
    }
  }
  for (const [target, blocks] of aggregated) addFile(target, Buffer.from(blocks.map(block => block.text).join('\n')), false, blocks);
  if (Object.keys(servers).length) {
    if (occupied.has(harness.mcp.path)) throw new Error(`Harness config collision: ${harness.mcp.path}`);
    projection.configs.push({ path: harness.mcp.path, alternatePaths: harness.mcp.alternatePaths, previousSections: harness.mcp.previousSections, format: harness.mcp.format, section: harness.mcp.section, entries: servers });
  }
  projection.directories = [...new Set(projection.directories)].sort();
  for (const directory of projection.directories) {
    relativePath(directory);
    if (directory.startsWith('.ai-dev-tooling/') || occupied.has(directory)) throw new Error(`Harness directory collision: ${directory}`);
  }
  projection.files.sort((a, b) => a.path.localeCompare(b.path));
  return projection;
}
