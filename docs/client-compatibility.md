# Harness translation

Harness profiles live in `src/harnesses/`; collections cannot override them.
Profiles all follow the same `src/contracts/harness.yaml` schema (loaded as `Harness` / `HarnessFile`;
claude-code and opencode are `schemaVersion: 2`, codex is a deprecated `schemaVersion: 1` file adapted at load). They are YAML data consumed by the TypeScript renderer. Canonical input
contracts are in `src/contracts/`; see [definition formats](definitions.md).
The Claude Code and OpenCode profiles are `schemaVersion: 2` (`dir`, a named merge sink for MCP
config, every kind under `transforms`); Codex still uses the old layout through the adapter. The
rendered output is identical either way.

| Definition | Codex | Claude Code | OpenCode |
| --- | --- | --- | --- |
| Skill | `.agents/skills/<name>/SKILL.md` | `.claude/skills/<name>/SKILL.md` | `.opencode/skills/<name>/SKILL.md` |
| Command | Invocable skill | `.claude/commands/<name>.md` | `.opencode/commands/<name>.md` |
| Agent | `.codex/agents/<name>.toml` | `.claude/agents/<name>.md` | `.opencode/agents/<name>.md` |
| Always-on rule | Managed `AGENTS.md` block | `.claude/rules/<name>.md` | Managed `AGENTS.md` block |
| On-demand rule | `.codex/rule-capsules/<name>/RULE.md` | `.claude/rule-capsules/<name>/RULE.md` | `.opencode/rule-capsules/<name>/RULE.md` (also every path-scoped rule) |
| MCP | `.codex/config.toml` | `.mcp.json` | `opencode.json(c)` → `mcp.servers` |
| Bundle | Generated portable bundle manifest plus transformed components | Same | Same |

The table shows project-scope paths; `--scope global` remaps them through the profile's
`scopes` (see [declarative transforms](harness-transforms.md#installation-scopes)). `install` renders an isolated artifact directory;
`connect --target` explicitly merges native output into a project. It preserves
unrelated settings, checks ownership, and refuses edited managed output.

Skills retain recursive input schemas, invocation policy, and UI metadata in their
canonical definition and, where a profile embeds the contract, active instructions. Automatic invocation maps to Codex
policy companions, Claude Code frontmatter, or OpenCode metadata. Native discovery
frontmatter uses the selected harness's supported fields. Commands preserve their
prompt and argument hint; their argument schema is an authoring/consumer contract,
not a promise that native CLIs validate it. Codex's command-to-skill conversion can
collide with a same-name skill and fails explicitly.

Path-scoped rules use Claude Code paths. Codex rejects that activation rather than
broaden its scope. OpenCode writes every rule as a capsule and lists it in `AGENTS.md`: always-on rules
under `always-rules` (read before any task) and the others, with a shortened description,
under `on-demand-rules`; no rule text stays inline there. On-demand rules remain separate capsules referenced
from imported instructions. Agents' capability names and dependencies remain in
instructions. OpenCode's profile explicitly maps supported capabilities to native
permission entries; other profiles do not inherit that mapping. Prose scopes remain
advisory. See [declarative transforms](harness-transforms.md).

MCP stdio and HTTP transports translate to native config entries. SSE is supported
by the Claude Code profile and rejected for incompatible profiles. Environment
values remain symbolic `{env:NAME}` actions that each profile spells natively; Codex
forwards same-name variables and maps environment-backed headers. Unsupported
aliases fail, and argument placeholders pass through literally. Owned helper paths
resolve against the target's MCP resource directory. Authentication, installed
server executables, project trust, and runtime authorization remain client concerns.

Bundle components have their own canonical packages and are transformed separately.
The portable bundle manifest remains in the profile's bundle directory; bundles carry no assets.
Native plugin packages, plugin modules and marketplace registration are outside this portable
composition contract, and installation runs none of them. Installer-managed hooks no longer exist
([ADR-0021](adr/0021-six-kinds-bundles-no-installer-hooks.md)): hooks a user writes in a client's own settings
are never interpreted, adopted, changed or deleted by install, update, remove, connect or status.

Native format references used by the implementation:
[Codex subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents),
[Claude Code subagents](https://code.claude.com/docs/en/sub-agents),
[Claude Code MCP](https://code.claude.com/docs/en/mcp),
[OpenCode MCP](https://dev.opencode.ai/v2/docs/mcp-servers/), and
[OpenCode commands](https://dev.opencode.ai/v2/docs/commands/).


All outputs retain an identical derivative canonical YAML definition under the
profile's `canonicalPath`. Agent capabilities, input/output contracts,
resource requirements, and permission scopes are kept in the canonical definition;
native instructions carry them only where an output sets `contract: embed` (`embedContract` in a `schemaVersion: 1` profile).
Each contract lists its natively mappable optional fields (`nativeFields`). Any such field a
profile never references is advisory, derived automatically; the renderer emits a note whenever it is present. See the
[field-coverage audit](definition-field-coverage.md) for complete observed coverage.

See the [harness audit](harness-audit.md) for verified mappings, fixes, and limits,
