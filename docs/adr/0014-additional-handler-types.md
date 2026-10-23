# ADR-0014: Additional hook handler types

- **Status:** Deferred
- **Date:** 2026-10-22
- **Authors:** Justin Fischman

---

## Context and Problem Statement

Hooks have one handler variant, `command` ([ADR-0012](0012-hooks-as-seventh-kind.md)). The plan allows a new `HandlerSpec` variant only where two
clients support it natively (`plans/hooks/01-capability-matrix.md` section 2).

## Decision

Nothing is implemented. Findings per type:

| Type | Claude Code | Codex | OpenCode | Outcome |
|---|---|---|---|---|
| `http`, `prompt`, `agent` | yes | no (`prompt` and `agent` are parsed but skipped) | no | Rejected: one client only |
| `mcp_tool` | yes | yes (not `SessionEnd`) | no | Candidate, blocked |

`mcp_tool` is blocked because the research records only that it takes `server`, `tool` and a `${dotted.field}` input template. It does not record
how a tool result becomes a decision (the canonical `Decision` is produced by the runner from handler stdout), how the config entry is shaped in
each client's file, or how `onError`, timeouts and `cwd` would be enforced without the runner. Accepting it needs new research and a `HandlerAdapter`
registry per ADR; this ADR is Deferred.

**Decision (2026-10-23):** hooks stay `command`-only. A command handler can call an HTTP endpoint or an MCP server itself. No other handler type is planned; reopen this ADR (and move it to Proposed) only if a client-neutral need appears.

## Consequences

`HandlerSpec` remains `command`-only; `command` is the sole type accepted by validation and every profile.
