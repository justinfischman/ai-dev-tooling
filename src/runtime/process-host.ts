import { spawn } from 'node:child_process';
import type { ProcessResult, ProcessSpec } from './types.js';

/** The test seam: starts one process from an argument vector (never a shell) and reports what happened. */
export interface ProcessHost {
  run(spec: ProcessSpec): Promise<ProcessResult>;
}

class BoundedBuffer {
  private chunks: Buffer[] = [];
  private size = 0;
  truncated = false;
  constructor(private readonly limit: number) {}
  push(chunk: Buffer): void {
    const room = this.limit - this.size;
    if (chunk.length > room) this.truncated = true;
    if (room > 0) { const slice = chunk.subarray(0, room); this.chunks.push(slice); this.size += slice.length; }
  }
  text(): string { return Buffer.concat(this.chunks).toString('utf8'); }
}

export class SpawnProcessHost implements ProcessHost {
  run(spec: ProcessSpec): Promise<ProcessResult> {
    return new Promise(resolve => {
      const stdout = new BoundedBuffer(spec.maxStdoutBytes);
      const stderr = new BoundedBuffer(spec.maxStderrBytes);
      let timedOut = false;
      let settled = false;
      const finish = (result: Pick<ProcessResult, 'exitCode' | 'spawnError'>): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ ...result, stdout: stdout.text(), stderr: stderr.text(), timedOut, stdoutTruncated: stdout.truncated });
      };
      const child = spawn(spec.command, [...spec.args], { cwd: spec.cwd, env: { ...spec.env }, shell: false, stdio: ['pipe', 'pipe', 'pipe'] });
      const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, spec.timeoutMs);
      child.stdout.on('data', (chunk: Buffer) => stdout.push(chunk));
      child.stderr.on('data', (chunk: Buffer) => stderr.push(chunk));
      child.on('error', error => finish({ exitCode: null, spawnError: error.message }));
      child.on('close', code => finish({ exitCode: code }));
      child.stdin.on('error', () => undefined);
      child.stdin.end(spec.stdin);
    });
  }
}
