# Harness audit

The OpenCode profile targets the native **V2** format. Claude Code and Codex
profiles target the project-scoped formats linked below. This is a documentation
and generated-output audit, not a claim that live client sessions were exercised.
All installation tests use temporary roots.

## Configuration and discovery

The Claude Code and OpenCode rows below are written as `schemaVersion: 2` profiles whose MCP entries
share one named merge sink (`mcp-config`, `opencode-config`); the native entries are unchanged.

| Harness | Native entries | Result |
| --- | --- | --- |
| OpenCode V2 | `opencode.json(c)` → `mcp.servers` | Fixed the V1 flat `mcp` output. Local entries use a command vector and `environment`; remote entries use a URL and headers. |
| Claude Code | `.mcp.json` → `mcpServers` | Correct for project scope; stdio, HTTP and SSE preserve their transport. |
| Codex | `.codex/config.toml` → `mcp_servers` | Correct; same-name environment forwarding and environment-backed headers use native fields. Unsupported executable interpolation now fails explicitly. |

Sources: [OpenCode V2 MCP](https://dev.opencode.ai/v2/docs/mcp-servers/),
[Claude Code MCP](https://code.claude.com/docs/en/mcp),
[Codex MCP](https://learn.chatgpt.com/docs/extend/mcp?surface=cli).

The shared harness contract now accepts nested configuration sections and alternate
filenames. Existing `opencode.jsonc` is updated without creating a competing JSON
file. JSON edits preserve unrelated comments and settings. Two existing candidate
files are rejected as ambiguous. Drift checks, removal and ownership use the same
nested paths. Updates move only installer-owned V1 entries into `mcp.servers`;
personal legacy entries and MCP-wide settings remain untouched. A collision in
the destination blocks the operation. See [OpenCode configuration](https://dev.opencode.ai/v2/docs/config/).

| Definition | Audit result |
| --- | --- |
| Agents | Retained the documented Markdown locations for Claude Code/OpenCode and TOML location for Codex. OpenCode uses `mode: subagent`; Codex uses `developer_instructions`. Agent resource folders now live outside agent discovery trees. |
| Skills | Retained all three documented package locations. OpenCode lists a skill only when Boolean `metadata.opencode/autoinvoke` is true, which the profile derives as `invocation.automatic && invocation.alwaysInPrompt`. Removed undocumented `opencode/slash`; `userInvocable` is explicitly advisory there. |
| Commands | Retained native Markdown commands for Claude Code/OpenCode and the documented skill conversion for Codex. Added missing Claude Code `model`. Marked command fields without native bindings as advisory. Supporting files moved outside command discovery trees. |
| Rules | Claude Code uses native rule files and path selectors; references now live outside `.claude/rules/`, where every Markdown file is otherwise discovered. Codex/OpenCode use managed `AGENTS.md` blocks for always-on rules. OpenCode writes every path-scoped or on-demand rule as a capsule listed with its globs in an `AGENTS.md` index; Codex still rejects path activation. |
| Bundles | Canonical bundles (formerly plugins) are component compositions. They are not registered as executable native plugins and carry no hooks. |

Sources: [OpenCode agents](https://dev.opencode.ai/v2/docs/agents/),
[commands](https://dev.opencode.ai/v2/docs/commands/),
[skills](https://dev.opencode.ai/v2/docs/skills/),
[Claude Code agents](https://code.claude.com/docs/en/sub-agents),
[skills and command compatibility](https://code.claude.com/docs/en/skills),
[rule discovery](https://code.claude.com/docs/en/memory),
[Codex agents](https://learn.chatgpt.com/docs/agent-configuration/subagents),
[Codex skill metadata](https://learn.chatgpt.com/docs/build-skills).

## Limits and next work

OpenCode's profile now explicitly projects supported canonical capabilities into
native permission grants. Descriptive permission scopes remain advisory; these
allow entries do not form a deny-all policy. See [harness transforms](harness-transforms.md).
Model identifiers remain client-specific values; the installer cannot infer a
provider/model translation. Claude Code may skip preloading a skill whose automatic
invocation is disabled; its canonical dependency and linked instructions remain
available. Codex command conversion does not natively select an agent or model.
OpenCode skill user-invocation restrictions are not enforced by the generated metadata.

Tests cover emitted formats, bundled-field preservation, resource locations,
nested JSONC connect/status/remove behavior, unmanaged collisions, malformed
sections, V1 ownership migration, and installation/package lifecycles. Client
startup, authentication and actual model behavior remain untested here.

Installer hooks no longer exist ([ADR-0021](adr/0021-six-kinds-bundles-no-installer-hooks.md)); native hooks are the consumer's own.
