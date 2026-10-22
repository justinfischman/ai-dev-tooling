import { readdir } from 'node:fs/promises';

/** Package-owned profile directory; the single source of truth for which harnesses exist. */
export const profileDirectory = new URL('../harnesses/', import.meta.url);

export async function harnessNames(): Promise<string[]> {
  return (await readdir(profileDirectory)).filter(name => name.endsWith('.yaml')).map(name => name.slice(0, -5)).sort();
}
