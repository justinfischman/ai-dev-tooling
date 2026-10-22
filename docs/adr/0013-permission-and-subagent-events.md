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
  `subagent.stop` (`observe`, `continue-turn`) as `EventSpec`s. Subagent events take `selector: all` only. All client knowledge stays in profile YAML.
- Claude Code and Codex map them to `PermissionRequest` (`hookSpecificOutput.decision.behavior: deny` with `message`),
  `SubagentStart` (`additionalContext`) and `SubagentStop` (`decision: block` + `reason`, with `stop_hook_active` as `envelope.continuation`).
- OpenCode supports `permission.request` through `permission.hook("evaluate")` (sets `effect: deny` and `message`), with `selector: all` only:
  permission actions are not tool names, so the profile declares no selector mapping and tool selectors fail planning. The hook is skipped for
  configured deny rules (research `opencode-v2.md` section 3), which is harmless for a deny effect.
- OpenCode `subagent.*` is unsupported and fails planning: the only route is the `subagent` tool plus child `session.created` events through
  `ctx.event.subscribe`, which delivered no events in OpenCode bug #44788 and is not retested.
- No canonical `allow` effect is added. Auto-approving a permission is security-relevant and needs its own decision; `ask` is unsupported by Codex.

## Consequences

Every supported cell has a fixture-backed render-and-run test and every unsupported cell a failing-plan test (`tests/hook-structural.test.ts`,
fixtures `tests/fixtures/hooks/*.permission-subagent.json`). Payload field names and native output shapes are documented, not observed live
(see each fixture's `unconfirmed` list). `agent_type` is not mapped into the envelope.
