# ADR-0012: Hooks as a seventh canonical kind

- **Status:** Proposed
- **Date:** 2026-10-20
- **Authors:** Justin Fischman

---

## Context and Problem Statement

Clients can run user code on tool events (before and after a tool call). The repository has no way to
package, version, install or remove such behavior, and plugins explicitly exclude native plugin runtime
hooks. A design proposal exists; nothing is implemented.

## Decision

Proposed, not yet accepted: add `hook` as a first-class canonical kind with the same identity, versioning, dependency
closure, source snapshots and ownership as the six existing kinds, starting with observe-only hooks.
The full design (package layout `HOOK.yaml`, types, event translation table, runner protocol, boundaries and
implementation order) is in [../hooks-design.md](../hooks-design.md); it is the authoritative text. This ADR does not
repeat it. Work on the design continues under `plans/hooks/`.

The decision would be accepted when its first implementing change lands, as with every ADR here.

## Alternatives Considered

| Alternative | Evaluation |
|---|---|
| Hooks as plugin contents only | Plugins today are portable bundles of other definitions; hooks need their own contract and ownership. |
| Native hook files as sources | Violates [ADR-0006](0006-native-output-is-generated.md). |
| Blocking and permission-decision hooks first | The design defers them until allow/ask/deny behavior is tested on all clients. |

## Rationale

See [../hooks-design.md](../hooks-design.md).

## Consequences

If accepted: a seventh entry in `KINDS`, a `src/contracts/hook.yaml`, harness schema extensions with explicit
rejection by profiles that lack hook support, and ownership at the level of individual hook registrations
(see [ADR-0003](0003-six-canonical-definitions.md) for what adding a kind touches).

## Implementation Notes

None; the `hook` kind does not exist in `src/types.ts`.
