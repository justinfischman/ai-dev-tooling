import path from 'node:path';
import type { ConfigOutput, DataMap, OutputFile, Projection } from '../types.js';
import type { INDEX_PLACEHOLDERS, MergeOptions } from '../models/transform-model.js';
import type { RuleSection } from './instruction-block.js';
import { relativePath } from './validation.js';

/** One file per path; a path claimed twice, or inside installer metadata, is an error. */
export class FileSink {
  private readonly claimed = new Set<string>();
  public constructor(private readonly files: OutputFile[]) {}

  public has(target: string): boolean { return this.claimed.has(target); }

  public add(target: string, bytes: Buffer, executable = false, sections?: RuleSection[]): void {
    relativePath(target);
    if (target.startsWith('.ai-dev-tooling/')) throw new Error('Harness output overlaps installer metadata');
    if (this.claimed.has(target)) throw new Error(`Harness output collision: ${target}`);
    this.claimed.add(target);
    this.files.push({ path: target, bytes, executable, ...(sections ? { managedBlock: true, sections } : {}) });
  }

  /** Throws when a directory the projection creates is a file or installer metadata. */
  public checkDirectories(directories: readonly string[]): void {
    for (const directory of directories) {
      relativePath(directory);
      if (directory.startsWith('.ai-dev-tooling/') || this.claimed.has(directory)) throw new Error(`Harness directory collision: ${directory}`);
    }
  }
}

/** One index line (format A): `- <name>[ — <description>][ (applies to: <globs>)] → <path>`, the path relative to the aggregate file. */
export function indexLine(entry: { name: string; description: string; globs: readonly string[]; limit: number; from: string; to: string; format?: string }): string {
  let description = entry.description.replaceAll(/\s+/g, ' ').trim();
  if (description.length > entry.limit) {
    const head = description.slice(0, entry.limit);
    const boundary = /\s/.test(description[entry.limit] ?? '') ? head.length : head.lastIndexOf(' ');
    description = `${(boundary > 0 ? head.slice(0, boundary) : head).trimEnd()}…`;
  }
  const target = path.posix.relative(path.posix.dirname(entry.from), entry.to);
  if (entry.format !== undefined) {
    const values: Record<(typeof INDEX_PLACEHOLDERS)[number], string> = { name: entry.name, description, globs: entry.globs.join(', '), path: target };
    return entry.format.replaceAll(/\{\{\s*(\w+)\s*\}\}/g, (_marker, key: string) => {
      if (!(key in values)) throw new Error(`Harness index format: unknown marker {{${key}}}`);
      return values[key as keyof typeof values];
    });
  }
  const applies = entry.globs.length ? ` (applies to: ${entry.globs.join(', ')})` : '';
  return `- ${entry.name}${description ? ` — ${description}` : ''}${applies} → ${path.posix.relative(path.posix.dirname(entry.from), entry.to)}`;
}

/** Sections of several items joined into one managed file per target, in item order; index sections, when declared, come last in heading order. */
export class AggregateSink {
  private readonly blocks = new Map<string, RuleSection[]>();
  private readonly indexes = new Map<string, Map<string, { intro: string; lines: string[] }>>();
  public constructor(private readonly files: FileSink) {}

  /** Adds one line to the index section `spec.heading` of `target`; every output using the same heading in one file must state the same intro. */
  public index(target: string, spec: { heading: string; intro: string }, line: string): void {
    const sections = this.indexes.get(target) ?? new Map<string, { intro: string; lines: string[] }>();
    const section = sections.get(spec.heading) ?? { intro: spec.intro, lines: [] };
    if (section.intro !== spec.intro) throw new Error(`Harness index collision: ${target} section "${spec.heading}" is indexed with more than one intro`);
    section.lines.push(line);
    sections.set(spec.heading, section);
    this.indexes.set(target, sections);
  }

  public add(target: string, section: RuleSection): void {
    const blocks = this.blocks.get(target) ?? [];
    blocks.push(section);
    this.blocks.set(target, blocks);
  }

  public flush(): void {
    for (const target of new Set([...this.blocks.keys(), ...this.indexes.keys()])) {
      const sections = [...(this.blocks.get(target) ?? [])];
      for (const [heading, index] of [...(this.indexes.get(target) ?? [])].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) sections.push({ name: heading, text: `## ${heading}\n\n${index.intro}\n\n${index.lines.join('\n')}\n` });
      this.files.add(target, Buffer.from(sections.map(section => section.text).join('\n')), false, sections);
    }
  }
}

/** Entries of several items merged into one config file's section. */
export class MergeSink {
  private readonly entries: DataMap = {};
  private count = 0;
  public constructor(private readonly options: MergeOptions & { path: string }, private readonly files: FileSink, private readonly configs: ConfigOutput[]) {}

  public get path(): string { return this.options.path; }

  /** Throws when `options` differ from the ones this sink was created with (the same sink named with another path, section or format). */
  public assertSame(name: string, options: MergeOptions & { path: string }): void {
    for (const field of ['path', 'section', 'format'] as const) {
      if (this.options[field] !== options[field]) throw new Error(`Harness sink collision: ${name} is declared with ${field} "${this.options[field]}" and "${options[field]}"`);
    }
  }

  public add(key: string, value: unknown): void {
    if (Object.hasOwn(this.entries, key)) throw new Error(`Harness config collision: ${this.options.path} section ${this.options.section} already has an entry "${key}"`);
    this.entries[key] = value as DataMap[string];
    this.count += 1;
  }

  public flush(): void {
    if (!this.count) return;
    if (this.files.has(this.options.path)) throw new Error(`Harness config collision: ${this.options.path}`);
    const { path, alternatePaths, previousSections, format, section } = this.options;
    this.configs.push({ path, alternatePaths, previousSections, format, section, entries: this.entries } as ConfigOutput);
  }
}

/** The sinks of one projection; outputs naming the same sink share one instance. */
export class ProjectionSinks {
  public readonly files: FileSink;
  public readonly aggregate: AggregateSink;
  private readonly merges = new Map<string, MergeSink>();

  public constructor(private readonly projection: Projection) {
    this.files = new FileSink(projection.files);
    this.aggregate = new AggregateSink(this.files);
  }

  public merge(name: string, options: MergeOptions & { path: string }): MergeSink {
    const existing = this.merges.get(name);
    if (existing) {
      existing.assertSame(name, options);
      return existing;
    }
    const created = new MergeSink(options, this.files, this.projection.configs);
    this.merges.set(name, created);
    return created;
  }

  public flush(): void {
    this.aggregate.flush();
    for (const sink of this.merges.values()) sink.flush();
  }
}
