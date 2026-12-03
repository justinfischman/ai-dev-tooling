import path from 'node:path';
import { stringify as yaml } from 'yaml';
import { stringify as toml } from 'smol-toml';
import type { ConfigDerivationOptions, ConfigValueTemplate } from '../config-types.js';
import type { DataMap, Encoding, Harness, Projection, Selection } from '../types.js';
import type { AgenticDevItem } from '../models/agentic-dev-item.js';
import { ConfigItemView, type EntryBody, type IndexSpec, type MergeOptions, type OutputSpec, type SelectedBody } from '../models/transform-model.js';
import { dataMap, relativePath } from './validation.js';
import { mapMarkdownLinks } from './references.js';
import { instructionsFor } from '../definitions/index.js';
import { BindingProviders } from './binding-providers.js';
import type { Tool } from './capabilities.js';
import { expandName, PathRegistry, ResourceLayout } from './path-registry.js';
import { indexLine, ProjectionSinks } from './sinks.js';

const YAML = { lineWidth: 0 } as const;

/** An output whose `path` template has its `{name}` filled in. */
type PlacedOutput = OutputSpec & { path?: string };

/** One selected item: the entry body chosen for it and everything derived from that choice. */
interface Placement {
  entity: AgenticDevItem;
  selected: SelectedBody;
  bindings: NonNullable<EntryBody['bindings']>;
  effective: readonly Tool[] | undefined;
  layout: ResourceLayout | undefined;
  outputs: PlacedOutput[];
}

function encode(front: DataMap, body: string, encoding: Encoding | undefined): string {
  if (encoding === 'toml') return toml(front);
  if (encoding === 'json') return `${JSON.stringify(front, null, 2)}\n`;
  if (encoding === 'yaml') return yaml(front, YAML);
  if (encoding === 'markdown') return `${Object.keys(front).length ? `---\n${yaml(front, YAML)}---\n` : ''}${body}\n`;
  return `${body}\n`;
}

/** Turns a selection into a projection by reading only the profile's internal model; no kind is special. */
class Renderer {
  private readonly projection: Projection = { directories: [], files: [], configs: [], notes: [] };
  private readonly registry: PathRegistry;
  private readonly sinks = new ProjectionSinks(this.projection);
  private readonly entrypoints = new Map<string, string>();

  public constructor(private readonly selection: Selection, private readonly harness: Harness, destination: string) {
    this.registry = new PathRegistry(destination);
  }

  public run(): Projection {
    const placements = this.selection.items.map(entity => this.place(entity));
    for (const placement of [...placements].sort((a, b) => a.entity.id.localeCompare(b.entity.id))) this.emit(placement);
    this.sinks.flush();
    this.projection.directories = [...new Set(this.projection.directories)].sort();
    this.sinks.files.checkDirectories(this.projection.directories);
    this.projection.files.sort((a, b) => a.path.localeCompare(b.path));
    return this.projection;
  }

  /** Chooses the entry body for the item and registers its logical paths. */
  private place(entity: AgenticDevItem): Placement {
    const entry = this.harness.model.entries.get(entity.definition.kind);
    if (!entry) throw new Error(`${entity.id}: profile has no transform for ${entity.definition.kind}`);
    const bindings = entry.base.bindings ?? {};
    const effective = this.effectiveTools(entity, bindings);
    const selected = entry.select(new ConfigItemView(this.harness.forItem(entity, { BODY: '' }, effective)));
    const name = entity.definition.name;
    const outputs = (selected.body.outputs ?? []).map((output): PlacedOutput => ({ ...output, ...(output.path === undefined ? {} : { path: expandName(output.path, name) }) }));
    const primary = outputs.find(output => output.entrypoint) ?? outputs[0];
    if (!primary?.path) throw new Error(`${entity.id}: profile entry for ${entity.definition.kind} declares no output path`);
    for (const output of outputs) if (output.entrypoint && output.path !== undefined) this.entrypoints.set(entity.id, output.path);
    const layout = selected.body.resources ? new ResourceLayout(selected.body.resources, name) : undefined;
    this.projection.directories.push(...this.registry.register(entity, primary.path, layout));
    return { entity, selected, bindings, effective, layout, outputs };
  }

  private effectiveTools(entity: AgenticDevItem, bindings: NonNullable<EntryBody['bindings']>): readonly Tool[] | undefined {
    for (const binding of Object.values(bindings)) {
      const tools = BindingProviders.get(binding.provider).effective(entity.definition, this.selection.items, this.harness.grantTarget);
      if (tools) return tools;
    }
    return undefined;
  }

  private emit(placement: Placement): void {
    const { entity, selected, bindings, effective, layout, outputs } = placement;
    const definition = entity.definition;
    const files = this.sinks.files;
    const options: ConfigDerivationOptions = { install: { path: this.registry.resolvePath }, notes: this.projection.notes };
    // These derivative copies are byte-identical across harnesses; the source remains canonical.
    files.add(relativePath(this.harness.model.canonicalPath.replaceAll('{kind}', definition.kind).replaceAll('{name}', definition.name)), Buffer.from(yaml(definition, { ...YAML, blockQuote: 'literal' })));
    for (const reference of this.harness.advisoryFields[definition.kind]) {
      if (entity.deriveValue(`$${definition.kind}.${reference}`) !== undefined) this.projection.notes.push(`${entity.id}: ${reference} is preserved in the canonical contract${outputs.some(output => output.content === 'body') ? ' and instructions' : ''}; this profile does not enforce it natively.`);
    }
    for (const resource of entity.resources) {
      if (!layout) throw new Error(`${entity.id}: missing resource path`);
      const target = layout.targetOf(resource.path);
      files.add(target, resource.path.endsWith('.md') ? Buffer.from(this.rewrite(entity, resource.bytes.toString('utf8'), `${entity.resourceBase}/${resource.path}`, target)) : resource.bytes, resource.executable);
    }
    if (selected.fallback) this.projection.notes.push(`${entity.id}: ${selected.fallback.reference.replace(`$${definition.kind}.`, '')} "${selected.fallback.value}" has no variant in this profile; the default ${definition.kind} entry was used.`);
    if (selected.body.note) this.projection.notes.push(selected.body.note.replaceAll('{id}', entity.id));
    // A tool the client cannot express never reaches a native field; record it as an unmapped `$map` entry would.
    for (const binding of Object.values(bindings)) this.projection.notes.push(...BindingProviders.get(binding.provider).notes({ definition, ...(effective ? { effective } : {}), catalog: this.harness.toolCatalog }));
    const view = new ConfigItemView(this.harness.forItem(entity, { BODY: '' }, effective));
    let body = '';
    for (const output of outputs) {
      if (output.path === undefined && output.sink !== 'merge') throw new Error(`${entity.id}: profile output declares no path`);
      if (output.content === 'definition') files.add(output.path!, Buffer.from(yaml(definition, YAML)));
      else if (output.content === 'body') body = this.emitBody(placement, output, view, options);
      else this.emitFields(placement, output, body, options);
    }
  }

  private emitBody(placement: Placement, output: PlacedOutput, view: ConfigItemView, options: ConfigDerivationOptions): string {
    const { entity, effective } = placement;
    const target = output.path!;
    let body = this.rewrite(entity, instructionsFor(entity.definition).trim(), entity.entryPath, target);
    for (const append of output.append ?? []) {
      if (append.when !== undefined && !view.matches(append.when)) continue;
      const text = this.harness.forItem(entity, { BODY: '' }, effective).deriveFields({ text: append.text as ConfigValueTemplate }, {}, options).text;
      if (typeof text === 'string' && text !== '') body += `\n\n${text}`;
    }
    if (output.contract === 'embed') {
      const contract = { ...dataMap(entity.definition, entity.id) };
      delete contract.instructions; delete contract.prompt;
      body += `\n\n## Canonical definition contract\n\n\`\`\`yaml\n${yaml(contract, { ...YAML, blockQuote: 'literal' })}\`\`\`\n`;
    }
    const related = output.related ? entity.dependencies.filter(id => this.entrypoints.has(id)).map(id => `- ${id}: [instructions](<${path.posix.relative(path.posix.dirname(target), this.entrypoints.get(id)!)}>)`) : [];
    if (related.length) body += `\n\nRequired instructions (open each file only when its procedure applies; do not read them all up front):\n${related.join('\n')}`;
    if (output.index !== undefined) this.sinks.aggregate.index(output.index.file, output.index, this.indexEntry(entity, output.index, target));
    if (output.sink === 'aggregate') {
      this.sinks.aggregate.add(target, { name: entity.definition.name, source: entity.digest, text: `## ${entity.definition.name}\n\n${body}\n` });
      return body;
    }
    const front = this.harness.forItem(entity, { BODY: body }, effective).deriveFields(output.fields ?? {}, output.defaults ?? {}, options);
    this.sinks.files.add(target, Buffer.from(encode(front, body, output.encoding)));
    return body;
  }

  /** The index line for an output listed in `index.file`; the globs come from the reference the entry declares, none when it declares none. */
  private indexEntry(entity: AgenticDevItem, index: IndexSpec, to: string): string {
    const globs = index.globs === undefined ? undefined : entity.deriveValue(index.globs);
    return indexLine({ name: entity.definition.name, description: entity.definition.description, globs: Array.isArray(globs) ? globs.map(String) : [], limit: index.limit, from: index.file, to, ...(index.format === undefined ? {} : { format: index.format }) });
  }

  /** Outputs with no body: fields for a merged config entry, or a companion file written only when it has content. */
  private emitFields(placement: Placement, output: PlacedOutput, body: string, options: ConfigDerivationOptions): void {
    const { entity, effective } = placement;
    const merge = output.sink === 'merge';
    const front = this.harness.forItem(entity, { BODY: body }, effective).deriveFields(output.fields ?? {}, output.defaults ?? {}, merge ? { ...options, actions: output.actions ?? {} } : options);
    if (merge) {
      const { format, section, key } = output;
      if (!output.path || !format || !section || !key) throw new Error(`${entity.id}: merge output requires path, format, section and key`);
      const options: MergeOptions & { path: string } = { path: output.path, format, section, key, ...(output.alternatePaths ? { alternatePaths: output.alternatePaths } : {}), ...(output.previousSections ? { previousSections: output.previousSections } : {}), ...(output.actions ? { actions: output.actions } : {}) };
      this.sinks.merge(output.sinkName ?? output.path, options).add(key.replaceAll('{name}', entity.definition.name), front);
    } else if (Object.keys(front).length) this.sinks.files.add(output.path!, Buffer.from(yaml(front, YAML)));
  }

  private rewrite(entity: AgenticDevItem, body: string, sourceFile: string, targetFile: string): string {
    return mapMarkdownLinks(body, reference => {
      if (/^(?:[a-z][a-z0-9+.-]*:|#|\/)/i.test(reference)) return reference;
      const suffix = /[?#].*$/.exec(reference)?.[0] ?? '';
      const clean = decodeURIComponent(reference.slice(0, reference.length - suffix.length));
      const logical = path.posix.normalize(path.posix.join(path.posix.dirname(sourceFile), clean)).replace(/\/$/, '');
      const mapped = this.registry.get(logical);
      if (!mapped) throw new Error(`${entity.id}: unresolved resource link ${reference}`);
      return `${path.posix.relative(path.posix.dirname(targetFile), mapped)}${suffix}`;
    });
  }
}

/** Pure transformation: all bytes come from an immutable, validated collection snapshot. */
export function render(selection: Selection, harness: Harness, destination: string): Projection {
  return new Renderer(selection, harness, destination).run();
}
