#!/usr/bin/env node
// Read-only validation runner. Arguments are passed without a shell.
import { realpath, stat } from 'node:fs/promises';
import { resolve, relative, isAbsolute, extname } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

interface RequestOptions { kind?: string; file?: string; project?: string }
interface CommandResult { code: number; error?: string }
type Runner = (command: string, args: string[], cwd: string) => Promise<CommandResult>;
export class StaticCheckRequest {
  kind: string | undefined;
  file: string | undefined;
  project: string;
  constructor({ kind, file, project = process.cwd() }: RequestOptions) {
    this.kind = kind;
    this.file = file;
    this.project = project;
  }

  async commands(): Promise<[string, string[]][]> {
    if (!['python', 'react'].includes(this.kind ?? '')) throw new Error('Choose --kind python or react');
    if (!this.file) throw new Error('A --file path is required');
    this.project = await realpath(resolve(this.project));
    const target = await realpath(resolve(this.project, this.file));
    const path = relative(this.project, target);
    if (isAbsolute(path) || path === '..' || path.startsWith('../') || path.startsWith('..\\')) throw new Error('File must stay inside the project');
    if (!(await stat(target)).isFile()) throw new Error('Target must be a file');
    if (this.kind === 'python' && extname(target) !== '.py') throw new Error('Python review requires a .py file');
    if (this.kind === 'react' && !['.ts', '.tsx'].includes(extname(target))) throw new Error('React review requires a .ts or .tsx file');
    return this.kind === 'python'
      ? [['mypy', ['--strict', '--', target]], ['ruff', ['check', '--', target]], ['ruff', ['format', '--check', '--', target]]]
      : [['npx', ['--no-install', 'tsc', '--noEmit', '--incremental', 'false']], ['npx', ['--no-install', 'eslint', '--', target]]];
  }
}

export async function runChecks(request: StaticCheckRequest, run: Runner = runCommand) {
  const results = [];
  for (const [command, args] of await request.commands()) {
    results.push({ command, args, ...await run(command, args, request.project) });
  }
  return results;
}

async function runCommand(command: string, args: string[], cwd: string): Promise<CommandResult> {
  return new Promise(done => {
    const child = spawn(command, args, { cwd, shell: false, stdio: 'inherit' });
    child.on('error', error => done({ code: 127, error: error.message }));
    child.on('close', code => done({ code: code ?? 1 }));
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const options: RequestOptions = {};
    const args = process.argv.slice(2);
    for (let index = 0; index < args.length; index++) {
      const key = args[index];
      const value = args[++index];
      if (!['--kind', '--file', '--project'].includes(key) || !value || value.startsWith('--')) {
        throw new Error('Usage: node run-static-checks.js --kind python|react --file PATH [--project PATH]');
      }
      if (key === "--kind") options.kind = value;
      else if (key === "--file") options.file = value;
      else options.project = value;
    }
    const results = await runChecks(new StaticCheckRequest(options));
    for (const result of results) console.log(`${result.command}: ${result.code === 0 ? 'PASS' : `FAIL (${result.code})`}${result.error ? ` — ${result.error}` : ''}`);
    process.exitCode = results.some(result => result.code !== 0) ? 1 : 0;
  } catch (error) { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; }
}
