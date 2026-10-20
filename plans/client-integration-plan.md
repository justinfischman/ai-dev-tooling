# Client integration and selective installation plan

Status: Historical. Superseded by the TypeScript rebuild; see [the architecture](../docs/ARCHITECTURE.md) and [CHANGELOG](../CHANGELOG.md).

Historical plan: JavaScript source paths and archive references below describe earlier work. The current layout and cleanup are recorded in [the TypeScript migration plan](typescript-migration-plan.md).

Research date: 2026-10-11. Risk: yellow, because explicit client connection changes external configuration. Universal installation remains independent of connection and never starts an MCP service.

## Outcome and boundaries

Provide explicit, reviewable client connections for OpenCode, Claude Code, Codex, ChatGPT desktop, and Claude desktop. Install and connect accept one or many typed IDs; dependency closure remains mandatory. Keep canonical Markdown agents, skill/rule capsules, resources, and extra frontmatter unchanged. Generate client-specific derivatives only when required. Unsupported client capabilities must be reported honestly with a documented manual export path where useful.

Preserve all existing working-tree changes. Do not modify personal configuration during development or tests. Test with temporary universal and user homes.

## Research and capability matrix

- OpenAI skills: https://learn.chatgpt.com/docs/build-skills confirms standalone skills in ChatGPT desktop and Codex and user discovery at `~/.agents/skills`.
- OpenAI MCP: https://learn.chatgpt.com/docs/extend/mcp?surface=cli confirms ChatGPT desktop, Codex CLI, and IDE share `~/.codex/config.toml`, with `[mcp_servers.<name>]` tables, STDIO and Streamable HTTP transports. Scope this support to the same local Codex host, not cloud/plugin installation.
- OpenAI subagents: https://learn.chatgpt.com/docs/agent-configuration/subagents confirms custom Codex TOML agents with required `name`, `description`, and `developer_instructions`. Generate standalone files in `~/.codex/agents/`; do not use obsolete registration assumptions.
- Codex global instructions: `~/.codex/AGENTS.md`; detect overriding instruction files and report their precedence. Rule capsules contain prose instructions and must not be installed as execution-policy `.rules`.
- OpenCode: native skills discovery includes `~/.agents/skills`; Markdown agents belong in `~/.config/opencode/agents/`. Convert native permission metadata instead of passing canonical tools arrays as native controls. MCP local definitions use a command array and environment map; remote definitions use URL. Convert environment references to native `{env:VAR}` syntax.
- Claude Code: link individual capsules into personal `~/.claude/skills/`; generate compatible Markdown agents in `~/.claude/agents/`. Canonical capability names remain instruction restrictions; native permission controls require explicit client-specific configuration. Install rule entrypoints into `~/.claude/rules/`, not references as independently active rules. Merge selected `mcpServers` into `~/.claude.json`.
- Claude desktop: local STDIO MCP configuration on macOS is `~/Library/Application Support/Claude/claude_desktop_config.json`; remote connectors require UI setup. Skills require account UI ZIP upload, with one skill/root folder. No documented native local agent/rule discovery: export useful instructions  without claiming activation. Confirm other OS paths before supporting them.

Use vetted, pinned TOML parsing and ZIP libraries where needed; keep additions within package scope. Record final verified official links and capability limitations in `docs/client-compatibility.md` and refine this matrix before declaring implementation complete.

## Current implementation findings

`install <source> <kind:name...>` and `--bundled` already support multiple roots; `resolveSelection` deduplicates selections and resolves transitive dependencies. Add regression coverage and clear examples rather than replacing this mechanism.

`link` currently supports one installed item and links the whole `mcp.json` for an MCP item. Keep it as a low-level explicit operation; client connection must merge only selected MCP keys. Existing `executePlan` supports ordinary writes inside the universal root and external symlink/unlink operations. It cannot safely accept external config writes without an audited extension or dedicated transaction journal.

## Tier 1: interfaces and compatibility adapters

Implement pure adapters in `lib/clients.mjs` or focused equivalent modules:

- `clientCapabilities(client, options)` returns discovery paths, formats and unsupported categories.
- `renderAgent(client, item, universalHome)` produces native agent content where necessary.
- `renderMcp(client, name, config)` converts only supported transport/config fields.
- `renderRules(client, rules, universalHome)` produces instruction bodies with resource references rewritten to absolute universal locations.

Keep original metadata untouched. Preserve dependency descriptions in generated instructions without presenting canonical tool names as unsupported native permission controls. Codex generates TOML derivatives; client Markdown agents use supported metadata and instructions. Store derivatives under `~/.agents/clients/<client>/` and symlink individual compatible assets to native discovery paths. Report all meaningful dropped/unsupported behavior.

Acceptance: adapters have schema/transport tests, retain canonical content unchanged, handle multiline strings safely, and never claim unsupported native loading.

## Tier 2: owned connection planning and transactions

Implement `planConnect(home, client, selections, options)` and `planDisconnect(home, client, selections, options)` over installed item state. Options include `all`, `userHome` (default OS home), `platform`, and dry-run at dispatch. Require explicit roots or `--all`; connecting includes the installed dependency closure.

Track connection roots, transitive references, generated asset digests, symlink targets, managed MCP keys and instruction blocks. Normalize ownership by physical configuration target, particularly Codex and ChatGPT desktop sharing the same `.codex` configuration. Repeated connect must be idempotent; rerun must refresh changed source projections or report drift/conflict, never silently advertise stale derivatives.

Use the universal installer lock. Introduce an audited external-write journal or carefully versioned operation extension with explicit permitted roots and client paths. Check destination ancestry for symlinks, snapshot before/after images, recheck source and destination digests before commit, write state last, and recover interrupted operations. External symlinks are acceptable only when they match the recorded managed target; do not follow unrelated symlinks while writing configs.

Merge selected MCP keys and preserve unrelated configuration. Preserve unrelated instruction text around a managed block. Reject unmanaged name/key collisions and locally modified managed assets. Dry-run creates no directories, lock files, generated projections or config files. Plans expose paths and actions without credentials or complete environment payloads.

Disconnect removes only unchanged owned contributions and retains dependencies shared by remaining connections. Protect universal `remove` when a live connection refers to an item; require disconnect first unless coordinated cleanup is implemented. Never delete unrelated keys or instructions.

Acceptance: conflicts are detected before writes; duplicate/shared connections coexist; rollback and crash recovery preserve prior client files; disconnect and universal removal cannot leave silently broken managed links.

## Tier 3: CLI and documentation

Add:

```sh
ai-dev-tooling connect <client> <kind:name...> [--all] [--dry-run] [--home <universal-root>] [--user-home <user-home>] [--json]
ai-dev-tooling disconnect <client> <kind:name...> [--all] [--dry-run] [--home <universal-root>] [--user-home <user-home>] [--json]
```

Use client IDs `opencode`, `claude-code`, `codex`, `chatgpt-desktop`, `claude-desktop`. Retain existing install one-to-many positional selections. Document selection and connection as separate actions; connecting never launches servers, authenticates clients, or publishes content.

Update README, CLI contract and compatibility documentation with verified paths, symlink versus generated behavior, unsupported desktop capabilities, shared Codex ownership, restart/authentication expectations and isolated examples.

Acceptance: CLI supports one root, multiple roots and explicit all, rejects omitted/unknown selections, and offers clear dry-run output and useful exit codes.

## Tier 4: integration validation and packaging

Use temporary user and universal roots for all tests. Cover:

1. Single and multiple installation selections, dependency closure, and exclusion of independent unselected items.
2. All supported client paths, agent projections, resource references and selected MCP conversion.
3. Preservation of existing unrelated JSON/TOML settings and instruction prose.
4. Unmanaged collisions, drift, malformed configuration, unsupported transports, and symlink redirection rejection.
5. Shared Codex/ChatGPT targets, rerun idempotence, updates, disconnect and remove protections.
6. Dry-run with no filesystem changes, rollback after injected failure, and interrupted transaction recovery.
7. Offline packed-package install/list/connect/disconnect smoke outside the checkout, using an isolated fixture without invoking MCP processes.

Run `npm run build`, `npm run check`, and `npm test`. Inspect package contents and verify required runtime modules and bundled data are included. Update this file with final execution results and limitations.

Completion means selection behavior is demonstrated, all five clients have truthful documented capability handling, supported integrations are transactional and ownership-aware, package smoke passes, and personal client configuration remains untouched throughout verification.

## Execution results — October 11, 2026

All four implementation tiers are complete. The CLI accepts one or many explicit roots for installation and connection, retains dependency closure, and requires explicit `--all` for whole collections. Native adapters generate owned client projections, merge selected MCP keys into native configurations, and provide manual desktop exports where native loading is undocumented. OpenCode JSONC editing preserves comments and unrelated settings; simultaneous JSON and JSONC configurations are rejected as ambiguous.

Final validation reported `npm run build` and `npm run check` passing with 124 bundled items; all 73 tests pass. Tests cover each client, selective installation, shared dependency ownership, collisions and drift, JSONC, rollback and interrupted recovery, dry-run redaction, symlink ancestry, and removal protections. Independent review also identified two path-normalization gaps; canonical absolute paths, normalized containment checks, and full journal prevalidation now guard client and universal ownership/recovery paths. Twelve additional regression tests cover those corrections (five client and seven universal installer cases). The packed package was installed offline and its executable exercised outside the checkout for installation, connection, and disconnection with temporary universal and client homes. No personal client configuration was changed and no MCP services were launched.

The documentation audit compared CLI help and runtime adapters to README, CLI contract, and compatibility documentation, and checked the cited OpenAI, Claude, and OpenCode primary documentation. Native permission enforcement remains client-specific. Codex/ChatGPT configuration support applies to the same local coding host. Claude desktop requires manual skill ZIP upload and manual use of exported agent/rule instructions; only macOS local STDIO MCP configuration is automated. Generated projections need reconnection after universal updates; skill symlinks read updated capsules directly.

Pinned runtime dependencies added for client projections are `smol-toml@1.9.1`, `fflate@0.8.3`, and `jsonc-parser@3.3.1`.
