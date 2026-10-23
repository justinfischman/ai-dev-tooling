#!/usr/bin/env node
import path from 'node:path';
import { homedir } from 'node:os';
import { readFile } from 'node:fs/promises';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { withSource } from './lib/source.js';
import { harnessNames, loadHarness } from './lib/harness.js';
import { loadContract, loadHarnessSchema } from './lib/contracts.js';
import { KINDS, type Kind, type InstallationScope } from './types.js';
import { createEntity } from './lib/authoring.js';
import { entityId } from './lib/validation.js';
import { applyPlan, checkUpdates, installationStatus, installationStatuses, listInstallations, planConnect, planInstall, planRemove, planUpdate, summarizePlan, type Plan } from './lib/installation.js';
import { recoverInstallation } from './lib/storage.js';
import { reportUsage } from './lib/usage.js';
import type { SourceSpec } from './types.js';

const HELP = `ai-dev-tooling — portable coding-agent tooling

  harnesses
  describe <${[...KINDS, 'harness'].join('|')}>
  create <source-root> <kind:name> --description <text> [--body-file <file>]
  list <source> [--source-root <subdirectory>] [--ref <git-ref>]
  validate <source> ...                          deprecated: use list
  install <source> <kind:name...> --harness <name> [--all] [--dry-run]
  plan <source> <kind:name...> ...               deprecated: use install --dry-run
  status [--harness <name>] [--check-updates]
  update [--harness <name>] [--dry-run]
  remove [--harness <name>] <kind:name...> [--all] [--dry-run]
  connect --target <project-directory> [--update] [--dry-run]
  disconnect --target <project-directory> [--dry-run]   deprecated: use remove --all --target <project-directory>
  recover
  usage [--harness <name>] [--target <root>] [--top <n>]

Kinds: ${KINDS.join(', ')}. Quote wildcards: 'skill:*'.
Harnesses: one per profile (list them with the harnesses command); each has project and global layouts.
--harness <name> is required wherever a harness applies; there is no default.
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

interface Arguments { command: string; positionals: string[]; values: Map<string, string>; flags: Set<string>; dependencies: string[] }
const valueOptions = ['home', 'scope', 'target', 'harness', 'source-root', 'ref', 'description', 'body-file', 'dependency', 'version', 'top'];
const deprecations: Record<string, string> = { plan: 'install --dry-run', validate: 'list', disconnect: 'remove --all' };
const flagOptions = ['json', 'dry-run', 'all', 'bundled', 'update', 'replace', 'check-updates', 'help'];
const allowed: Record<string, string[]> = {
  harnesses: [], describe: [], create: ['description', 'body-file', 'dependency', 'version'],
  validate: ['bundled', 'source-root', 'ref'], list: ['bundled', 'source-root', 'ref'],
  plan: ['home', 'scope', 'target', 'bundled', 'source-root', 'ref', 'harness', 'all', 'update', 'replace', 'dry-run'],
  install: ['home', 'scope', 'target', 'bundled', 'source-root', 'ref', 'harness', 'all', 'update', 'replace', 'dry-run'],
  status: ['home', 'scope', 'target', 'harness', 'check-updates'], update: ['home', 'scope', 'target', 'harness', 'dry-run'], remove: ['home', 'scope', 'target', 'harness', 'all', 'dry-run'],
  connect: ['home', 'scope', 'harness', 'target', 'update', 'dry-run'], disconnect: ['home', 'scope', 'harness', 'target', 'dry-run'], recover: ['home', 'scope', 'target', 'harness'], usage: ['harness', 'target', 'top'],
};

function parse(args: string[]): Arguments {
  const values = new Map<string, string>();
  const flags = new Set<string>();
  const positionals: string[] = [];
  const dependencies: string[] = [];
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
      else { if (values.has(name)) throw new Error(`Duplicate option: ${argument}`); values.set(name, value); }
    } else { if (flags.has(name)) throw new Error(`Duplicate option: ${argument}`); flags.add(name); }
  }
  const command = positionals.shift() ?? 'help';
  if (command !== 'help' && !allowed[command]) throw new Error(`Unknown command: ${command}`);
  if (command !== 'help') for (const option of [...values.keys(), ...flags, ...(dependencies.length ? ['dependency'] : [])]) {
    if (!['json', 'help'].includes(option) && !allowed[command].includes(option)) throw new Error(`--${option} is not supported by ${command}`);
  }
  return { command, positionals, values, flags, dependencies };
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

export async function main(argv: string[]): Promise<void> {
  if (argv.length === 1 && argv[0] === '--version') {
    const pkg = JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string };
    console.log(pkg.version); return;
  }
  const args = parse(argv);
  if (args.command === 'help' || args.flags.has('help')) { console.log(HELP); return; }
  const replacement = deprecations[args.command];
  if (replacement) {
    process.stderr.write(`${args.command} is deprecated; use ${replacement}\n`);
    if (args.command === 'plan') { args.command = 'install'; args.flags.add('dry-run'); }
    else if (args.command === 'validate') args.command = 'list';
  }
  let harnessOption = args.values.get('harness');
  if (harnessOption === undefined && ['connect', 'disconnect'].includes(args.command) && args.values.has('home')) {
    const installed = await listInstallations(path.resolve(args.values.get('home')!));
    if (installed.length === 1) harnessOption = installed[0].harness;
  }
  const harnessFree = ['harnesses', 'describe', 'create', 'list', 'validate'].includes(args.command);
  const needsHarness = !harnessFree && (harnessOption !== undefined || !args.values.has('home') || ['install', 'usage'].includes(args.command)
    || args.values.has('scope') || args.values.has('target'));
  if (needsHarness && harnessOption === undefined) throw new Error('--harness <name> is required (see the harnesses command)');
  const harness = harnessOption ?? '';
  const artifactHome = path.resolve(args.values.get('home') ?? path.join(homedir(), '.local/share/ai-dev-tooling', harness));
  const scopeValue = args.values.get('scope');
  if (scopeValue !== undefined && scopeValue !== 'project' && scopeValue !== 'global') throw new Error('--scope must be project or global');
  const scope: InstallationScope = scopeValue ?? 'project';
  const direct = scopeValue !== undefined || args.values.has('target');
  if (args.values.has('home') && direct && !['connect', 'disconnect'].includes(args.command)) throw new Error('--home cannot be combined with a direct installation target or scope');
  const scopedTarget = direct ? (await loadHarness(harness)).installationRoot(scope, args.values.get('target')) : undefined;
  const home = ['connect', 'disconnect'].includes(args.command) ? artifactHome : scopedTarget ?? artifactHome;
  const dryRun = args.flags.has('dry-run');
  let result: unknown;
  switch (args.command) {
    case 'harnesses': {
      noArguments(args);
      result = { harnesses: await Promise.all((await harnessNames()).map(async name => {
        const profile = await loadHarness(name);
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
      }), dryRun));
      break;
    }
    case 'status': {
      noArguments(args);
      if (args.flags.has('check-updates')) { result = await checkUpdates(home, harnessOption); break; }
      const all = harnessOption === undefined ? await installationStatuses(home) : [];
      result = all.length > 1 ? { root: home, installed: true, installations: all } : await installationStatus(home, harnessOption);
      break;
    }
    case 'update': noArguments(args); result = await finish(await planUpdate(home, harnessOption), dryRun); break;
    case 'remove': result = await finish(await planRemove(home, args.positionals, args.flags.has('all'), harnessOption), dryRun); break;
    case 'connect': case 'disconnect': {
      noArguments(args);
      const target = scopedTarget;
      if (!target) throw new Error(`${args.command} requires --target or --scope`);
      if (args.command === 'disconnect') {
        const status = await installationStatus(path.resolve(target), harnessOption);
        if (!status.installed || status.mode !== 'connected') throw new Error('Target is not a managed connection');
      }
      result = await finish(args.command === 'connect' ? await planConnect(home, path.resolve(target), args.flags.has('update'), scopeValue, harnessOption) :
        await planRemove(path.resolve(target), [], true, harnessOption), dryRun);
      break;
    }
    case 'usage': {
      noArguments(args);
      const profile = await loadHarness(harness);
      if (!profile.usage) throw new Error(`Harness ${harness} does not describe its session transcripts`);
      const top = Number(args.values.get('top') ?? 10);
      if (!Number.isInteger(top) || top < 1) throw new Error('--top must be a positive integer');
      result = await reportUsage(profile.usage, profile.installationRoot('global', args.values.get('target')), top);
      break;
    }
    case 'recover': noArguments(args); result = { recovered: await recoverInstallation(home) }; break;
  }
  console.log(JSON.stringify(result, null, 2));
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error: unknown) => {
    console.error(`ai-dev-tooling: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}
