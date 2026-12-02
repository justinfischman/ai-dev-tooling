import type { ConfigOutput, DataMap, OutputFile, Projection } from '../types.js';
import type { MergeOptions } from '../models/transform-model.js';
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

/** Sections of several items joined into one managed file per target, in item order. */
export class AggregateSink {
  private readonly blocks = new Map<string, RuleSection[]>();
  public constructor(private readonly files: FileSink) {}

  public add(target: string, section: RuleSection): void {
    const blocks = this.blocks.get(target) ?? [];
    blocks.push(section);
    this.blocks.set(target, blocks);
  }

  public flush(): void {
    for (const [target, sections] of this.blocks) this.files.add(target, Buffer.from(sections.map(section => section.text).join('\n')), false, sections);
  }
}

/** Entries of several items merged into one config file's section. */
export class MergeSink {
  private readonly entries: DataMap = {};
  private count = 0;
  public constructor(private readonly options: MergeOptions & { path: string }, private readonly files: FileSink, private readonly configs: ConfigOutput[]) {}

  public get path(): string { return this.options.path; }

  public add(key: string, value: unknown): void {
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
    if (existing) return existing;
    const created = new MergeSink(options, this.files, this.projection.configs);
    this.merges.set(name, created);
    return created;
  }

  public flush(): void {
    this.aggregate.flush();
    for (const sink of this.merges.values()) sink.flush();
  }
}
