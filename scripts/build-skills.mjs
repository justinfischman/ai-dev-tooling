import { readdir, readFile, mkdir, writeFile, lstat } from 'node:fs/promises';
import { resolve, join, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
export { parsePrompt } from './skill-document.mjs';
import { parsePrompt } from './skill-document.mjs';

export const root = fileURLToPath(new URL('../', import.meta.url));

export async function validateSkill(directory) {
  const name = basename(directory);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) || name.length > 64) throw new Error(`Invalid skill name: ${name}`);
  const text = await readFile(join(directory, 'SKILL.md'), 'utf8');
  const metadata = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!metadata) throw new Error(`Missing YAML frontmatter: ${name}`);
  for (const field of ['name', 'description']) {
    if ([...metadata[1].matchAll(new RegExp(`^${field}:`, 'gm'))].length !== 1) throw new Error(`Expected exactly one ${field} field: ${name}`);
  }
  const declared = metadata?.[1].match(/^name:\s*(.+)$/m)?.[1].trim().replace(/^["']|["']$/g, '');
  if (declared !== name) throw new Error(`Skill name must match folder: ${name}`);
  const { description } = parsePrompt(text);
  const dependencyField = metadata[1].match(/^dependencies:\s*(.+)$/m);
  const dependencies = dependencyField ? JSON.parse(dependencyField[1]) : [];
  if (!Array.isArray(dependencies) || dependencies.some((dependency) => typeof dependency !== 'string') || new Set(dependencies).size !== dependencies.length) throw new Error(`Invalid dependencies: ${name}`);
  dependencies.sort();
  for (const duplicate of ['agents', 'commands']) {
    try { await lstat(join(directory, 'references', duplicate)); throw new Error(`Duplicate bundled role definitions: ${name}/references/${duplicate}`); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  if (description.length > 1024 || !description.trim()) throw new Error(`Invalid description: ${name}`);
  async function inspect(path) {
    for (const entry of await readdir(path, { withFileTypes: true })) {
      const target = join(path, entry.name);
      if ((await lstat(target)).isSymbolicLink()) throw new Error(`Skill contains a symlink: ${target}`);
      if (entry.isDirectory()) await inspect(target);
      else if (entry.name.endsWith('.md')) {
        const content = (await readFile(target, 'utf8')).replace(/^```[^\n]*\n[\s\S]*?^```\s*$/gm, '');
        // Validate actual Markdown links, including links inside supporting documents.
        for (const match of content.matchAll(/\[[^\]\n]+\]\(([^)\s]+)\)/g)) {
          const link = match[1].split('#')[0];
          if (!link || /^(?:[a-z]+:|\/|~|\$|\{)/i.test(link)) continue;
          const resolved = resolve(dirname(target), decodeURIComponent(link));
          if (!resolved.startsWith(resolve(directory) + '/')) throw new Error(`Link escapes skill: ${target}: ${link}`);
          try { await lstat(resolved); } catch (error) {
            if (error.code === 'ENOENT') throw new Error(`Missing skill resource: ${target}: ${link}`);
            throw error;
          }
        }
      }
    }
  }
  await inspect(directory);
  return { name, path: `skills/${name}`, description, dependencies };
}

export async function buildSkills({ check = false, only, repository = root } = {}) {
  const entries = await readdir(join(repository, 'skills'), { withFileTypes: true });
  const skills = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory() || (only && entry.name !== only)) continue;
    skills.push(await validateSkill(join(repository, 'skills', entry.name)));
  }
  if (!skills.length) throw new Error('No matching skills');
  const available = new Set(entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name));
  for (const skill of skills) for (const dependency of skill.dependencies) {
    if (!available.has(dependency)) throw new Error(`Unknown dependency: ${skill.name} -> ${dependency}`);
  }
  const byName = new Map(skills.map((skill) => [skill.name, skill]));
  const visited = new Set();
  const visiting = new Set();
  function visit(name) {
    if (visiting.has(name)) throw new Error(`Circular skill dependency: ${name}`);
    if (visited.has(name)) return;
    visiting.add(name);
    for (const dependency of byName.get(name)?.dependencies ?? []) visit(dependency);
    visiting.delete(name);
    visited.add(name);
  }
  for (const skill of skills) visit(skill.name);
  if (!only) {
    const outputs = new Map([
      ['.skills/manifest.json', JSON.stringify({ name: 'ai-dev-tooling', version: '1.0.0', skills }, null, 2) + '\n'],
      ['INDEX.md', '# Package catalog\n\nInstall with `npx skills add . --skill <name> --copy`. Use `--global` for user scope.\n\n' + skills.map(skill => `- [${skill.name}](${skill.path}/SKILL.md): ${skill.description}${skill.dependencies.length ? ` Dependencies: ${skill.dependencies.join(', ')}.` : ''}`).join('\n') + '\n'],
    ]);
    for (const [path, content] of outputs) {
      const target = join(repository, path);
      let current;
      try { current = await readFile(target, 'utf8'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
      if (current === content) continue;
      if (check) throw new Error(`Catalog is stale: ${path}`);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, content);
    }
  }
  return skills.length;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.some(arg => arg !== '--check')) throw new Error('Usage: node scripts/build-skills.mjs [--check]');
  console.log(`${await buildSkills({ check: args.includes('--check') })} portable skills validated`);
}
