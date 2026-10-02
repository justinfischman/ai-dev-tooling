#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { configPaths, transformConfig } from './agent-cleanup-config.mjs';

const repository = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const digest = (value) => createHash('sha256').update(value).digest('hex');
const exists = async (file) => fs.lstat(file).catch((error) => { if (error.code === 'ENOENT') return null; throw error; });
const normalize = (text) => text.replace(/<!-- Portable skill; edit this capsule directly\. -->\s*/g, '').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trim().replace(/\r\n/g, '\n');
const clients = ['.claude', '.codex', '.agents', '.cursor', '.gemini', '.aider', '.continue', '.windsurf', '.copilot', '.opencode'];

export async function provenance() {
  const data = JSON.parse(await fs.readFile(path.join(repository, 'scripts/agent-cleanup-provenance.json'), 'utf8'));
  return { hashes: new Set(data.hashes), bodies: new Set(data.bodies), migratedCommands: new Set(data.migratedCommands) };
}

async function safeParents(home, relative) {
  if ((await fs.lstat(home)).isSymbolicLink()) throw new Error(`Refusing symlink home: ${home}`);
  if (path.isAbsolute(relative) || relative.split(path.sep).includes('..')) throw new Error(`Unsafe path: ${relative}`);
  let current = home;
  for (const component of relative.split(path.sep).slice(0, -1)) {
    current = path.join(current, component);
    const stat = await exists(current);
    if (stat?.isSymbolicLink()) throw new Error(`Refusing symlink parent: ${current}`);
  }
}

async function owned(file, evidence) {
  const stat = await fs.lstat(file);
  if (stat.isSymbolicLink()) {
    const target = await fs.readlink(file);
    const resolved = path.resolve(path.dirname(file), target);
    return resolved.startsWith(`${repository}${path.sep}`) && await exists(resolved) ? 'repository symlink' : null;
  }
  if (!stat.isFile()) return null;
  const buffer = await fs.readFile(file);
  if (evidence.hashes.has(digest(buffer))) return 'exact repository content';
  const text = buffer.toString();
  const migrated = text.match(/^name:\s*["']?source-command-([a-z0-9-]+)/m)?.[1];
  if (migrated && evidence.migratedCommands?.has(migrated) && text.includes('migrated source command')) return 'migrated command capsule';
  const body = normalize(text);
  if (evidence.bodies.has(digest(body))) return 'repository instruction body';
  const instructions = text.match(/developer_instructions\s*=\s*"""([\s\S]*?)"""/);
  if (instructions && evidence.bodies.has(digest(normalize(instructions[1])))) return 'generated agent profile';
  return null;
}

export async function inventory(home, evidence) {
  const actions = [];
  const review = [];
  for (const client of clients) {
    const root = path.join(home, client);
    if (!(await exists(root))) continue;
    if ((await fs.lstat(root)).isSymbolicLink()) { review.push(`${client}: symlink root skipped`); continue; }
    for (const kind of ['skills', 'commands', 'agents', 'rules', 'hooks']) {
      const directory = path.join(root, kind);
      const stat = await exists(directory);
      if (!stat) continue;
      if (stat.isSymbolicLink()) { review.push(`${client}/${kind}: symlink directory skipped`); continue; }
      if (!stat.isDirectory()) continue;
      for (const name of await fs.readdir(directory)) {
        if (name.startsWith('.')) continue;
        const relative = path.join(client, kind, name);
        const candidate = path.join(home, relative);
        const itemStat = await fs.lstat(candidate);
        const entry = itemStat.isDirectory() ? path.join(candidate, 'SKILL.md') : candidate;
        if (!(await exists(entry))) continue;
        const reason = await owned(entry, evidence);
        if (reason && itemStat.isDirectory()) {
          const descendants = await fs.readdir(candidate);
          if (descendants.some((name) => name !== 'SKILL.md')) { review.push(`${relative}: additional resources preserved for review`); continue; }
        }
        if (reason) actions.push({ path: relative, reason });
        else review.push(relative);
      }
    }
  }
  const globalRuleTexts = [];
  for (const name of ['claude', 'gemini', 'cursor', 'copilot', 'windsurf']) {
    const sections = ['core', 'design', 'python', 'typescript', 'security-git', 'devlang'];
    const rules = await Promise.all(sections.map((section) => fs.readFile(path.join(repository, 'skills', `rule-global-${name}`, 'references', `${section}.md`), 'utf8')));
    globalRuleTexts.push(rules.join(''));
  }
  for (const relative of configPaths) {
    try { await safeParents(home, relative); } catch (error) { review.push(error.message); continue; }
    const file = path.join(home, relative);
    const stat = await exists(file);
    if (!stat) continue;
    if (!stat.isFile() || stat.isSymbolicLink()) { review.push(`${relative}: non-regular config skipped`); continue; }
    const content = await fs.readFile(file, 'utf8');
    const removableHookPaths = new Set(actions.filter((action) => action.path.includes('/hooks/')).map((action) => action.path));
    const result = transformConfig(relative, content, { home, globalRuleTexts, removableHookPaths });
    review.push(...result.warnings.map((warning) => `${relative}: ${warning}`));
    if (result.content !== content) actions.push({ path: relative, reason: result.reasons.join('; '), content: result.content, after: digest(result.content) });
  }
  return { actions, review };
}

async function fingerprint(file) {
  const stat = await fs.lstat(file);
  if (stat.isSymbolicLink()) return digest(`link:${await fs.readlink(file)}`);
  if (stat.isFile()) return digest(await fs.readFile(file));
  const names = (await fs.readdir(file)).sort();
  const children = [];
  for (const name of names) children.push([name, await fingerprint(path.join(file, name))]);
  return digest(JSON.stringify(children));
}

export async function apply(home, actions, backup) {
  for (const action of actions) { await safeParents(home, action.path); action.before = await fingerprint(path.join(home, action.path)); }
  await fs.mkdir(backup, { recursive: true, mode: 0o700 });
  const manifest = { version: 1, home, actions: actions.map(({ content, ...action }) => action) };
  await fs.writeFile(path.join(backup, 'manifest.json'), JSON.stringify(manifest, null, 2), { mode: 0o600 });
  for (const action of actions) {
    const source = path.join(home, action.path);
    const destination = path.join(backup, 'files', action.path);
    await fs.mkdir(path.dirname(destination), { recursive: true, mode: 0o700 });
    await fs.cp(source, destination, { recursive: true, dereference: false, verbatimSymlinks: true });
    if (await fingerprint(source) !== action.before || await fingerprint(destination) !== action.before) throw new Error(`Backup mismatch: ${action.path}`);
  }
  for (const action of actions) {
    await safeParents(home, action.path);
    if (await fingerprint(path.join(home, action.path)) !== action.before) throw new Error(`Changed during cleanup: ${action.path}`);
    if (action.content !== undefined) {
      const temporary = path.join(home, `${action.path}.cleanup-${process.pid}`);
      await fs.writeFile(temporary, action.content, { mode: 0o600, flag: 'wx' });
      await fs.rename(temporary, path.join(home, action.path));
    } else await fs.rm(path.join(home, action.path), { recursive: true });
  }
  return backup;
}

export async function restore(backup) {
  const manifest = JSON.parse(await fs.readFile(path.join(backup, 'manifest.json'), 'utf8'));
  if (manifest.version !== 1 || !path.isAbsolute(manifest.home) || !Array.isArray(manifest.actions)) throw new Error('Invalid backup manifest');
  for (const action of manifest.actions) {
    await safeParents(manifest.home, action.path);
    const target = path.join(manifest.home, action.path);
    if (await exists(target)) {
      const current = await fingerprint(target);
      if (current === action.before) { action.skip = true; }
      else if (!action.after || current !== action.after) throw new Error(`Restore conflict: ${target}`);
    }
    await safeParents(backup, path.join('files', action.path));
    if (await fingerprint(path.join(backup, 'files', action.path)) !== action.before) throw new Error(`Corrupt backup: ${action.path}`);
  }
  for (const action of manifest.actions) {
    if (action.skip) continue;
    const target = path.join(manifest.home, action.path);
    await fs.mkdir(path.dirname(target), { recursive: true });
    if (action.after) await fs.rm(target, { force: true });
    await fs.cp(path.join(backup, 'files', action.path), target, { recursive: true, dereference: false, verbatimSymlinks: true, errorOnExist: true, force: false });
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === '--restore' && args.length === 2) { await restore(path.resolve(args[1])); console.log('Restored backup.'); return; }
  if (args.some((arg) => !['--apply', '--dry-run'].includes(arg)) || args.includes('--apply') && args.includes('--dry-run')) throw new Error('Usage: node scripts/cleanup-agent-installations.mjs [--dry-run | --apply | --restore BACKUP]');
  const home = os.homedir();
  const plan = await inventory(home, await provenance());
  for (const action of plan.actions) console.log(`${args.includes('--apply') ? (action.content !== undefined ? 'EDIT' : 'REMOVE') : (action.content !== undefined ? 'WOULD EDIT' : 'WOULD REMOVE')} ${action.path} (${action.reason})`);
  for (const item of plan.review) console.log(`PRESERVE / REVIEW ${item}`);
  console.log(`${plan.actions.length} cleanup actions identified; ${plan.review.length} preservation/review items.`);
  if (args.includes('--apply') && plan.actions.length) {
    const backup = path.join(home, `.ai-dev-tooling/backups/${new Date().toISOString().replace(/[:.]/g, '-')}`);
    await apply(home, plan.actions, backup);
    console.log(`Backup: ${backup}\nRestore: node scripts/cleanup-agent-installations.mjs --restore '${backup}'`);
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((error) => { console.error(error.message); process.exitCode = 1; });
