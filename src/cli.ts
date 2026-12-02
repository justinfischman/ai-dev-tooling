#!/usr/bin/env node
import path from 'node:path';
import { homedir } from 'node:os';
import { readFile } from 'node:fs/promises';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { withSource } from './lib/source.js';
import { packageProfiles, type ProfileProvider, loadHarnessFile } from './lib/harness.js';
import { loadProfileFileTools } from './lib/profile-loader.js';
import { extensionRegistry } from './lib/extensions.js';
import { loadContract, loadHarnessSchema } from './lib/contracts.js';
import { KINDS, type Kind, type InstallationScope } from './types.js';
import { createEntity } from './lib/authoring.js';
import { entityId } from './lib/validation.js';
import { ProfileChecker, schemaVersionNotes } from './lib/profile-checker.js';
import { applyPlan, checkUpdates, installationStatus, installationStatuses, listInstallations, planConnect, planInstall, planRemove, planUpdate, summarizePlan, type Plan } from './lib/installation.js';
import { recoverInstallation } from './lib/storage.js';
import { describeTools, reverseTool, toolCoverageProblems } from './lib/tool-names.js';
import { reportUsage } from './lib/usage.js';
import { UsageFilter } from './lib/usage-filter.js';
import type { SourceSpec } from './types.js';

const HELP = `ai-dev-tooling — portable coding-agent tooling

  harnesses
  describe <${[...KINDS, 'harness'].join('|')}>
  tools (--harness <name> | --profile <file>) [<tool-id>...] [--reverse <native-name>] [--check]
  create <source-root> <kind:name> --description <text> [--body-file <file>]
  list <source> [--source-root <subdirectory>] [--ref <git-ref>]
  install <source> <kind:name...> --harness <name> [--all] [--dry-run]
  status [--harness <name>] [--check-updates]
  update [--harness <name>] [--dry-run]
  remove [--harness <name>] <kind:name...> [--all] [--dry-run]
  connect --target <project-directory> [--update] [--dry-run]
  recover
  usage [--harness <name>] [--target <root>] [--top <n>] [--since <time>] [--project <dir>]

Kinds: ${KINDS.join(', ')}. Quote wildcards: 'skill:*'.
Harnesses: one per profile (list them with the harnesses command); each has project and global layouts.
--harness <name> is required wherever a harness applies; there is no default.
--register-profile|--register-preset|--register-kind <file> (repeatable; tools, install, status, update, remove, connect, recover, usage) make a profile, preset or kind contract available to extends:, import: and transforms by id; --profile <file> registers itself and the presets/ folder next to it.
A directory can hold several harnesses, each with its own state. With --home alone, status, update and remove infer the harness when exactly one is installed there; with several, status lists them all and update and remove need --harness. Without --home, or with --target or --scope, --harness is always required.
Sources: local collection root, https://, ssh:// or file:// Git repository.
--bundled uses the packaged collection instead of a source argument.
--home <directory> selects the managed artifact directory.
Default home: ~/.local/share/ai-dev-tooling/<harness>.
Installation only builds artifacts when --home is used or no destination is given.
--scope project|global installs directly; --target overrides its default root.
Without --scope, --target selects the project layout.
Use the same --scope and --target for status, update, remove and recover.
connect applies artifacts to a target; --scope global selects its global layout.
Options: --json, --dry-run; create also accepts --version and repeated --dependency.
Authoring contract and lifecycle guide: ${fileURLToPath(new URL('./README.md', import.meta.url))}
`;

/** Files named by the repeatable registration options, in command-line order. */
interface Registrations { profiles: string[]; presets: string[]; kinds: string[] }
interface Arguments { command: string; positionals: string[]; values: Map<string, string>; flags: Set<string>; dependencies: string[]; registrations: Registrations }
const valueOptions = ['home', 'scope', 'target', 'harness', 'source-root', 'ref', 'description', 'body-file', 'dependency', 'version', 'top', 'since', 'project', 'reverse', 'profile', 'register-profile', 'register-preset', 'register-kind'];
const registerOptions = ['register-profile', 'register-preset', 'register-kind'];
const flagOptions = ['check', 'json', 'dry-run', 'all', 'bundled', 'update', 'replace', 'check-updates', 'help'];
const allowed: Record<string, string[]> = {
  harnesses: [], describe: [], tools: ['harness', 'profile', 'reverse', 'check', ...registerOptions], create: ['description', 'body-file', 'dependency', 'version'],
  list: ['bundled', 'source-root', 'ref'],
  install: ['home', 'scope', 'target', 'bundled', 'source-root', 'ref', 'harness', 'all', 'update', 'replace', 'dry-run', ...registerOptions],
  status: ['home', 'scope', 'target', 'harness', 'check-updates', ...registerOptions], update: ['home', 'scope', 'target', 'harness', 'dry-run', ...registerOptions], remove: ['home', 'scope', 'target', 'harness', 'all', 'dry-run', ...registerOptions],
  connect: ['home', 'scope', 'harness', 'target', 'update', 'dry-run', ...registerOptions], recover: ['home', 'scope', 'target', 'harness', ...registerOptions], usage: ['harness', 'target', 'top', 'since', 'project', ...registerOptions],
};

function parse(args: string[]): Arguments {
  const values = new Map<string, string>();
  const flags = new Set<string>();
  const positionals: string[] = [];
  const dependencies: string[] = [];
  const registrations: Registrations = { profiles: [], presets: [], kinds: [] };
  for (let index = 0; index < args.length; index++) {
    const argument = args[index];
    if (argument === '--') { positionals.push(...args.slice(index + 1)); break; }
    if (!argument.startsWith('-')) { positionals.push(argument); continue; }
    const name = argument.slice(2);
    if (!argument.startsWith('--') || (!valueOptions.includes(name) && !flagOptions.includes(name))) throw new Error(`Unknown option: ${argument}`);
    if (valueOptions.includes(name)) {
      const value = args[++index];
      if (!value || value.startsWith('--')) throw new Error(`Missing value for ${argument}`);
      if (name === 'dependency') dependencies.push(value);
      else if (name === 'register-profile') registrations.profiles.push(value);
      else if (name === 'register-preset') registrations.presets.push(value);
      else if (name === 'register-kind') registrations.kinds.push(value);
      else { if (values.has(name)) throw new Error(`Duplicate option: ${argument}`); values.set(name, value); }
    } else { if (flags.has(name)) throw new Error(`Duplicate option: ${argument}`); flags.add(name); }
  }
  const command = positionals.shift() ?? 'help';
  if (command !== 'help' && !allowed[command]) throw new Error(`Unknown command: ${command}`);
  if (command !== 'help') for (const option of [...values.keys(), ...flags, ...(dependencies.length ? ['dependency'] : []), ...(registrations.profiles.length ? ['register-profile'] : []), ...(registrations.presets.length ? ['register-preset'] : []), ...(registrations.kinds.length ? ['register-kind'] : [])]) {
    if (!['json', 'help'].includes(option) && !allowed[command].includes(option)) throw new Error(`--${option} is not supported by ${command}`);
  }
  return { command, positionals, values, flags, dependencies, registrations };
}

function noArguments(args: Arguments): void {
  if (args.positionals.length) throw new Error(`${args.command} takes no positional arguments`);
}

function sourceArgument(args: Arguments): SourceSpec {
  const location = args.flags.has('bundled') ? fileURLToPath(new URL('../../bundled/', import.meta.url)) : args.positionals.shift();
  if (!location) throw new Error('Source root required (or use --bundled)');
  return { location, ...(args.values.has('source-root') ? { root: args.values.get('source-root') } : {}), ...(args.values.has('ref') ? { ref: args.values.get('ref') } : {}) };
}

async function finish(plan: Plan, dryRun: boolean) {
  if (plan.conflicts.length) process.exitCode = 2;
  else if (!dryRun) await applyPlan(plan);
  return { ...summarizePlan(plan), applied: !dryRun && !plan.conflicts.length };
}

export async function main(argv: string[], profiles: ProfileProvider = packageProfiles): Promise<void> {
  if (argv.length === 1 && argv[0] === '--version') {
    const pkg = JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string };
    console.log(pkg.version); return;
  }
  const args = parse(argv);
  if (args.command === 'help' || args.flags.has('help')) { console.log(HELP); return; }
  await extensionRegistry.registerAll({ profiles: args.registrations.profiles, presets: args.registrations.presets, kinds: args.registrations.kinds });
  let harnessOption = args.values.get('harness');
  if (harnessOption === undefined && args.command === 'connect' && args.values.has('home')) {
    const installed = await listInstallations(path.resolve(args.values.get('home')!));
    if (installed.length === 1) harnessOption = installed[0].harness;
  }
  const harnessFree = ['harnesses', 'describe', 'create', 'list'].includes(args.command) || (args.command === 'tools' && args.values.has('profile'));
  const needsHarness = !harnessFree && (harnessOption !== undefined || !args.values.has('home') || ['install', 'usage', 'tools'].includes(args.command)
    || args.values.has('scope') || args.values.has('target'));
  if (needsHarness && harnessOption === undefined) throw new Error('--harness <name> is required (see the harnesses command)');
  const harness = harnessOption ?? '';
  const artifactHome = path.resolve(args.values.get('home') ?? path.join(homedir(), '.local/share/ai-dev-tooling', harness));
  const scopeValue = args.values.get('scope');
  if (scopeValue !== undefined && scopeValue !== 'project' && scopeValue !== 'global') throw new Error('--scope must be project or global');
  const scope: InstallationScope = scopeValue ?? 'project';
  const direct = scopeValue !== undefined || args.values.has('target');
  if (args.values.has('home') && direct && args.command !== 'connect') throw new Error('--home cannot be combined with a direct installation target or scope');
  const scopedTarget = direct ? (await profiles.load(harness)).installationRoot(scope, args.values.get('target')) : undefined;
  const home = args.command === 'connect' ? artifactHome : scopedTarget ?? artifactHome;
  const dryRun = args.flags.has('dry-run');
  let result: unknown;
  switch (args.command) {
    case 'harnesses': {
      noArguments(args);
      result = { harnesses: await Promise.all((await profiles.list()).map(async name => {
        const profile = await profiles.load(name);
        return profile;
      })) };
      break;
    }
    case 'describe': {
      if (args.positionals.length !== 1) throw new Error('describe requires a definition kind or harness');
      const kind = args.positionals[0];
      if (kind !== 'harness' && !KINDS.includes(kind as Kind)) throw new Error('describe requires a definition kind or harness');
      result = kind === 'harness' ? { schemaVersion: 1, kind, definition: await loadHarnessSchema() } : await loadContract(kind as Kind);
      break;
    }
    case 'tools': {
      const file = args.values.get('profile');
      if (file !== undefined && harnessOption !== undefined) throw new Error('tools: use --harness or --profile, not both');
      if (file !== undefined) await extensionRegistry.registerProfile(path.resolve(file));
      const reverse = args.values.get('reverse');
      if (file !== undefined && args.flags.has('check')) {
        const checker = await ProfileChecker.forFile(path.resolve(file));
        const found = checker.problems();
        if (found.length) throw new Error(`Profile ${path.basename(file)}:\n${found.join('\n')}`);
        const loaded = await loadProfileFileTools(path.resolve(file));
        const problems = toolCoverageProblems(loaded.name, loaded.tools);
        if (problems.length) throw new Error(`Tool coverage of ${loaded.name}:\n${problems.join('\n')}`);
        const gaps = loaded.model.coverageProblems();
        if (gaps.length) throw new Error(`Profile coverage of ${loaded.name}:\n${gaps.join('\n')}`);
        const info = [...checker.notes(), ...loaded.model.coverageInfo()];
        result = { harness: loaded.name, covered: true, ...(info.length ? { info } : {}) };
        break;
      }
      const profile = file === undefined ? await profiles.load(harness) : await loadHarnessFile(path.resolve(file));
      if (args.flags.has('check')) {
        const problems = toolCoverageProblems(profile.name, profile.tools);
        if (problems.length) throw new Error(`Tool coverage of ${profile.name}:\n${problems.join('\n')}`);
        const gaps = profile.model.coverageProblems();
        if (gaps.length) throw new Error(`Profile coverage of ${profile.name}:\n${gaps.join('\n')}`);
        const info = [...schemaVersionNotes(profile.schemaVersion), ...profile.model.coverageInfo()];
        result = { harness: profile.name, covered: true, ...(info.length ? { info } : {}) };
        break;
      }
      if (reverse !== undefined && args.positionals.length) throw new Error('tools: --reverse takes no tool ids');
      result = reverse === undefined ? describeTools(profile, args.positionals) : reverseTool(profile, reverse);
      break;
    }
    case 'create': {
      if (args.positionals.length !== 2) throw new Error('create requires a collection root and kind:name');
      const description = args.values.get('description');
      if (!description) throw new Error('create requires --description');
      result = { created: await createEntity(path.resolve(args.positionals[0]), entityId(args.positionals[1]), {
        description, version: args.values.get('version'), bodyFile: args.values.get('body-file'), dependencies: args.dependencies,
      }) };
      break;
    }
    case 'list': {
      const spec = sourceArgument(args);
      noArguments(args);
      result = await withSource(spec, async collection => ({
        valid: true, source: collection.source, revision: collection.revision,
        items: [...collection.items.values()].map(({ id, definition, dependencies }) => ({ id, version: definition.version, description: definition.description, dependencies })),
      }));
      break;
    }
    case 'install': {
      const spec = sourceArgument(args);
      result = await withSource(spec, async collection => finish(await planInstall(collection, args.positionals, {
        root: home, harness, ...(direct ? { scope, mode: 'direct' as const } : {}), all: args.flags.has('all'), update: args.flags.has('update'), replace: args.flags.has('replace'),
      }, profiles), dryRun));
      break;
    }
    case 'status': {
      noArguments(args);
      if (args.flags.has('check-updates')) { result = await checkUpdates(home, harnessOption, profiles); break; }
      const all = harnessOption === undefined ? await installationStatuses(home, profiles) : [];
      result = all.length > 1 ? { root: home, installed: true, installations: all } : await installationStatus(home, harnessOption, profiles);
      break;
    }
    case 'update': noArguments(args); result = await finish(await planUpdate(home, harnessOption, profiles), dryRun); break;
    case 'remove': result = await finish(await planRemove(home, args.positionals, args.flags.has('all'), harnessOption, profiles), dryRun); break;
    case 'connect': {
      noArguments(args);
      if (!scopedTarget) throw new Error('connect requires --target or --scope');
      result = await finish(await planConnect(home, path.resolve(scopedTarget), args.flags.has('update'), scopeValue, harnessOption, profiles), dryRun);
      break;
    }
    case 'usage': {
      noArguments(args);
      const profile = await profiles.load(harness);
      if (!profile.usage) throw new Error(`Harness ${harness} does not describe its session transcripts`);
      const top = Number(args.values.get('top') ?? 10);
      if (!Number.isInteger(top) || top < 1) throw new Error('--top must be a positive integer');
      const filter = UsageFilter.parse(args.values.get('since'), args.values.get('project'));
      result = await reportUsage(profile.usage, profile.installationRoot('global', args.values.get('target')), top, filter);
      break;
    }
    case 'recover': noArguments(args); result = { recovered: await recoverInstallation(home) }; break;
  }
  console.log(JSON.stringify(result, null, 2));
}

function invokedAsEntrypoint(): boolean {
  try { return process.argv[1] !== undefined && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url); }
  catch { return false; }
}

if (invokedAsEntrypoint()) {
  main(process.argv.slice(2)).catch((error: unknown) => {
    console.error(`ai-dev-tooling: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}
