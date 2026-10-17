import { lstat, mkdir, open, readFile, readlink, rename, rm, chmod } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { isErrno, isRecord } from '../types.js';
import { digest, relativePath } from './validation.js';

export interface Change { path: string; before: string | null; after: string | null; beforeMode: number | null; afterMode: number | null }
interface Journal { schemaVersion: 1; committed: boolean; changes: Change[] }
const journalPath = '.ai-dev-tooling/journal.json';

/** Reject redirection by symlinks in any ancestor, including installer metadata. */
export async function safePath(root: string, relative?: string): Promise<string> {
  if (relative !== undefined) relativePath(relative);
  const target = relative ? path.resolve(root, relative) : path.resolve(root);
  let current = path.parse(target).root;
  for (const part of target.slice(current.length).split(path.sep).filter(Boolean)) {
    current = path.join(current, part);
    try {
      const stat = await lstat(current);
      if (stat.isSymbolicLink()) {
        // macOS exposes these system-owned aliases by default.
        if ((current === '/tmp' || current === '/var') && await readlink(current) === `private${current}`) continue;
        throw new Error(`Destination symlink: ${current}`);
      }
    } catch (error) { if (!isErrno(error, 'ENOENT')) throw error; }
  }
  return target;
}

export async function optionalFile(root: string, relative: string): Promise<{ bytes: Buffer; mode: number } | null> {
  const file = await safePath(root, relative);
  try {
    const stat = await lstat(file);
    if (!stat.isFile()) throw new Error(`Expected regular destination file: ${relative}`);
    return { bytes: await readFile(file), mode: stat.mode & 0o777 };
  } catch (error) { if (isErrno(error, 'ENOENT')) return null; throw error; }
}

export async function atomic(root: string, relative: string, bytes: Buffer, mode = 0o600): Promise<void> {
  const file = await safePath(root, relative);
  await mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.${randomUUID()}.tmp`;
  try {
    const handle = await open(temporary, 'wx', mode);
    try { await handle.writeFile(bytes); await handle.sync(); } finally { await handle.close(); }
    await chmod(temporary, mode);
    await rename(temporary, file);
  } finally { await rm(temporary, { force: true }); }
}

export async function change(root: string, relative: string, bytes: Buffer | null, mode = 0o644, preserveMode = true): Promise<Change | null> {
  const existing = await optionalFile(root, relative);
  const before = existing?.bytes.toString('base64') ?? null;
  const after = bytes?.toString('base64') ?? null;
  const afterMode = bytes ? (preserveMode ? existing?.mode ?? mode : mode) : null;
  if (before === after && (existing?.mode ?? null) === afterMode) return null;
  return { path: relative, before, after, beforeMode: existing?.mode ?? null, afterMode };
}

function validateChanges(value: unknown): asserts value is Change[] {
  if (!Array.isArray(value)) throw new Error('Malformed transaction changes');
  const paths = new Set<string>();
  for (const entry of value) {
    if (!isRecord(entry)) throw new Error('Malformed transaction entry');
    const target = relativePath(entry.path);
    if (paths.has(target) || target === journalPath || target === '.ai-dev-tooling/lock') throw new Error('Duplicate or reserved transaction path');
    paths.add(target);
    for (const key of ['before', 'after']) {
      const bytes = entry[key];
      if (bytes !== null && (typeof bytes !== 'string' || Buffer.from(bytes, 'base64').toString('base64') !== bytes)) throw new Error('Malformed transaction bytes');
      const mode = entry[`${key}Mode`];
      if (bytes === null ? mode !== null : typeof mode !== 'number' || !Number.isInteger(mode) || mode < 0 || mode > 0o777) throw new Error('Malformed transaction mode');
    }
  }
}

async function image(root: string, entry: Change): Promise<{ bytes: string | null; mode: number | null }> {
  const current = await optionalFile(root, entry.path);
  return { bytes: current?.bytes.toString('base64') ?? null, mode: current?.mode ?? null };
}

async function writeImage(root: string, entry: Change, side: 'before' | 'after'): Promise<void> {
  const bytes = entry[side];
  if (bytes === null) await rm(await safePath(root, entry.path), { force: true });
  else await atomic(root, entry.path, Buffer.from(bytes, 'base64'), entry[`${side}Mode`] ?? 0o600);
}

async function rollback(root: string, changes: Change[]): Promise<void> {
  // Validate every postimage before reverting anything, so unexpected edits survive recovery.
  for (const entry of changes) {
    const current = await image(root, entry);
    if (!(current.bytes === entry.before && current.mode === entry.beforeMode) &&
        !(current.bytes === entry.after && current.mode === entry.afterMode)) throw new Error(`Modified destination blocks recovery: ${entry.path}`);
  }
  for (const entry of [...changes].reverse()) await writeImage(root, entry, 'before');
}

export async function recover(root: string): Promise<boolean> {
  const file = await optionalFile(root, journalPath);
  if (!file) return false;
  const journal: unknown = JSON.parse(file.bytes.toString('utf8'));
  if (!isRecord(journal) || journal.schemaVersion !== 1 || typeof journal.committed !== 'boolean') throw new Error('Malformed transaction journal');
  validateChanges(journal.changes);
  for (const entry of journal.changes) await safePath(root, entry.path);
  if (!journal.committed) await rollback(root, journal.changes);
  await rm(await safePath(root, journalPath));
  return true;
}

export async function withLock<T>(root: string, action: () => Promise<T>): Promise<T> {
  const directory = await safePath(root, '.ai-dev-tooling');
  await mkdir(directory, { recursive: true });
  const file = await safePath(root, '.ai-dev-tooling/lock');
  let handle;
  try { handle = await open(file, 'wx', 0o600); }
  catch (error) {
    if (!isErrno(error, 'EEXIST')) throw error;
    throw new Error('Another operation holds the installer lock; use recover after an interrupted operation');
  }
  try { await handle.writeFile(JSON.stringify({ pid: process.pid })); return await action(); }
  finally { await handle.close(); await rm(file, { force: true }); }
}

export async function recoverInstallation(root: string): Promise<boolean> {
  const lock = await optionalFile(root, '.ai-dev-tooling/lock');
  if (lock) {
    const owner: unknown = JSON.parse(lock.bytes.toString('utf8'));
    if (!isRecord(owner) || typeof owner.pid !== 'number' || !Number.isInteger(owner.pid) || owner.pid < 1) throw new Error('Malformed installer lock');
    try { process.kill(owner.pid, 0); throw new Error('Installer lock owner is still running'); }
    catch (error) { if (!isErrno(error, 'ESRCH')) throw error; }
    await rm(await safePath(root, '.ai-dev-tooling/lock'));
  }
  return withLock(root, () => recover(root));
}

/** Optimistic preconditions plus an exclusive lock protect plans from concurrent changes. */
export async function commit(root: string, changes: Change[], options: { failAfter?: number; simulateCrash?: boolean } = {}): Promise<void> {
  validateChanges(changes);
  if (!changes.length) return;
  await withLock(root, async () => {
    if (await optionalFile(root, journalPath)) throw new Error('Interrupted transaction requires recover before applying a fresh plan');
    for (const entry of changes) {
      const current = await image(root, entry);
      if (current.bytes !== entry.before || current.mode !== entry.beforeMode) throw new Error(`Destination changed; regenerate plan: ${entry.path}`);
    }
    const journal: Journal = { schemaVersion: 1, committed: false, changes };
    await atomic(root, journalPath, Buffer.from(JSON.stringify(journal)));
    try {
      let count = 0;
      for (const entry of changes) {
        const current = await image(root, entry);
        if (current.bytes !== entry.before || current.mode !== entry.beforeMode) throw new Error(`Destination changed during commit: ${entry.path}`);
        await writeImage(root, entry, 'after');
        if (++count === options.failAfter) throw new Error('Injected transaction failure');
      }
      journal.committed = true;
      await atomic(root, journalPath, Buffer.from(JSON.stringify(journal)));
    } catch (error) {
      if (!options.simulateCrash) { await rollback(root, changes); await rm(await safePath(root, journalPath)); }
      throw error;
    }
    await rm(await safePath(root, journalPath));
  });
}

export const fileDigest = (bytes: Buffer, executable: boolean): string => digest(Buffer.concat([Buffer.from(executable ? 'x:' : '-:'), bytes]));
