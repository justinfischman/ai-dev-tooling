# Portable tooling engine

This implementation follows `project.devlang`. A collection owns one definition
of each object. Package-owned YAML harness profiles describe how that definition
becomes native project tooling. The runtime never loads profiles from a collection.

## Authoring contract

Collections contain `agents/`, `skills/`, `rules/`, `commands/`, `plugins/`, and
`mcp/`. Each object is either `<directory>/<name>.yaml` or
`<directory>/<name>/tool.yaml`. Use the folder form for owned resources. Names are
lowercase slugs. Each ID is `kind:name`, and must be unique within a collection.

```yaml
schemaVersion: 1
kind: skill
name: inspect
description: Inspect a change and report evidence.
version: 1.0.0
dependencies:
  - rule:quality
metadata:
  input_schema:
    type: object
    properties:
      path: { type: string }
body: |
  # Input
  A change to inspect.

  # Procedure
  1. Read the change and its consumers.
  2. Apply [the checklist](references/checklist.md).

  # Output
  Findings with source evidence.
```

Store `references/checklist.md` beside `tool.yaml`. Resources are copied with their
executable bit preserved; Markdown links are rewritten for their output locations.
Relative links must resolve to owned resources or declared dependencies. Markdown
agents and `SKILL.md` capsules with YAML frontmatter, plus standard MCP JSON, remain
readable so the existing bundled collection does not require duplicate definitions.
Legacy records without versions use `unversioned`; content hashes still detect changes.

Required YAML fields: `schemaVersion: 1`, `kind`, `name`, `description`, `version`.
Agents, skills, rules, and commands also require a nonempty `body`. `metadata` holds
optional procedure input schemas, model names, argument hints, and imported skills,
rules, agents, or MCP names. `dependencies` contains typed IDs. Qualified `tools`
such as `filesystem.read_file` also import their MCP server. Unqualified tools
describe client capabilities. A dependency closure is always installed together.
Mutual actor references are supported and traversal terminates on cycles.
Installer resource references such as `${AI_DEV_TOOLING_HOME}/skills/helper/run.py`
also import the named owning capsule, so their executable resources are included.

MCP records replace `body` with `config`, which specifies exactly one `command`
or HTTP(S) `url`. Local transports accept `args` and `env`; remote transports
accept `headers`. Transport `type` is optional. Environment values are never
resolved from the installer's process or written as expanded secrets.

```yaml
schemaVersion: 1
kind: mcp
name: search
description: Search server
version: 1.0.0
config:
  command: search-mcp
  env:
    TOKEN: ${TOKEN}
```

A portable plugin is a versioned dependency bundle. Give it `dependencies` pointing
to its agents, commands, skills, rules, and MCP records. It does not contain native
runtime hooks, executable plugin modules, or marketplace registration. Its contents
are transformed individually for the selected harness; no services or plugin code
run during installation. This is the supported plugin contract, rather than an
assumption that different harnesses share a native plugin API.

## CLI lifecycle

```sh
ai-dev-tooling create ./collection skill:inspect --description 'Inspect changes'
# Edit collection/skills/inspect/tool.yaml and add owned resources.
ai-dev-tooling validate ./collection
ai-dev-tooling harnesses
ai-dev-tooling plan ./collection skill:inspect --harness codex --home ./artifacts
ai-dev-tooling install ./collection skill:inspect --harness codex --home ./artifacts
ai-dev-tooling connect --home ./artifacts --target ./my-project --dry-run
ai-dev-tooling connect --home ./artifacts --target ./my-project
ai-dev-tooling status --home ./artifacts --check-updates
ai-dev-tooling update --home ./artifacts
ai-dev-tooling connect --home ./artifacts --target ./my-project --update
ai-dev-tooling disconnect --target ./my-project
ai-dev-tooling remove --all --home ./artifacts
```

All structured results are JSON (`--json` is accepted for scripting compatibility).
Use explicit IDs, typed wildcards such as `'skill:review-*'`, or `--all`.
The default artifact directory is `~/.local/share/ai-dev-tooling/<harness>`, with
Codex as the default harness. For lifecycle commands, pass the same `--home` used
for installation, or use `--harness` to select its default artifact directory.
No personal `~/.agents` directories are modified by installation.

`install` renders an isolated artifact tree. `connect` explicitly merges the same
snapshot into a project; it does not run the coding agent, install package dependencies,
start MCP, or configure authentication/trust. Native harness authorization still
applies. Each directory has its own ownership record. Connections are snapshots:
updating artifacts does not silently change connected projects. Re-run `connect
--update`, or explicitly `update --home <connected-project>`. `disconnect` removes
only managed selections and retains the empty ledger for future reconnection.

Local paths point directly at a collection root. Git sources use HTTPS, SSH, or
`file://` URLs. `--source-root` selects a relative collection directory;
`--ref` selects a branch, tag, or commit. The CLI makes a disposable checkout and
records its commit, then removes it. Git must be installed. Credentials use Git's
existing noninteractive configuration; URL passwords are rejected. Submodules and
repository hooks are not run.

```sh
ai-dev-tooling install https://example.com/team/tools.git \
  plugin:review-kit --source-root collections/backend --ref main \
  --harness claude-code --home ./claude-artifacts
```

Multiple collections may contribute distinct IDs. Replacing an existing ID from a
different source requires `--replace`. An existing changed record requires `update`
or `install --update`. `status --check-updates` compares hashes against recorded
sources without modifying files. `update` refreshes explicit selections and their
closure, then prunes orphan dependencies. Explicitly selected shared dependencies
remain installed. Missing upstream selections and incompatible shared definitions
fail before mutation.

## Harness profiles

The three YAML files in `src/harnesses/` own paths, encodings, frontmatter/field
mappings, defaults, resource locations, aggregation behavior, and MCP dialects.
The generic renderer consumes these profiles without executing template code.
Add/change supported field mappings there; new semantic encodings or transport
dialects require a corresponding validated TypeScript codec.

| Type | Codex | Claude Code | OpenCode |
| --- | --- | --- | --- |
| Skill | `.agents/skills/<name>/SKILL.md` | `.claude/skills/<name>/SKILL.md` | `.opencode/skills/<name>/SKILL.md` |
| Command | Invocable skill | `.claude/commands/<name>.md` | `.opencode/commands/<name>.md` |
| Agent | `.codex/agents/<name>.toml` | `.claude/agents/<name>.md` | `.opencode/agents/<name>.md` |
| Rule | Managed block in `AGENTS.md` | `.claude/rules/<name>.md` | Managed block in `AGENTS.md` |
| MCP | `.codex/config.toml` | `.mcp.json` | `opencode.json` |
| Plugin | Dependency bundle | Dependency bundle | Dependency bundle |

Paths target project scope. Global harness configuration and desktop-only clients
are outside this implementation. Codex commands become skills, which can collide
with a same-name skill; the renderer detects and rejects that collision. Path-scoped
rules are supported for Claude Code and rejected for the other profiles. Capability
names remain in actor instructions; they do not become guessed permission policies.
Unsupported SSE or environment alias transformations fail with explicit errors.
Codex argument placeholders are literal and produce a diagnostic note. For portable
local MCP, prefer a server that reads its inherited environment.

Native format references checked during implementation:
[Codex subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents),
[Codex skills](https://learn.chatgpt.com/docs/build-skills),
[Claude Code subagents](https://code.claude.com/docs/en/sub-agents),
[Claude Code MCP](https://code.claude.com/docs/en/mcp),
[OpenCode MCP](https://opencode.ai/docs/mcp-servers/), and
[OpenCode commands](https://opencode.ai/docs/commands/).

## Ownership and recovery

`.ai-dev-tooling/state.yaml` stores the canonical installed snapshot, source and
revision per object, explicit selections, profile hash, and output ownership.
Generated native files are derivatives of that snapshot. The installer rejects
source symlinks, destination symlink redirection, traversal, duplicate records,
malformed state, output collisions, unmanaged file collisions, and edited managed
outputs. Configuration ownership is per MCP entry; unrelated settings remain.
Actual configuration edits may normalize formatting; semantic no-ops retain exact
bytes. Managed `AGENTS.md` blocks preserve surrounding user instructions.

Mutation uses an exclusive lock, per-file atomic replacement, optimistic byte/mode
preconditions, and a write-ahead rollback journal. Ordinary failures roll back;
interrupted operations require `recover --home <directory>` followed by a fresh plan.
Recovery rejects a live lock and preserves edits that do not match either journal
image. A dead process lock can be recovered. Multi-file writes are recoverable,
not an atomic filesystem snapshot; readers may observe an intermediate state.
State uses owner-only permissions because canonical snapshots can contain settings.
No watcher or background service is installed: monitoring is explicit `status` and
`status --check-updates`.

## Runtime boundaries and validation

- `source.ts`: canonical/legacy readers and local/Git snapshots.
- `validation.ts`: input and portable path boundaries.
- `selection.ts`: typed selection and dependency closure.
- `harness.ts`, `render.ts`: package policy and pure native transformations.
- `installation.ts`: lifecycle planning, provenance, ownership, drift, updates.
- `storage.ts`: locking, atomic writes, rollback and recovery.
- `authoring.ts`: exclusive canonical scaffolding.
- `cli.ts`: argument validation and command dispatch.

`npm run build` compiles strict TypeScript, copies YAML profiles, builds owned
capsule helpers, removes orphan compiler outputs, and marks the CLI executable.
`npm run check` checks TypeScript, bundled records, and packaged profiles.
`npm test` exercises temporary roots, real local Git checkouts, all harnesses,
CLI lifecycle, concurrency/conflict handling, transaction recovery, and a packed
installation outside the checkout. Tests never use personal harness directories.

The previous CLI/state format is intentionally not retained. Existing unmanaged
files are never adopted implicitly; use a fresh artifact root. The collection
compatibility reader preserves the active bundled content format without retaining
the superseded installation and client-adapter implementation.
