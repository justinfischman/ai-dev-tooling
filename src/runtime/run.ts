import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHookRunner } from './compose.js';
import { parseRunnerConfig } from './runner-config.js';

/** Entry point a client starts: native payload on stdin, `hook.json` next to this file, native result on stdout and the exit code. */
async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk as Buffer));
  return Buffer.concat(chunks).toString('utf8');
}

try {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const config = parseRunnerConfig(await readFile(path.join(here, 'hook.json'), 'utf8'));
  const runner = createHookRunner(config, { cwd: process.cwd(), packageRoot: path.dirname(here), env: process.env });
  const result = await runner.run(await readStdin());
  process.stdout.write(result.stdout);
  process.stderr.write(result.stderr);
  process.exitCode = result.exitCode;
} catch (error) {
  // Without a readable hook.json the error policy is unknown; exit 1 is a non-blocking error for every known client.
  process.stderr.write(`hook runner failed: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
