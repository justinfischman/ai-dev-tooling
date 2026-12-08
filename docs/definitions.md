# Definition types and package layouts

Tools are referenced only as `$tools.<id>` or `$tools.mcp.<server>.<operation>` ([ADR-0017](adr/0017-canonical-tool-references-and-shapes.md), names per client in [tool-names.md](tool-names.md)); definitions use canonical tool references; providers own payload schemas (ADR-0020).

A **definition** is a skill, rule, MCP, bundle, command, or agent. Each has a
separate TypeScript interface, a YAML document schema, and a package layout.
`EntityPackage<Definition>` adds source paths, resource bytes, dependencies, and a
content digest for installation; it does not replace those six distinct types.
Hooks are not an installer kind ([ADR-0021](adr/0021-six-kinds-bundles-no-installer-hooks.md)). Native hooks are written by the consumer in the client's own settings; the installer neither interprets, adopts nor deletes them and never claims their files or settings entries. Old `plugin:`/`hook:` ids, `PLUGIN.yaml` and `HOOK.yaml` packages, and legacy installation state are rejected before any write; see [migration-hooks-removal.md](migration-hooks-removal.md).

The machine-readable contracts are in `src/contracts/<kind>.yaml`. Each contains
`layout` (required/optional files and folders) and `definition` (a JSON Schema,
written in YAML). The loader, `create`, `describe`, and persisted snapshot reader
use these contracts. Shared schema fragments live in `src/contracts/common.yaml`.
The evaluator implements the schema vocabulary used by these package-owned
contracts; it is not an arbitrary user-supplied JSON Schema execution engine.

```sh
ai-dev-tooling describe skill
ai-dev-tooling describe rule
ai-dev-tooling describe mcp
ai-dev-tooling describe bundle
ai-dev-tooling describe command
ai-dev-tooling describe agent
ai-dev-tooling describe harness
```

## How the kinds fit together

Dependencies point one way, from the role down to the capability. Each kind owns one thing.

| Kind | Owns | May depend on |
|---|---|---|
| Tool | One capability and its shape (shared catalog, harness profile or MCP). | nothing |
| MCP | A group of tools and how to connect. No usage advice. | nothing |
| Rule | A constraint: always-on or path-scoped text. Does not grant tools. | rules |
| Skill | A procedure: how and when to use things. A usage skill depends on its MCP and grants the tools it explains. | MCPs, rules, skills |
| Bundle | A set of components that ship together for one purpose. Create one only when three or more agents share the set. | skills, rules, MCPs, bundles |
| Agent | A role: prompt, portable tools, and the skills or bundles it uses. It names no tool except portable ones. | bundles, skills, rules |

- An agent reaches a tool through a usage skill (`workspace-read`, `workspace-edit`, `workspace-shell`, `library-documentation`, `codebase-graph-access`), never by listing it. A skill grants with `agents: ['@dependents']` ([ADR-0024](adr/0024-dependents-grant-target.md)), so skills carry no agent names. `*` is for tools every agent needs.
- One usage skill per tool family, never per agent.
- A bundle never contains an agent its own members depend on; a role bundle that installs an agent plus its kit is a separate top-level bundle that nothing depends on (`global-defaults` is one: ten agents, `engineering-kit`, `evidence-kit`, `mcp:context7` and nine always-on rules).

## Shared identity

Every definition requires `schemaVersion: 1`, its literal `kind`, `name`,
`description`, and `version`. Names are lowercase slugs matching the package
folder. Optional `dependencies` is an array of `kind:name` IDs. Optional
`annotations` holds opaque discovery or authoring metadata; it never replaces
kind-specific fields or changes native permissions. Known behavioral fields cannot be hidden there. Unknown top-level fields
are rejected. A collection must contain every referenced dependency.

Each package requires exactly its named YAML entrypoint. Resource directories are
optional, may be empty, and may contain nested regular files. `README.md` and
`LICENSE` are optional files in every package. Skills are loaded as whole directory packages: every accompanying file and
subdirectory is discovered, including empty directories and arbitrary names. No
folder list belongs in `SKILL.yaml`. Other kinds enforce their listed layouts.
Symlinks, special files, and directories where required files belong are rejected.

| Kind | Required entrypoint | Optional recursive resource folders | Additional required YAML fields |
| --- | --- | --- | --- |
| Skill | `skills/<name>/SKILL.yaml` | Any discovered subdirectories | `instructions`, `inputSchema`, `keywords` |
| Rule | `rules/<name>/RULE.yaml` | `references`, `templates`, `scripts`, `assets` | `instructions`, `activation` |
| MCP | `mcp/<name>/MCP.yaml` | `scripts`, `assets` | `transport` |
| Bundle | `bundles/<name>/BUNDLE.yaml` | none (optional `README.md`, `LICENSE`) | `components` |
| Command | `commands/<name>/COMMAND.yaml` | `references`, `templates`, `scripts`, `assets` | `prompt` |
| Agent | `agents/<name>/AGENT.yaml` | `references`, `assets` | `instructions` |

## Skill

An optional `grants` field lends tools to installed agents (see [Grants](#grants-skills-and-rules-lend-tools)).

The loaded `AgenticDevItem.package` describes the directory with `type`,
`entrypoint`, `directories`, and `files`. A manifest-only package has empty lists.
The canonical entrypoint is `SKILL.yaml`; harnesses generate their native
`SKILL.md`. Resource bytes and executable flags are retained, and empty directories
are installed too. Removal preserves personal files added to installed directories.

Harness `transforms.skill.path` selects the generated manifest location;
`resources.path` selects the default destination for the rest of the tree (`resourcePath` in a deprecated
`schemaVersion: 1` profile). Optional
`resources.mappings` (`resourceMappings` in v1) relocates particular files or whole subtrees. Keys are package-relative
source paths; values are installation-relative destination paths. The longest
matching source prefix wins; unmatched entries keep their relative paths under
`resources.path`. Markdown links follow the same mapping.

```yaml
transforms:
  skill:
    path: .client/skills/{name}/SKILL.md
    resources:
      path: .client/skills/{name}
      mappings:
        references: .client/knowledge/{name}
        assets/icon.png: .client/icons/{name}.png
    encoding: markdown
    fields:
      name: $skill.name
      description: $skill.description
```

A skill is a procedure with an input contract and instructions describing its
steps and expected output. `inputSchema` is a recursive JSON Schema (object or boolean); `keywords` is a
string array. Optional `argumentHint` describes the command prompt. Optional
`invocation` contains boolean `automatic` (the model may invoke the skill), `alwaysInPrompt` (the skill is worth a prompt listing on context-constrained clients) and `userInvocable` policies; optional
`interface` contains `displayName`, `shortDescription`, `defaultPrompt`, `iconSmall`,
`iconLarge`, and `brandColor`. Icon paths must resolve to owned resources. Supporting knowledge stays in references,
output shapes in templates, executable helpers in scripts, and fixtures in tests.

```text
skills/evidence-notes/
├── SKILL.yaml                 required
├── references/                optional
├── templates/                 optional
├── scripts/                   optional
├── assets/                    optional
└── tests/                     optional
```

```yaml
schemaVersion: 1
kind: skill
name: evidence-notes
description: Turn observations into verifiable evidence notes.
version: 1.0.0
dependencies: [rule:skill-execution]
keywords: [evidence, notes]
invocation: {automatic: false}
inputSchema:
  type: object
  properties:
    observations: {type: string}
  required: [observations]
instructions: |
  ## Procedure
  1. Check each observation against its source.
  2. Separate evidence, inference, and unknowns.
  ## Output
  Concise evidence notes with source locations.
```

Type: `src/definitions/skill.ts`. Actual package:
[`bundled/skills/evidence-notes/SKILL.yaml`](../bundled/skills/evidence-notes/SKILL.yaml).
For a package with both references and templates, inspect
[`bundled/skills/project-summary/`](../bundled/skills/project-summary/).

## Rule

A rule owns constraints. `activation` is exactly one of `{mode: always}`,
`{mode: on-demand}`, or `{mode: paths, paths: [glob, ...]}`. Only path activation
accepts `paths`, and its list cannot be empty. `keywords` is optional. Rules have
no input schema. An optional `grants` field lends tools to agents exactly as on a skill (see [Grants](#grants-skills-and-rules-lend-tools)). References, templates, scripts, and assets are optional.

```yaml
schemaVersion: 1
kind: rule
name: cite-evidence
description: Support technical claims with inspectable source evidence.
version: 1.0.0
activation: {mode: always}
keywords: [evidence, accuracy]
instructions: |
  Cite an inspected source for material technical claims.
  Label inferences and do not invent execution results.
```

Type: `src/definitions/rule.ts`. Actual package:
[`bundled/rules/cite-evidence/RULE.yaml`](../bundled/rules/cite-evidence/RULE.yaml).

## MCP

An MCP definition owns one server transport. `transport` is either a stdio shape
(`type`, `command`, optional `args` and `env`) or a remote shape (`type: http|sse`,
HTTP(S) `url`, optional `headers`). Command and URL fields cannot be mixed.
Environment/header maps contain strings; installer processes never expand secrets.
Optional `scope` lists discovery categories; it does not grant access. Optional boolean `disabledByDefault` keeps the server configured but off where the client can express that (OpenCode `disabled`); other profiles report it as advisory.

Optional `scripts/` can contain an owned server helper; `assets/` can contain its
non-executable resources. Nothing runs during installation.

```yaml
schemaVersion: 1
kind: mcp
name: context7
description: Context7 documentation and API search MCP server.
version: 1.0.0
transport:
  type: stdio
  command: npx
  args: [-y, '@upstash/context7-mcp@latest']
```

Type: `src/definitions/mcp.ts`. Actual package:
[`bundled/mcp/context7/MCP.yaml`](../bundled/mcp/context7/MCP.yaml).
Native MCP JSON/TOML is generated from this definition, not maintained as a second
canonical server record. Repeated skill-owned MCP declarations were consolidated.

## Bundle

A bundle is a portable composition manifest (formerly `plugin`). Its nonempty `components` array
references canonical definitions elsewhere in the collection, including other bundles, without copying
those definitions into the bundle folder. The components and their dependency closure are translated
for the target harness. A bundle carries no assets: procedural or runtime files belong to component
packages. It cannot list `hook:` components and does not represent native plugin packages, marketplace code or hooks.

Small-context discovery uses an ordinary guide skill inside the bundle, for example `skill:use-evidence-kit`. It
declares normal dependencies on the components it routes to (never on the containing bundle), is not forced into the
prompt, and gives only an intent to component to when-to-open table of at most 400 words.

```yaml
schemaVersion: 1
kind: bundle
name: evidence-kit
description: Portable evidence recording procedures, constraints, and command.
version: 1.0.0
components:
  - skill:evidence-notes
  - rule:cite-evidence
  - command:record-evidence
  - skill:use-evidence-kit
```

Type: `src/definitions/bundle.ts`. Actual package:
[`bundled/bundles/evidence-kit/BUNDLE.yaml`](../bundled/bundles/evidence-kit/BUNDLE.yaml).

## Command

A command owns an invocable `prompt`. Optional `arguments` declare a slug `name`,
`description`, and boolean `required` for each argument. `argumentHint`, `agent`,
and `model` are optional. A named agent also becomes a dependency. References,
templates, scripts, and assets are optional.

```yaml
schemaVersion: 1
kind: command
name: record-evidence
description: Record verified observations with source evidence.
version: 1.0.0
dependencies: [skill:evidence-notes]
argumentHint: '<observations>'
arguments:
  - name: observations
    description: Observations to organize.
    required: true
prompt: |
  Apply evidence-notes to $ARGUMENTS.
  Return verified observations, sources, and unresolved questions.
```

Type: `src/definitions/command.ts`. Actual package:
[`bundled/commands/record-evidence/COMMAND.yaml`](../bundled/commands/record-evidence/COMMAND.yaml).

## Grants (skills and rules lend tools)

`grants` is an optional field on skills and rules (type `Grants` in `src/definitions/base.ts`, schema `$defs/grants` in `src/contracts/common.yaml`):

```yaml
grants:
  tools: [$tools.mcp.agent-tool-cache.store]   # unique tool selectors, same grammar as agent capabilities
  agents: ['*']                                # '*' = every selected agent, or agent names
  except: [librarian]                          # optional: agents that never receive these tools
```

- `agents` is required whenever `tools` is set; widening permissions is never implicit. The schema does not express this, so `validateGrants` enforces it when the definition is parsed (it also rejects malformed or repeated selectors).
- `agents` is `['*']`, a list of agent names, or exactly `['@dependents']`: the agents that directly depend on the granter, with no names. `@dependents` cannot be mixed with `*` or names (`validateGrants` rejects it) and cannot clash with an agent name, since names never start with `@`. An agent depends directly on the granter when its own `dependencies` list it, or when it lists a bundle (or nested bundle) whose `components` list it; a skill reached only through another skill or rule does not count. `except` is not valid with `@dependents`. See [ADR-0024](adr/0024-dependents-grant-target.md).
- `except` (optional, unique agent names, never `*`) is valid only when `agents` is exactly `['*']`; `validateGrants` rejects it with an explicit agents list, an empty list or duplicates. An excepted agent never receives that granter's tools, though it keeps its own `capabilities`.
- An agent's effective tools are its own `capabilities`, then the tools lent by every selected skill and rule that names it or `*`, ordered by granter id, each tool once (`effectiveTools` in `src/lib/capabilities.ts`). Names of agents that are not selected are ignored.
- A granted `$tools.mcp.<server>.<operation>` adds `mcp:<server>` to the granter's dependencies, so the server is installed with the granter.
- An agent without `capabilities` still receives `$agent.TOOLS[]` when it is granted tools.
- Grants are not hashed into the agent's digest: the granter's own digest changes, so update detection flags it, and the whole selection re-renders and the agent's output digest changes. See [ADR-0022](adr/0022-skills-and-rules-grant-tools.md).

A usage skill that grants no tools (the discovery-based skills `github-operations`, `linear-issue-tracking`, `browser-automation`, `obsidian-notes` and `llm-workflow`) installs its MCP server and instructions but gives an agent no tool names. `discover_tools` can then find those tools only where the client does not restrict the agent to a fixed tool list; an agent with an allowlist (for example a Claude Code subagent) cannot call them. Use these skills from the main session, or add a `grants` block when a specific agent needs them.

## Agent

An agent owns actor instructions and an optional flat `capabilities` list. Instructions state its
motivation, scope, behavior, and expected output. Imported skills/rules/agents are
explicit typed dependencies. `capabilities` is a list of unique tool selectors; there is no conditional grouping, and
scope constraints belong in `permissions` and the instructions. A tool is a catalog reference: `$tools.mcp.<server>.<operation>` (imports that
MCP server; the first dot after `mcp.` ends the server, so the operation may contain dots) or `$tools.<id>` (a canonical
operation the harness provides, such as `$tools.skill`; the ids are in `src/contracts/tools.yaml`). The old `client:<operation>`
and `mcp:<server>.<operation>` strings are rejected with the reference to write instead. Omitting capabilities adds no native grants or inferred MCP dependencies of its own; an installed skill or rule may still grant tools.
Profiles read the effective list (own capabilities plus granted tools, deduplicated) as `$agent.TOOLS[]` (see harness transforms).
Skill dependencies load on demand: the rendered instructions list each one with a link
and tell the agent to open a procedure only when it applies. An optional `preloadSkills`
array names skills (each must also be a declared `skill:` dependency) that a harness may
load eagerly with the agent; harnesses that cannot preload keep it as advisory metadata.
Optional `inputs`, `outputs`, and
`resourceRequirements` are string arrays. Optional `permissions` declares descriptive
`read`, `write`, `execute`, and `delegate` scopes. `model` is optional. Supporting
references and assets are optional. These contracts are kept in the canonical YAML copy (the profiles that
embed them also show them in native instructions);
native grants are defined explicitly by the selected harness's field mappings.
OpenCode maps supported capabilities to permission entries; the descriptive
`permissions` object remains task guidance. See [harness transforms](harness-transforms.md).

```yaml
schemaVersion: 1
kind: agent
name: reviewer
description: Review a scoped change and report source-backed findings.
version: 1.0.0
dependencies: [skill:code-review, rule:cite-evidence]
capabilities:
  - $tools.skill
  - $tools.read_resource
  - $tools.read
inputs: [Scoped diff and acceptance criteria]
outputs: [Actionable findings with verified evidence]
resourceRequirements: [Imported procedures and assigned source files]
permissions:
  read: Assigned scope and installed dependencies.
  write: Forbidden during review.
  execute: Read-only checks only when authorized.
  delegate: Only authorized distinct actors.
instructions: |
  Review the assigned change within the actor's allowed scope.
  Apply the imported procedure and report actionable findings with evidence.
```

Type: `src/definitions/agent.ts`. Actual package:
[`bundled/agents/code-reviewer/AGENT.yaml`](../bundled/agents/code-reviewer/AGENT.yaml).

## Translation and installation

The flow is: **package layout validation → definition schema validation → typed
package → dependency closure → harness profile → managed native files**.
Every file in `src/harnesses/` conforms to the same
`src/contracts/harness.yaml` schema (loaded as a `Harness`). It owns target paths, field mappings, object/property templates and reusable conversions,
resource locations, companion files, and explicit advisory-field declarations.
`describe harness` exposes that shared schema. A profile changes representation;
it does not define another version of the skill, rule, MCP, bundle, command, or agent.
Every output retains a byte-identical derivative canonical YAML record, and
instruction-based definitions include their structured contract in native instructions only when an output sets `contract: embed` (`embedContract` in a `schemaVersion: 1` profile); the shipped profiles leave it off for agents, skills, commands and rules, so the canonical copy is the single record of the contract and native files hold the instructions plus dependency links , with agent tools carried only by the profile's native tool fields. Canonical instruction text remains inside YAML; translation emits the
Markdown/TOML/JSON the selected harness consumes. Owned resource links are
rewritten, executable bits retained, and output collisions rejected.

Always-on rules become native rule files or managed instruction blocks. On-demand
rules remain separate capsules, reachable from dependency instructions. Path-scoped
rules use Claude Code's native paths and fail explicitly for unsupported harnesses.
MCP-owned helpers are placed at the profile's resource path, and reserved installer
references resolve against the target directory. Bundles retain a generated bundle
manifest while their components are rendered individually.

`create <collection> kind:name --description ...` writes that kind's named YAML
entrypoint and validates it before writing. Optional directories are created by the
author when needed. `describe <kind>` prints the exact layout and definition schema.
`list <collection>` checks all packages and references.

The previous generic `tool.yaml`, Markdown source entrypoints, and MCP JSON source
records are no longer accepted. All existing bundled instructions were migrated
into YAML; resource bytes are retained except necessary path rewrites and removal
of duplicate MCP declarations. Generated harness output still uses native formats.
Installed snapshots use per-harness state schema 4; schema 3 state is migrated on the next write of the same harness,
and older state requires a fresh artifact directory rather than implicit adoption.


## Coverage annotation

A kind contract may carry a `coverage` annotation on a property of its `definition` schema (no `$` prefix; the contract validator ignores it as an unknown keyword, and `common.yaml#/$defs/coverage` documents its shape). It tells the generic profile checks which values a profile entry must handle. Absent means derived from the property's `enum` (or an array's `items.enum`) or the `const`/`enum` of a `oneOf` discriminator; `coverage: false` opts the property out; `coverage: { values: [...] }` lists the values, and where the schema gives values the list must equal them (it can set their order, not change the set; it stands alone only on a property with no `enum`/`const`). On a `oneOf` discriminator the annotation sits on the property inside a branch (the rule's `activation.mode` and the mcp `transport.type` each carry theirs on the first branch). Non-text values are an error. Contracts name values only, never harness locations. See [harness-transforms](harness-transforms.md#rules-in-the-new-entry-layout). A profile entry satisfies a coverage value either with a variant that renders it or with a variant declaring `unsupported: "<message>"` (the value is then deliberately refused with that message; see [harness files](harness-transforms.md)).

## Field coverage

See [the complete bundled field audit](definition-field-coverage.md) for observed
structures, normalized field mappings, native/advisory behavior, and regression
evidence across the bundled definitions and every harness profile.



Shared payload normalization from ADR-0018 is superseded by ADR-0020; the registry now aggregates identities only.

The catalog defines delegation input `{prompt, agent?, description?}` and result `{text}`. OpenCode maps these from live evidence; response rewrites keep both text copies consistent. Other clients retain explicit unmapped declarations until captured.

MCP definitions configure provider installation and transport; they do not duplicate operation schemas. Profile-owned tool definitions declare identity, description and native names/contexts only.

Canonical tool identities are stable references; providers own argument/result schemas ([ADR-0020](adr/0020-canonical-identity-native-payloads.md)).
