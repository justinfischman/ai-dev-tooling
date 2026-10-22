# ADR-0013: Permission and subagent hook events

- **Status:** Accepted
- **Date:** 2026-10-22
- **Authors:** Justin Fischman

---

## Context and Problem Statement

[ADR-0012](0012-hooks-as-seventh-kind.md) shipped `tool.before`, `tool.after`, `prompt.submit`, `session.start` and
`turn.end`. Phase 4 of `plans/hooks/03-implementation-plan.md` adds `permission.request` and `subagent.start` /
`subagent.stop`, which Claude Code and Codex expose natively and OpenCode v2 only partly (`plans/hooks/01-capability-matrix.md`).

## Decision

- Register `permission.request` (effects `observe`, `deny`; takes a tool selector), `subagent.start` (`observe`, `add-context`) and
  `subagent.stop` (`observe`, `continue-turn`) as `EventSpec`s. Subagent events take `selector: all` only. All client knowledge stays in profile YAML. (Update: `permission.request` later gained `allow`, see [ADR-0015](0015-permission-allow-effect.md).)
- Claude Code and Codex map them to `PermissionRequest` (`hookSpecificOutput.decision.behavior: deny` with `message`),
  `SubagentStart` (`additionalContext`) and `SubagentStop` (`decision: block` + `reason`, with `stop_hook_active` as `envelope.continuation`).
- OpenCode supports `permission.request` through `permission.hook("evaluate")` (sets `effect: deny` and `message`), with `selector: all` only:
  permission actions are not tool names, so the profile declares no selector mapping and tool selectors fail planning. The hook is skipped for
  configured deny rules (research `opencode-v2.md` section 3), which is harmless for a deny effect. With `onError: deny` the generated plugin sets the
  deny effect explicitly when the runner fails (it does not rely on throw semantics, which are undocumented for this hook); the runner itself already turns
  handler crashes and timeouts into a deny decision.
- Update (2026-10-22): OpenCode `subagent.start`, `subagent.stop` and `turn.end` are now supported observe-only from `ctx.event.subscribe` (bug #44788 retested and fixed in 2.1.0: child `session.created` carries `parentID` and `agent`, `session.execution.succeeded|failed` end a turn); other effects fail planning. The next bullet is the original decision.
- OpenCode `subagent.*` was unsupported and failed planning: the only route is the `subagent` tool plus child `session.created` events through
  `ctx.event.subscribe`, which delivered no events in OpenCode bug #44788 and is not retested.
- No canonical `allow` effect is added here. Auto-approving a permission is security-relevant and was decided separately in [ADR-0015](0015-permission-allow-effect.md); `ask` is unsupported by Codex.

## Consequences

Every supported cell has a fixture-backed render-and-run test and every unsupported cell a failing-plan test (`tests/hook-structural.test.ts`,
fixtures `tests/fixtures/hooks/*.permission-subagent.json`). Payload field names and native output shapes were checked live on 2026-10-22 (Claude Code 2.1.287, codex-cli 0.155.1, OpenCode 2.1.0; see each fixture's
`confirmed` and `unconfirmed` lists and `plans/hooks/phase0-results.md`). Confirmed: Claude Code permission deny and subagent add-context and continue-turn; Codex
subagent add-context and continue-turn; OpenCode `evaluate` deny with message. Not confirmed: Codex `permission.request` (`codex exec` never raised an approval request),
so its stdin and deny shape remain documentation-derived. The OpenCode #44788 retest found `ctx.event.subscribe` working, which makes observe-only
`subagent.*` possible later; They were implemented afterwards (see the Update bullet above). The status stays Accepted. Fail-closed behavior for `permission.request` is tested on all three clients. `agent_type` is mapped into `envelope.agentType` for the subagent events (confirmed in the live payloads).
