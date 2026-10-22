import { readdirSync, readFileSync } from 'node:fs';

export interface RunnerAssetFile { name: string; bytes: Buffer }

/** The compiled runner files that are copied as a unit beside each hook's `hook.json`. */
export interface RunnerAssets {
  files(): readonly RunnerAssetFile[];
}

/** Reads `*.js` and `package.json` from a directory of compiled runtime files; the files are read once, on first use. */
export class DirectoryRunnerAssets implements RunnerAssets {
  private cached: RunnerAssetFile[] | undefined;

  constructor(private readonly directory: URL) {}

  files(): readonly RunnerAssetFile[] {
    if (this.cached) return this.cached;
    const names = readdirSync(this.directory).filter(name => name.endsWith('.js') || name === 'package.json').sort();
    if (!names.includes('run.js') || !names.includes('package.json')) throw new Error(`hook runner is not built: run.js and package.json expected in ${this.directory.pathname}`);
    this.cached = names.map(name => ({ name, bytes: readFileSync(new URL(name, this.directory)) }));
    return this.cached;
  }
}
