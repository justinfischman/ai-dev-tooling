# Definition types and package layouts

Tools are referenced only as `$tools.<id>` or `$tools.mcp.<server>.<operation>` ([ADR-0017](adr/0017-canonical-tool-references-and-shapes.md), names per client in [tool-names.md](tool-names.md)); no definition, hook or code writes a native tool name or branches on the client.

A **definition** is a skill, rule, MCP, plugin, command, agent, or hook. Each has a
separate TypeScript interface, a YAML document schema, and a package layout.
`EntityPackage<Definition>` adds source paths, resource bytes, dependencies, and a
content digest for installation; it does not replace those seven distinct types.
The `hook` kind loads, validates, scaffolds, joins dependency closures and renders. `render` projects hooks through the
`HookProjector`, which checks compatibility first: an event, effect or selector the profile cannot represent fails with
the unmet requirement (or is skipped with a note when the hook sets `onUnsupported: skip`). A supported hook produces the
portable runner and its `hook.json` under the profile's hook `resourcePath` (`runner/`) plus the client registration: a
config group in the client's hook file or a generated plugin file, depending on the profile `mode`. Config groups are merged
into a shared native file during `connect` per group: the user's own groups stay, only identical-to-recorded groups are
owned, a hand-edited owned group or an identical unmanaged one is a conflict, and removal deletes only owned groups.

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
ai-dev-tooling describe plugin
ai-dev-tooling describe command
ai-dev-tooling describe agent
ai-dev-tooling describe hook
ai-dev-tooling describe harness
```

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
| Plugin | `plugins/<name>/PLUGIN.yaml` | `assets` | `components` |
| Command | `commands/<name>/COMMAND.yaml` | `references`, `templates`, `scripts`, `assets` | `prompt` |
| Agent | `agents/<name>/AGENT.yaml` | `references`, `assets` | `instructions` |
| Hook | `hooks/<name>/HOOK.yaml` | `scripts`, `references`, `templates`, `assets` | `events`, `selector`, `effects`, `handler`, `onUnsupported` |

## Skill

The loaded `AgenticDevItem.package` describes the directory with `type`,
`entrypoint`, `directories`, and `files`. A manifest-only package has empty lists.
The canonical entrypoint is `SKILL.yaml`; harnesses generate their native
`SKILL.md`. Resource bytes and executable flags are retained, and empty directories
are installed too. Removal preserves personal files added to installed directories.

Harness `transforms.skill.path` selects the generated manifest location;
`resourcePath` selects the default destination for the rest of the tree. Optional
`resourceMappings` relocates particular files or whole subtrees. Keys are package-relative
source paths; values are installation-relative destination paths. The longest
matching source prefix wins; unmatched entries keep their relative paths under
`resourcePath`. Markdown links follow the same mapping.

```yaml
transforms:
  skill:
    path: .client/skills/{name}/SKILL.md
    resourcePath: .client/skills/{name}
    resourceMappings:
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
no input schema. References, templates, scripts, and assets are optional.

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

Optional `tools` maps operation names to `{description, input?, result?}`: the canonical fields (`type` string, integer or boolean; `optional: true`) a hook or agent may rely on for `$tools.mcp.<server>.<operation>`, taken from the server's published schema. The server carries its own shapes; profiles do not list MCP tools. Each client maps the canonical field names to native paths once for all MCP servers under `tools.mcp.io`. Planning puts the descriptors of the servers in the install (and only their declared operations) into each hook's `hook.json` `tools`, so the runner exposes those operations' `tool.input` and `tool.result` canonically; an operation without `tools` stays opaque (`tool.native`).
Bundled starter descriptors cover Bash operations, filesystem text reads and GitHub searches; their [published-schema provenance](../plans/results/tool-schema-sources.md) records intentionally omitted unsupported field types. Descriptors are a canonical view, not the server’s complete invocation schema. Client hook mappings require separate captures.

Optional `scripts/` can contain an owned server helper; `assets/` can contain its
non-executable resources. Nothing runs during installation.

```yaml
schemaVersion: 1
kind: mcp
name: workspace
description: Read the selected workspace through MCP.
version: 1.0.0
transport:
  type: stdio
  command: npx
  args: [-y, '@modelcontextprotocol/server-filesystem', '${WORKSPACE_ROOT}']
```

Type: `src/definitions/mcp.ts`. Actual package:
[`bundled/mcp/workspace/MCP.yaml`](../bundled/mcp/workspace/MCP.yaml).
Native MCP JSON/TOML is generated from this definition, not maintained as a second
canonical server record. Repeated skill-owned MCP declarations were consolidated.

## Plugin

A plugin is a portable composition manifest. Its nonempty `components` array
references canonical definitions elsewhere in the collection, without copying
those definitions into the plugin folder. `assets/` is optional. The plugin's
components and their dependency closure are translated for the target harness.
The current contract does not represent native runtime hooks or marketplace code. A plugin may list a canonical `hook:<name>` component:
it is installed with the same closure and per-harness registration as a standalone hook, so installing the plugin registers that hook.

```yaml
schemaVersion: 1
kind: plugin
name: evidence-kit
description: Portable evidence recording procedures, constraints, and command.
version: 1.0.0
components:
  - skill:evidence-notes
  - rule:cite-evidence
  - command:record-evidence
```

Type: `src/definitions/plugin.ts`. Actual package:
[`bundled/plugins/evidence-kit/PLUGIN.yaml`](../bundled/plugins/evidence-kit/PLUGIN.yaml).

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

## Hook

A hook runs a command when a client reaches a canonical event. The definition is
client-neutral; profiles will choose each client's native registration (a later step).
Type: `src/definitions/hook.ts`; contract: `src/contracts/hook.yaml`.

```yaml
schemaVersion: 1
kind: hook
name: guard-secret-reads
description: Deny reads of dotenv files.
version: 1.0.0
events:
  - name: tool.before
selector:
  kind: tools
  tools: ["$tools.read", "$tools.mcp.filesystem.read_text_file"]
effects: [deny]
handler:
  type: command
  command: node
  args: ["{path:hooks/guard-secret-reads/scripts/guard.js}"]
  cwd: project
  timeoutSeconds: 10
  onError: allow
onUnsupported: fail
```

- `events`: one or more `{name, outcome?}`. Names come from the closed event catalog
  (`src/hooks/vocabulary/event-catalog.ts`); `tool.before`, `tool.after`, `prompt.submit`, `session.start`, `session.end`, `compact.before`, `compact.after` and `turn.end` are registered, plus `permission.request`, `subagent.start` and `subagent.stop`, anything
  else fails validation with the list of known events. `outcome` (`success|failure|any`, default `any`) is
  accepted only on `tool.after`; a client that cannot tell the requested outcome apart fails planning.
- `selector`: `{kind: all}` or `{kind: tools, tools: [...]}` with at least one tool reference,
  `$tools.<id>` or `$tools.mcp.<server>.<operation>` (the same vocabulary as agent capabilities). Tool selectors
  are accepted only on events that take one.
- `effects`: at least one of `observe`, `deny`, `rewrite-input`, `rewrite-output`, `add-context`,
  `continue-turn`, `allow` (only on `permission.request`, never implied, see [ADR-0015](adr/0015-permission-allow-effect.md)), each of which must be legal for every listed event (for `tool.before`: `observe`,
  `deny`, `rewrite-input`; for `tool.after`: `observe`, `rewrite-output`, `add-context`). A handler returns
  `updatedOutput` to rewrite a tool result or `additionalContext` to add context. Non-tool events (`prompt.submit`, `session.start`, `turn.end`) take only `selector: {kind: all}`;
  their effects are `prompt.submit`: `observe`, `deny`, `add-context`; `session.start`: `observe`, `add-context`; `turn.end`: `observe`, `continue-turn`;
  `permission.request` takes a tool selector and the effects `observe`, `deny`, `allow` (the generated `hook.json` carries the declared `effects`; `HookProjector.checkSelection` refuses an allow hook next to a deny hook on this event where the profile lacks `denyPrecedence`); `subagent.start`: `observe`, `add-context`; `subagent.stop`: `observe`, `continue-turn`
  (the handler returns `continueTurn: true` and a non-empty `reason`, the continuation text; without a reason the decision is invalid and `onError` applies). `envelope.agentType` carries the client's subagent kind on `subagent.start` and `subagent.stop` (Claude Code and Codex send `agent_type`). `envelope.tool.callId`, `envelope.tool.wrapper` and `envelope.agent` are harness-neutral optional fields: each is present only when the harness profile maps it and absent when the client cannot supply it. `envelope.agent` is the name of the agent an event happened in, so a hook can tell a subagent from the main agent (example: OpenCode sends it on tool events); `envelope.tool.callId` is the client's tool call id, shared by the before and after event of one call, and `envelope.tool.wrapper` names a wrapper tool when the call was made through it (example: OpenCode code mode, `execute`). On OpenCode `session.start` is emulated on the first prompt of each session (see [client compatibility](client-compatibility.md)). `envelope.reason` is the exit reason of `session.end` and the trigger (`manual` or `auto`) of `compact.before` and `compact.after`; those three events are observe-only. `envelope.continuation` is true when the client reports the turn already continued (Stop `stop_hook_active`).
- `handler`: the only variant is `type: command`, all of `command`, `args`, `cwd` (`project|package`),
  `timeoutSeconds` (integer >= 1) and `onError` (`allow` = fail open, `deny` = fail closed) are required.
  Literal secret-like values in `command` or `args` are rejected; reference credentials by environment variable.
- `onUnsupported`: `fail` or `skip`, explicit per hook.
- `{path:<folder>/<name>/...}` tokens in `handler.command` and `handler.args` add the named object to the
  dependency closure (a hook calling a skill-owned script pulls that skill in). The folder is mapped to a
  kind from each contract's `directory:`; a hook's references to its own folder are not dependencies.
- `nativeFields` (profiles may map them natively; unreferenced ones become advisory notes):
  `handler.timeoutSeconds`, `handler.onError`, `handler.cwd`.
- Cross-field rules live in `src/hooks/validation/` (one class per rule, aggregated by `HookValidator`).
  `create <root> hook:<name>` scaffolds a minimal `tool.before` observer whose handler command is the
  placeholder `REPLACE_WITH_HOOK_EXECUTABLE`.

## Agent

An agent owns actor instructions and optional `capabilities` groups. Instructions state its
motivation, scope, behavior, and expected output. Imported skills/rules/agents are
explicit typed dependencies. Each group is `{tools, when?, limits?}`; a group without
`when` is required. A tool is a catalog reference: `$tools.mcp.<server>.<operation>` (imports that
MCP server; the first dot after `mcp.` ends the server, so the operation may contain dots) or `$tools.<id>` (a canonical
operation the harness provides, such as `$tools.skill`; the ids are in `src/contracts/tools.yaml`). The old `client:<operation>`
and `mcp:<server>.<operation>` strings are rejected with the reference to write instead. Omitting capabilities adds no native grants or inferred MCP dependencies.
Profiles read the flattened list as `$agent.TOOLS[]` (see harness transforms).
Skill dependencies load on demand: the rendered instructions list each one with a link
and tell the agent to open a procedure only when it applies. An optional `preloadSkills`
array names skills (each must also be a declared `skill:` dependency) that a harness may
load eagerly with the agent; harnesses that cannot preload keep it as advisory metadata.
Optional `inputs`, `outputs`, and
`resourceRequirements` are string arrays. Optional `permissions` declares descriptive
`read`, `write`, `execute`, and `delegate` scopes. `model` is optional. Supporting
references and assets are optional. These contracts remain in active instructions;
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
  - tools: [$tools.skill, $tools.read_resource]
  - tools: [$tools.mcp.filesystem.read_text_file]
    when: Assigned source inspection is needed.
    limits: Read only the assigned project scope.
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
Every file in `src/harnesses/` conforms to the same `HarnessDefinition` and
`src/contracts/harness.yaml` schema. It owns target paths, field mappings, object/property templates and reusable conversions,
resource locations, companion files, the `hooks` block (how the client runs hooks; see
[harness-transforms.md](harness-transforms.md)), and explicit advisory-field declarations.
`describe harness` exposes that shared schema. A profile changes representation;
it does not define another version of the skill, rule, MCP, plugin, command, or agent.
Every output retains a byte-identical derivative canonical YAML record, and
instruction-based definitions include their structured contract in native instructions unless the profile sets `embedContract: false` for that kind (rules, in the shipped profiles). Canonical instruction text remains inside YAML; translation emits the
Markdown/TOML/JSON the selected harness consumes. Owned resource links are
rewritten, executable bits retained, and output collisions rejected.

Always-on rules become native rule files or managed instruction blocks. On-demand
rules remain separate capsules, reachable from dependency instructions. Path-scoped
rules use Claude Code's native paths and fail explicitly for unsupported harnesses.
MCP-owned helpers are placed at the profile's resource path, and reserved installer
references resolve against the target directory. Plugins retain a generated bundle
manifest and assets while their components are rendered individually.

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


## Field coverage

See [the complete bundled field audit](definition-field-coverage.md) for observed
structures, normalized field mappings, native/advisory behavior, and regression
evidence across the bundled definitions and every harness profile.


Generic MCP argument mapping supports `tools.mcp.io.inputRoot: ["$"]` (or paths to wrapped argument objects). The runner reads only each operation's declared fields, with explicit `input` field mappings taking precedence. A required unmapped or absent field makes the side opaque; rewrite planning requires all required result fields to be mapped.

Tool io paths may select one array with `blocks[*].value` (equivalently `blocks.*.value`): string leaves join with a newline. Rewriting replaces the first matching block's string and removes subsequent matching string blocks, preserving nonmatching content, the first block's other fields and outer metadata. A joined rewrite requires an original matching block; it cannot synthesize an unknown native block format. Redundant mapped paths are kept consistent.

Owner-defined tool shapes and registry behavior are recorded in [ADR-0018](adr/0018-tool-shapes-belong-to-their-owners.md), which supersedes the catalog-only ownership part of ADR-0017.

A declared io side for a catalog or profile-defined tool must map every required canonical field; optional fields may be omitted, and an unsupported side stays explicitly unmapped/opaque. Generic MCP mappings are checked against each operation at translation/rewrite planning time.

The catalog defines Grep input `{pattern, path?}` and result `{text}`; `text` is the display result including locations or a no-match message. OpenCode mappings are live-verified; other client mappings remain opaque until captured. Profile `resultOmit` paths may remove redundant native structures/counts after a text rewrite; see [harness transforms](harness-transforms.md). This does not add structured arrays to the canonical field types.

The catalog defines delegation input `{prompt, agent?, description?}` and result `{text}`. OpenCode maps these from live evidence; response rewrites keep both text copies consistent. Other clients retain explicit unmapped declarations until captured.
