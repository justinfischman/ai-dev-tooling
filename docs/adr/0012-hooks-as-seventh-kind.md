# ADR-0012: Hooks as a seventh canonical kind

- **Status:** Superseded by [ADR-0021](0021-six-kinds-bundles-no-installer-hooks.md)
- **Date:** 2026-10-22 (proposed 2026-10-20)
- **Authors:** Justin Fischman

---

## Context and Problem Statement

Clients can run user code on tool events. The repository had no way to package, version, install or remove such
behavior, and plugins explicitly exclude native plugin runtime hooks. Research (`plans/hooks/research/`) showed that the
original proposal's premises were too narrow: Codex has native hooks, and blocking and input rewriting are natively
supported by every target client, so "observe-only" was not the right first scope.

## Decision

Add `hook` as a first-class canonical kind (`hooks/<name>/HOOK.yaml`) with the same identity, versioning, dependency
closure, source snapshots and ownership as the other six kinds. A hook declares canonical events, a tool selector, the
effects it may have (`observe`, `deny`, `rewrite-input` in the pilot; `rewrite-output` and `add-context` added in Phase 2, `continue-turn` in Phase 3; `allow` later, on `permission.request` only, see ADR-0015; events `session.end`, `compact.*` and ADR-0013's are implemented too), a `command` handler and `onUnsupported`.
The pilot supported one event, `tool.before`, on Claude Code, Codex and OpenCode (v2 plugin API), through profile YAML only.
Phase 3 added `prompt.submit`, `session.start` and `turn.end` (OpenCode supports only `prompt.submit` observe). Phase 2 (2026-10-22) added `tool.after` with per-outcome mapping; unsupported cells (Codex `failure` and `rewrite-output`, OpenCode `add-context`) fail planning. See `docs/client-compatibility.md`.

- **Profiles decide, code does not.** Each profile has a required `hooks` block: `mode: config` (registration groups
  merged into a native config file), `mode: file` (one generated plugin file per hook) or `mode: none`, plus per event the
  native name, honoured effects, a selector mapping (profile-driven native tool ids), and the `input`/`output` mapping data
  the portable runner interprets. No harness name appears in `src/` (`tests/harness-agnostic.test.ts`).
- **One portable runner.** `src/runtime` is compiled JavaScript copied into every hook's `runner/` directory; it is the
  only command a client registers. It maps the native payload to a canonical envelope, runs the handler without a shell,
  applies `onError` (`FailOpen`/`FailClosed`), bounds input and output, and maps the decision back natively.
- **Object design.** `KindProjector`/`ProjectorRegistry` (the only seam `render` gained; existing kinds are not migrated),
  `CompatibilityPolicy` (strict, decorated by skip-aware), `RegistrationBuilder`, `HookEmitter` strategies
  (`ConfigGroupEmitter`, `GeneratedFileEmitter`, `NullEmitter`), and `ConfigMergeStrategy` (`EntryMerge`, `GroupMerge`) for
  ownership of individual groups inside shared config arrays. Details: `plans/hooks/04-object-design.md`, `docs/ARCHITECTURE.md`.
- **OpenCode v2.** Hooks are a generated plain `export default {id, setup}` plugin with no import of the plugin package;
  Phase 0 smoke on opencode 2.1.0 confirmed loading, blocking by throwing, rewriting by assigning `event.input`, and the
  tool ids (`shell`, `read`) that the profile maps.
  End-to-end check (2026-10-22, opencode 2.1.0): the installed `block-dotenv-reads` plugin blocked a `.env` read in a
  real project (checked with gemini). A weak local model (deepseek-r1) did not call the `read` tool
  and so proved nothing; use a model that reports tool errors when testing.
- **Smoke results** (`plans/hooks/phase0-results.md`): Codex accepts the group JSON and lists installed hooks as untrusted
  until reviewed in `/hooks` (the profile note says so); a target holding hooks in both `hooks.json` and inline config
  loads both and warns. Claude Code loaded the group JSON; `PreToolUse` firing and Codex runtime stdin were not exercised
  without credentials and remain unverified.

## Non-goals

- A `native` handler escape hatch (client code in a definition): it would put client knowledge into canonical definitions.
- `http`, `mcp_tool`, `prompt` and `agent` handlers; events other than `tool.before`, `tool.after`, `prompt.submit`, `session.start`, `session.end`, `compact.before`, `compact.after` and `turn.end` (`permission.request` and `subagent.*` are in [ADR-0013](0013-permission-and-subagent-events.md), other handler types deferred in [ADR-0014](0014-additional-handler-types.md): hooks stay command-only); subagent-scoped and plugin-native
  hook files; migrating the existing kinds to `KindProjector`.
- Warning about hooks held in two native files of one target (Codex hooks file plus inline config): not part of the original scope; added afterwards as the generic profile field `hooks.config.otherSources` (planning notes the other file when it already holds hook entries).

## Alternatives Considered

| Alternative | Evaluation |
|---|---|
| Hooks as plugin contents only | Plugins are portable bundles of other definitions; hooks need their own contract and ownership. |
| Native hook files as sources | Violates [ADR-0006](0006-native-output-is-generated.md). |
| Observe-only hooks first | Blocking and rewriting are natively supported; the portable decision protocol covers them. |
| Per-client branches in `src/` | Violates [ADR-0002](0002-harness-agnostic-core.md); replaced by profile data and generic strategies. |

## Consequences

A seventh entry in `KINDS`, `src/contracts/hook.yaml`, a required `hooks` block in every profile, group-level config
ownership recorded in the installer state (optional `merge` field), and a shipped runner under `dist/src/runtime`.
Hooks are guardrails, not enforcement: clients document incomplete coverage, and installed hooks may need user review.
See [ADR-0003](0003-six-canonical-definitions.md) for what adding a kind touches.

## Implementation Notes

Landed in `9db86a5` through the step commits of `plans/hooks/03-implementation-plan.md`. The bundled example is
`bundled/hooks/block-dotenv-reads`. Reference: [definitions.md](../definitions.md), [harness-transforms.md](../harness-transforms.md).
