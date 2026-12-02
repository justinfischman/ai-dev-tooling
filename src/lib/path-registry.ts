import path from 'node:path';
import { relativePath } from './validation.js';

/** `{name}` becomes the item name; the result is a safe relative path. */
export function expandName(template: string, name: string): string {
  return relativePath(template.replaceAll('{name}', name));
}

/** Where one item's resources install: a root plus optional source-prefix relocations (longest prefix wins). */
export class ResourceLayout {
  public readonly root: string;
  private readonly mappings: Readonly<Record<string, string>>;
  public constructor(spec: { path: string; mappings?: Record<string, string> }, private readonly name: string) {
    this.root = expandName(spec.path, name);
    this.mappings = spec.mappings ?? {};
  }

  /** A file or a whole directory subtree relocates by the longest matching source path. */
  public targetOf(source: string): string {
    const prefix = Object.keys(this.mappings).sort((a, b) => b.length - a.length).find(candidate => source === candidate || source.startsWith(`${candidate}/`));
    if (prefix) return relativePath(`${expandName(this.mappings[prefix], this.name)}${source.slice(prefix.length)}`);
    return relativePath(`${this.root}/${source}`);
  }
}

/** The parts of a source item the registry maps. */
export interface RegistrableItem {
  id: string;
  entryPath: string;
  resourceBase: string;
  directories: readonly string[];
  resources: readonly { path: string }[];
}

/** Maps logical source paths to installed paths; resolves `{path:...}` references and markdown links. */
export class PathRegistry {
  private readonly targets = new Map<string, string>();

  public constructor(private readonly destination: string) {}

  public has(logical: string): boolean { return this.targets.has(logical); }
  public get(logical: string): string | undefined { return this.targets.get(logical); }

  /** Registers the item's entry, resource root, directories and resources; returns the installed directories. */
  public register(item: RegistrableItem, entryTarget: string, layout: ResourceLayout | undefined): string[] {
    this.targets.set(item.entryPath, entryTarget);
    const directories: string[] = [];
    if (layout) {
      this.targets.set(item.resourceBase, layout.root);
      for (const directory of item.directories) {
        const target = layout.targetOf(directory);
        this.targets.set(`${item.resourceBase}/${directory}`, target);
        directories.push(target);
      }
    }
    for (const resource of item.resources) {
      if (!layout) throw new Error(`${item.id}: profile lacks resourcePath`);
      const sourcePath = `${item.resourceBase}/${resource.path}`;
      const outputPath = layout.targetOf(resource.path);
      this.targets.set(sourcePath, outputPath);
      let sourceDirectory = path.posix.dirname(sourcePath);
      let outputDirectory = path.posix.dirname(outputPath);
      while (sourceDirectory.startsWith(`${item.resourceBase}/`)) {
        if (!this.targets.has(sourceDirectory)) this.targets.set(sourceDirectory, outputDirectory);
        sourceDirectory = path.posix.dirname(sourceDirectory);
        outputDirectory = path.posix.dirname(outputDirectory);
      }
    }
    return directories;
  }

  /** `{path:relative/resource}` becomes the installed location of that resource; an empty argument is the install root. */
  public resolvePath = (reference: string): string => {
    if (!reference) return path.resolve(this.destination);
    const target = this.targets.get(reference);
    if (!target) throw new Error(`Unresolved installer resource: ${reference}`);
    return path.resolve(this.destination, target);
  };
}
