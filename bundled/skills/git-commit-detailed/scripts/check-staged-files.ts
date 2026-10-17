#!/usr/bin/env node
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const execute = promisify(execFile);

export async function checkStagedFiles(project = process.cwd()) {
  const cwd = resolve(project);
  const { stdout } = await execute('git', ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'], { cwd });
  const { stdout: entries } = await execute('git', ['ls-files', '--stage', '-z'], { cwd });
  const symlinks = new Set(entries.split('\0').filter(item => item.startsWith('120000 ')).map(item => item.slice(item.indexOf('\t') + 1)));
  const violations = [];
  for (const path of stdout.split('\0').filter(Boolean)) {
    const name = path.split('/').at(-1) ?? '';
    if (name === 'AGENTS.md' || /^\.env(?:\.|$)/.test(name) || /(?:^|\/)(?:credentials|secrets?)(?:[./]|$)/i.test(path)
      || /\.(?:pem|key|p12|pfx)$/.test(name) || symlinks.has(path)) violations.push(path);
  }
  return violations;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    if (args.length && (args[0] !== '--project' || args.length !== 2)) throw new Error('Usage: node check-staged-files.js [--project PATH]');
    const violations = await checkStagedFiles(args[1]);
    console.log(violations.length ? `Staged paths require review:\n${violations.join('\n')}` : 'Staged-path checks passed (not a content secret scan).');
    process.exitCode = violations.length ? 1 : 0;
  } catch (error) { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; }
}
