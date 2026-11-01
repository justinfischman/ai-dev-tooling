# Harness translation

Harness profiles live in `src/harnesses/`; collections cannot override them.
Profiles all follow the same `HarnessDefinition` and `src/contracts/harness.yaml`
schema. They are YAML data consumed by the TypeScript renderer. Canonical input
contracts are in `src/contracts/`; see [definition formats](definitions.md).

| Definition | Codex | Claude Code | OpenCode |
| --- | --- | --- | --- |
| Skill | `.agents/skills/<name>/SKILL.md` | `.claude/skills/<name>/SKILL.md` | `.opencode/skills/<name>/SKILL.md` |
| Command | Invocable skill | `.claude/commands/<name>.md` | `.opencode/commands/<name>.md` |
| Agent | `.codex/agents/<name>.toml` | `.claude/agents/<name>.md` | `.opencode/agents/<name>.md` |
| Always-on rule | Managed `AGENTS.md` block | `.claude/rules/<name>.md` | Managed `AGENTS.md` block |
| On-demand rule | `.codex/rule-capsules/<name>/RULE.md` | `.claude/rule-capsules/<name>/RULE.md` | `.opencode/rule-capsules/<name>/RULE.md` |
| MCP | `.codex/config.toml` | `.mcp.json` | `opencode.json(c)` → `mcp.servers` |
| Plugin | Generated portable bundle manifest plus transformed components | Same | Same |

The table shows project-scope paths; `--scope global` remaps them through the profile's
`scopes` (see [declarative transforms](harness-transforms.md#installation-scopes)). `install` renders an isolated artifact directory;
`connect --target` explicitly merges native output into a project. It preserves
unrelated settings, checks ownership, and refuses edited managed output.

Skills retain recursive input schemas, invocation policy, and UI metadata in their
canonical definition and active instructions. Automatic invocation maps to Codex
policy companions, Claude Code frontmatter, or OpenCode metadata. Native discovery
frontmatter uses the selected harness's supported fields. Commands preserve their
prompt and argument hint; their argument schema is an authoring/consumer contract,
not a promise that native CLIs validate it. Codex's command-to-skill conversion can
collide with a same-name skill and fails explicitly.

Path-scoped rules use Claude Code paths. Other harnesses reject that activation
rather than broaden its scope. On-demand rules remain separate capsules referenced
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

Plugin components have their own canonical packages and are transformed separately.
The portable plugin manifest and assets remain in the profile's bundle directory.
Native runtime hooks bundled inside plugins, plugin modules, and marketplace registration are outside this
portable composition contract. Installation runs none of those components. Standalone `hook` definitions are a
separate kind (a plugin may still list one as a `hook:<name>` component, which installs it like a standalone hook): each profile's `hooks` block declares how its client runs them (see below). `render` produces the
runner, `hook.json` and the client registration (config groups or a generated plugin file); merging group registrations
into a shared native config file during `connect` is per group (`GroupMerge`): the user's own hooks are kept and only the
installed groups are updated or removed.

Native format references used by the implementation:
[Codex subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents),
[Claude Code subagents](https://code.claude.com/docs/en/sub-agents),
[Claude Code MCP](https://code.claude.com/docs/en/mcp),
[OpenCode MCP](https://dev.opencode.ai/v2/docs/mcp-servers/), and
[OpenCode commands](https://dev.opencode.ai/v2/docs/commands/).


All outputs retain an identical derivative canonical YAML definition under the
profile's `canonicalPath`. Conditional agent capabilities, input/output contracts,
resource requirements, and permission scopes remain in active native instructions.
Each contract lists its natively mappable optional fields (`nativeFields`). Any such field a
profile never references is advisory, derived automatically; the renderer emits a note whenever it is present. See the
[field-coverage audit](definition-field-coverage.md) for complete observed coverage.

See the [harness audit](harness-audit.md) for verified mappings, fixes, and limits,
and [ADR-0012](adr/0012-hooks-as-seventh-kind.md) for hook definitions.

## Hook support declared by profiles

All eleven canonical events are declared where the client supports them (`tool.before`, `tool.after`, `prompt.submit`, `session.start`, `session.end`, `compact.before`, `compact.after`, `turn.end`, `permission.request`, `subagent.start`, `subagent.stop`). These are profile data (`hooks` in `src/harnesses/*.yaml`); `render` emits the runner, `hook.json` and the registrations. Live results are in `plans/hooks/phase0-results.md`.

`tool.before`:

| Client | `hooks.mode` | Native event | Target | Honoured effects |
|---|---|---|---|---|
| Claude Code | `config` | `PreToolUse` | `.claude/settings.json`, section `hooks` | `observe`, `deny`, `rewrite-input` |
| Codex | `config` | `PreToolUse` | `.codex/hooks.json`, section `hooks`; hooks stay inactive until reviewed in `/hooks` (profile `notes`) | `observe`, `deny`, `rewrite-input` |
| OpenCode | `file` | `execute.before` | generated `.opencode/plugins/{name}.ts` | `observe`, `deny`, `rewrite-input` |

Canonical tool identities are stable references; providers own argument/result schemas. Envelope schemaVersion 3 carries native JSON in `tool.input`, `tool.result` and `tool.error`, including unknown tool identities. Consumer boundary adapters interpret payloads and construct complete native `updatedOutput` replacements. The runner transports replacements without rebuilding fields. Runner config schemaVersion 2 requires reinstalling hooks together with compatible handlers. Event/outcome/effect support checks remain in force. See [ADR-0020](adr/0020-canonical-identity-native-payloads.md).

OpenCode details (captured on 2.1.0): `$tools.write` selects the `write` and `edit` tools; the envelope carries the native call id (`tool.callId`, identical on the before and after event of one call), `agent` (the agent name, `build` for the main agent) and the project directory (`cwd` and `projectRoot` come from `ctx.location.directory`, so `handler.cwd: project` runs in the project, not in the plugin process's directory). When the model calls a tool through the code-mode `execute` wrapper, the client fires the hook twice with the SAME call id, once for `execute` and once for the inner tool; both reach the handler and the inner one carries `tool.wrapper: "execute"`. `tool.name` is canonical (`discover_tools` for the wrapper, `mcp.<server>.<operation>` for the inner MCP tool); the native name stays in `tool.nativeName`. A cache key must therefore combine `tool.name` and `tool.callId` (or skip events with `tool.wrapper`). The plugin writes runner diagnostics, including a handler result without `schemaVersion` that `onError: allow` tolerates, to stderr as `[ai-dev-tooling <hook>] ...`.

`tool.after` (outcome `success`, `failure` or `any`):

| Client | Native event per outcome | Honoured effects | Unsupported (fails planning) |
|---|---|---|---|
| Claude Code | `success`: `PostToolUse`; `failure`: `PostToolUseFailure`; `any`: both | `observe`, `rewrite-output` (outcome `success` only), `add-context` | `rewrite-output` with outcome `failure` or `any` (`PostToolUseFailure` ignores `updatedToolOutput`, checked live) |
| Codex | `success` and `any`: `PostToolUse` | `observe`, `add-context` | outcome `failure` (no failure event); effect `rewrite-output` (`updatedMCPToolOutput` is unsupported) |
| OpenCode | all outcomes: `execute.after`, filtered on `status` (`completed` or `error`) | `observe`, `rewrite-output` (outcome `success` only; replaces `result` and must keep the tool's result shape) | effect `add-context`; `rewrite-output` with outcome `failure` or `any` (assigning `event.error` breaks the tool, checked live) |

Prompt, session and turn events (no outcomes; selector `all` only):

| Event | Claude Code | Codex | OpenCode |
|---|---|---|---|
| `prompt.submit` | `UserPromptSubmit`: `observe`, `deny` (exit 2), `add-context` | `UserPromptSubmit`: `observe`, `deny` (exit 2), `add-context` | `session.hook("prompt")`: `observe` only; `deny` and `add-context` fail planning (the hook cannot reject and has no context field) |
| `session.start` | `SessionStart`: `observe`, `add-context` | `SessionStart`: `observe`, `add-context` | emulated, `observe` and `add-context`: OpenCode has no session-start event (a plugin never receives the root session's `session.created`), so the generated plugin fires the hook once per session id, on that session's first prompt, through `session.hook("prompt")` and appends `additionalContext` to `prompt.text` (live-verified, OpenCode 2.1.0). Difference: the context arrives with the first prompt and shows in it, not before it; a session that began before the plugin loaded fires on its next prompt; the once-per-session memory is in the plugin process, so a restarted OpenCode fires again for a resumed session |
| `turn.end` | `Stop`: `observe`, `continue-turn` (`decision: block` + `reason`) | `Stop`: `observe`, `continue-turn` | `observe` only, from `session.execution.succeeded`/`failed` on `ctx.event.subscribe` (root sessions; no blocking Stop hook in v2), `continue-turn` fails planning |

Codex also loads inline `[[hooks.<Event>]]` tables from `.codex/config.toml` next to `.codex/hooks.json`; when that file already holds hook entries, planning adds a note that both files are loaded (profile field `hooks.config.otherSources`).

Permission and subagent events (ADR-0013):

| Event | Claude Code | Codex | OpenCode |
|---|---|---|---|
| `permission.request` | `PermissionRequest`: `observe`, `deny`, `allow` (confirmed live); tool selector | `observe`, `deny`; `allow` fails planning (the event could not be triggered, ADR-0015) | `permission.hook("evaluate")`: `observe`, `deny`, `allow` (confirmed live); `selector: all` only (tool selectors fail planning) |
| `subagent.start` | `SubagentStart`: `observe`, `add-context` | same | `observe` only, from a child `session.created` (with `parentID` and `agent`); other effects fail planning |
| `subagent.stop` | `SubagentStop`: `observe`, `continue-turn` | same | `observe` only, from the end of a child session's execution; other effects fail planning |

`allow` ([ADR-0015](adr/0015-permission-allow-effect.md), Claude Code and OpenCode only; the Codex profile declares none) must be declared by the hook and is valid only on `permission.request`. Claude Code does not make a deny hook beat an allow hook (checked live), so planning refuses an allow hook next to a deny hook on that event there; OpenCode never lets an allow overwrite a deny. The plan lists every hook that can auto-approve. Other handler types are not implemented ([ADR-0014](adr/0014-additional-handler-types.md)).

Session end and compaction events (observe only; `envelope.reason` carries the exit reason or the compaction trigger):

| Event | Claude Code | Codex | OpenCode |
|---|---|---|---|
| `session.end` | `SessionEnd` (`reason`): `observe`; confirmed live (`reason: other` at the end of `claude -p`) | `SessionEnd` (`reason`): `observe`; **unconfirmed** (a live `codex exec` fired no hooks at all, and the event only runs on archive, delete, close or idle) | unsupported: sessions persist and OpenCode has no end event (`session.deleted` and `session.archived` are not an end) |
| `compact.before` | `PreCompact` (`trigger`): `observe`; confirmed live (`manual`) | `PreCompact` (`trigger`): `observe`; **unconfirmed** | `session.compaction.started` on `ctx.event.subscribe` (`reason`): `observe`; confirmed live (`reason: manual`) |
| `compact.after` | `PostCompact` (`trigger`): `observe`; confirmed live | `PostCompact` (`trigger`): `observe`; **unconfirmed** | `session.compaction.ended`: `observe`; **unconfirmed** (the event was never seen; only its start was) |

`add-context` on `compact.before` is not offered: Claude Code accepted a `PreCompact` `additionalContext` but it did not reach the compact summary (checked live). Every other effect fails planning on these events.

Fixtures: `tests/fixtures/hooks/*.prompt-session-turn.json`, `*.session-compact.json`.

Live verification (2026-10-22, Claude Code 2.1.287, codex-cli 0.155.1, OpenCode 2.1.0; details in `plans/hooks/phase0-results.md`): the
payloads and output shapes of every supported event were driven through a real non-interactive run, except Codex `permission.request`
(`codex exec` never raised an approval request, so its shape is still documentation-derived). Confirmed and remaining items are listed per fixture in
`confirmed` and `unconfirmed` (`tests/fixtures/hooks/*.json`). Notable findings: `rewrite-output` must return the tool's own result shape (a bare string
is ignored by Claude Code for Bash and shows as `undefined` in OpenCode); Codex `tool_response` is a plain string and Codex has no failure event; an
OpenCode shell command that exits non-zero is outcome `success` (status `completed`), and outcome `failure` means the tool itself errored.
Selector mappings cover the client tools listed in each profile; an unmapped client tool is a named error. Codex does not map `$tools.read`.
