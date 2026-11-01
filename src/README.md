# Portable definition runtime

The canonical source model has seven distinct interfaces in `src/definitions/`:
`SkillDefinition`, `RuleDefinition`, `MCPDefinition`, `PluginDefinition`,
`CommandDefinition`, `AgentDefinition`, and `HookDefinition`. Their union is `Definition`. Nested
agent requirements, permissions, invocation policies, UI metadata, discovery scopes,
and recursive JSON Schema values are first-class types, not annotations.
`EntityPackage<D>` adds loaded resources, source-relative paths, dependency closure
inputs, and a digest to one typed definition. `AgenticDevItem.package` exposes the
loaded directory entrypoint and discovered directory/file paths. Skill packages
copy arbitrary accompanying trees; harness `resourcePath` and optional
`resourceMappings` control their destinations.

## Authoritative contracts

Each YAML contract contains two independent structures: `layout` describes a
package's required entrypoint and optional resource folders/files; `definition` is
the JSON Schema for the YAML document's keys and values. These contracts drive
loading, scaffolding, introspection, and installed-snapshot validation.

- [Skill contract](contracts/skill.yaml): `skills/<name>/SKILL.yaml`
- [Rule contract](contracts/rule.yaml): `rules/<name>/RULE.yaml`
- [MCP contract](contracts/mcp.yaml): `mcp/<name>/MCP.yaml`
- [Plugin contract](contracts/plugin.yaml): `plugins/<name>/PLUGIN.yaml`
- [Command contract](contracts/command.yaml): `commands/<name>/COMMAND.yaml`
- [Agent contract](contracts/agent.yaml): `agents/<name>/AGENT.yaml`
- [Hook contract](contracts/hook.yaml): `hooks/<name>/HOOK.yaml` (each profile's `hooks` block decides how a client runs it)

Shared schema fragments live in `contracts/common.yaml`. The contract evaluator
supports the vocabulary used in these package-owned schemas. It does not execute
untrusted externally supplied validation programs. Skills' `inputSchema` values
are JSON Schema contracts preserved in generated procedure instructions and canonical copies.

```sh
ai-dev-tooling describe skill
ai-dev-tooling create ./collection skill:inspect --description 'Inspect changes'
# Edit collection/skills/inspect/SKILL.yaml and add optional owned resources.
ai-dev-tooling list ./collection
ai-dev-tooling harnesses
ai-dev-tooling install ./collection skill:inspect --harness codex --home ./artifacts --dry-run
ai-dev-tooling install ./collection skill:inspect --harness codex --home ./artifacts
ai-dev-tooling connect --home ./artifacts --target ./my-project --dry-run --harness codex
ai-dev-tooling connect --home ./artifacts --target ./my-project --harness codex
ai-dev-tooling status --home ./artifacts --check-updates
ai-dev-tooling update --home ./artifacts
ai-dev-tooling connect --home ./artifacts --target ./my-project --update --harness codex
ai-dev-tooling remove --all --target ./my-project --harness codex
ai-dev-tooling remove --all --home ./artifacts
```

The repository's `docs/definitions.md` has a field guide and actual bundled package
links for every kind. `--help` points to this guide after package installation.

## Loading and rendering

`source.ts` reads only canonical package folders with their named YAML entrypoints.
It validates required and optional paths, typed fields, dependencies, and relative
resource links. Generic `tool.yaml`, Markdown source entrypoints, and source MCP
JSON are rejected. Native Markdown, JSON, and TOML are generated outputs.

Sources may be local collection roots or HTTPS/SSH/file Git URLs. `--source-root`
selects a relative collection root; `--ref` selects a branch, tag, or commit. Git
checkouts are disposable, record their commit, and run no hooks or submodules.
Collections cannot override package-owned schemas or harness profiles.

`selection.ts` expands typed selectors and resolves transitive dependencies.
Explicit dependencies, plugin components, a command's named agent, qualified agent
capabilities, and installer-owned MCP resource references participate in the closure.
Cycles terminate. Multiple collections can contribute distinct IDs; replacing an
existing ID's provenance requires `--replace`.

`render.ts` consumes definitions and `harnesses/*.yaml`. Every harness follows the
same `HarnessDefinition` and `contracts/harness.yaml` schema, which declares native paths,
encodings, supported fields, on-demand rule paths, and resource locations. Instruction
fields become native Markdown, TOML, JSON or YAML through shared ConfigFile template methods.
MCP transport fields become native config entries through the same object/property templates. Resource links are rewritten; executable bits remain intact. Every definition also
has a byte-identical generated canonical YAML copy across harnesses. Instruction
outputs include all structured canonical fields in their active body unless the profile sets
`embedContract: false` for that kind (the shipped profiles do for rules; the canonical copy still holds them). Native fields
and companion metadata map from that same definition; advisory fields produce notes.

Codex commands become invocable skills; same-name native collisions fail. Rules
activate always, on demand, or by path. On-demand rules remain capsules rather than
always-loaded instructions. Path rules are enforced by Claude Code, installed as general instructions by
OpenCode, and rejected by Codex. Agents' capabilities describe required operations,
not inferred permission grants. Plugins compose separately owned definitions, with a
generated bundle manifest and optional assets; native plugin runtime hooks and
marketplace registration are outside this contract. MCPs may own helper scripts;
the reserved installer path token resolves to their rendered resource locations.
Unsupported transport or environment transformations fail or produce explicit notes.

## Managed lifecycle

`install --scope project|global` applies directly to the harness's declared root.
`--target` overrides that root, while retaining the chosen scope's layout. Passing
`--target` alone selects the project layout. Scope is stored in installation state;
updates, removal, dependencies, link rewriting, and configuration merging use it.
Use the same `--scope`, `--target`, and `--harness` for lifecycle commands.

Without a scope or target, `install` builds an isolated artifact tree. `--home`
selects that tree and cannot be combined with a direct installation destination.
The default artifact home is `~/.local/share/ai-dev-tooling/<harness>`; there is no
default harness, so `--harness <name>` is required wherever a harness applies (list
profiles with `harnesses`). `connect --home <artifacts> --scope global --target <directory>` can
apply an artifact snapshot using the global layout; omit scope for project layout.
MCP services, authentication, and project trust are never executed or changed by
the installer.

All results are JSON. Use `kind:name`, quoted typed wildcards, or `--all`.
`status --check-updates` reads recorded sources and compares content digests, even
when versions are unchanged. `update` refreshes explicit roots and prunes orphan
dependencies while preserving shared selections. Connections are independent
snapshots; re-run `connect --update` to refresh a project, or explicitly `update
--home <connected-project>`. `remove --all --target` disconnects a project: it removes the managed output and, once nothing is left, that harness's state file.

`.ai-dev-tooling/state/<harness>.yaml` (one per harness; lock and journal stay per root) uses schema version 4, storing each validated typed
definition and its owned resource snapshot, provenance, explicit roots, profile
hash, and output ownership. A legacy `.ai-dev-tooling/state.yaml` (schema 3) is read and migrated on the next write of the same harness; a
different harness is refused naming the legacy one. Other versions are rejected. An emptied state file is deleted. Unmanaged files are never adopted implicitly.

Ownership is per generated file, managed instruction block section, or MCP configuration
entry. The `AGENTS.md` block is composed (`src/lib/instruction-block.ts`): one begin/end marker pair, rule sections each
introduced by a `<!--adt-->` line and sorted by rule name; a rule several harnesses install appears once, and state records
per-rule `{name, digest}`. An edited section is a conflict for every harness that lists it. Personal surrounding instructions and unrelated config settings remain.
Actual config edits may normalize formatting; semantic no-ops retain exact bytes.
Edited managed files, modes, blocks, or config entries block overwrite and removal.

`storage.ts` uses an exclusive lock, optimistic byte/mode preconditions, atomic
per-file replacements, and a rollback journal. Ordinary failures roll back;
interrupted transactions require `recover --home <directory>` followed by a fresh
plan. Recovery refuses live locks and preserves unexpected post-interruption edits.
Multiple file writes are recoverable, not an atomic filesystem snapshot. Monitoring
is explicit status checks; no background watcher is installed.

## Implementation and verification

- `definitions/`: seven public document interfaces and their discriminated union.
- `hooks/`: hook vocabulary (`EventCatalog`), validation rules, the read-only view of a profile's `hooks` block (`profile/`), projection (compatibility, registration, emitters, runner installation; `projection/`) and the composition root; see [hooks/README.md](hooks/README.md).
- `contracts/`, `lib/contracts.ts`: document schemas, layout contracts, validation,
  scaffolding inputs, and package dependency extraction.
- `lib/source.ts`, `lib/selection.ts`: source snapshots, references, closure.
- `lib/harness.ts`, `lib/render.ts`: native output assembly and declarative profile loading.
- `models/config-file.ts`, `models/config-file-template.ts`: reference/literal handlers and recursive field derivation.
- `models/harness-file.ts`, `models/agentic-dev-item-file.ts`: configuration subclasses.
- `models/harness.ts`, `models/agentic-dev-item.ts`: loaded harness/item objects.
- `config-types.ts`, `lib/actions.ts`: typed templates and the `{name:arg}` runtime actions.
- `runtime/`: the portable hook runner, compiled and copied into each installed hook; see [runtime/README.md](runtime/README.md).
- `lib/config-merge.ts`: entry and group ownership strategies for shared native config files.
- `lib/installation.ts`, `lib/storage.ts`: planning, ownership, updates, recovery.
- `lib/authoring.ts`, `cli.ts`: validated authoring and CLI commands.

`npm run build` compiles strict TypeScript, copies contracts and profiles, builds
capsule helpers, removes orphan compiler outputs, and marks the CLI executable.
`npm run check` verifies types, every bundled definition, and packaged profiles.
`npm test` covers each kind's schema/layout boundaries, all harnesses, source
snapshots, lifecycle, conflicts, recovery, and an offline packed installation outside
the checkout. Tests use temporary roots and never personal harness directories.

The CLI exports `main(argv, profiles?)` for programmatic dispatch. Importing it does not execute the command or assume the host’s first argument is a real file; direct executable invocation retains the normal error/exit behavior.
