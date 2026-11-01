#!/usr/bin/env node
import { fileURLToPath } from 'node:url';
import { realpathSync } from 'node:fs';

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/** `.env` or `.env.<suffix>` as a whole path segment or word; the template-style suffixes are not secrets. */
const DOTENV = /(?:^|[\s/\\'"=:;|&<>()])(\.env(?:\.[A-Za-z0-9_-]+)*)(?=$|[\s/\\'";|&<>()])/g;
const SAFE_SUFFIX = /^\.env\.(?:example|sample|template|dist|defaults)$/;

function strings(value: Json, found: string[] = []): string[] {
  if (typeof value === 'string') found.push(value);
  else if (Array.isArray(value)) for (const entry of value) strings(entry, found);
  else if (value !== null && typeof value === 'object') for (const entry of Object.values(value)) strings(entry, found);
  return found;
}

/** The first dotenv file name a tool input mentions, or undefined. Pure; the handler contract's `tool.input` (or `tool.native.input` for an opaque tool) goes in. */
export function findDotenvAccess(toolInput: Json): string | undefined {
  for (const text of strings(toolInput)) {
    for (const match of text.matchAll(DOTENV)) if (!SAFE_SUFFIX.test(match[1])) return match[1];
  }
  return undefined;
}

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk as Buffer));
  return Buffer.concat(chunks).toString('utf8');
}

/** Compared by real path: a symlinked install directory (for example /tmp on macOS) must not make the guard silently do nothing. */
const isEntryPoint = (): boolean => {
  if (process.argv[1] === undefined) return true;
  try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return true; }
};

if (isEntryPoint()) {
  try {
    const envelope = JSON.parse(await readStdin()) as { tool?: { input?: Json; native?: { input?: Json } } };
    // The selector is every tool, so an opaque tool (no canonical input) is checked through its native input too.
    const inputs = [envelope.tool?.input, envelope.tool?.native?.input].filter((input): input is Json => input !== undefined);
    const found = inputs.map(findDotenvAccess).find(name => name !== undefined);
    if (found) console.log(JSON.stringify({ schemaVersion: 1, decision: 'deny', reason: `Blocked: ${found} may hold secrets; read the variable names from .env.example instead.` }));
  } catch (error) { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; }
}
