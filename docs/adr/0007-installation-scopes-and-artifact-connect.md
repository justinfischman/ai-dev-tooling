# ADR-0007: Project and global installation scopes; artifact-then-connect workflow

- **Status:** Accepted (superseded in part by [ADR-0016](0016-per-harness-install-state.md): state is now per harness, schema 4, `.ai-dev-tooling/state/<harness>.yaml`; the install modes and ownership rules stand)
- **Date:** 2026-10-20
- **Authors:** Justin Fischman

---

## Context and Problem Statement

Installing tooling edits files a client reads, sometimes in a personal home directory. The original design
(`47197ce`) built an isolated artifact tree and required an explicit `connect` to apply it to a project.
Users also need to install straight into a harness's own layout, and harnesses place project and
global configuration in different roots (`02b3451`, 2026-10-16).

## Decision

Two ways to install, both managed through `.ai-dev-tooling/state.yaml` (schema version 3):

1. **Artifact then connect.** Without `--scope` or `--target`, `install` renders into an isolated artifact
   directory (`--home`; the default is `~/.local/share/ai-dev-tooling/<harness>`, and `--harness` is required because there is no default harness). `connect --target` applies a
   snapshot to a project; `connect --update`, `disconnect` and `status --check-updates` manage it.
   Modes are recorded as `artifact`, `connected` or `direct`.
2. **Direct scope.** `--scope project|global` installs to the root and path mappings declared by the harness
   profile (`scopes` in `src/harnesses/*.yaml`); `--target` overrides the root; `--target` alone selects the
   project layout. `--home` cannot be combined with a direct destination.

Ownership is per generated file, managed instruction block or MCP configuration entry; edited managed files
block overwrite and removal; unmanaged files are never adopted. Writes use an exclusive lock, byte/mode
preconditions and a rollback journal; interrupted transactions need `recover`. Update tracking is an explicit
status check against recorded sources and content digests; there is no background watcher.
Installation never runs MCP servers, package installers or plugin code and does not change authentication or trust.

## Alternatives Considered

| Alternative | Evaluation |
|---|---|
| Direct install only | Writes to live directories without a reviewable intermediate. |
| Artifact only | Cannot match harnesses that read from a global directory. |
| Background update watcher | Adds a running process and implicit changes; rejected in favor of explicit checks. |
| Adopt pre-existing files | Risks overwriting user content; unmanaged files stay untouched. |

## Rationale

The artifact step lets a user inspect rendered files before they touch a project, while scopes cover the
direct workflow. Both share one ownership model so removal and updates are safe.

## Consequences

### Positive

- Personal surrounding instructions and unrelated settings survive installs and removals.
- Failures roll back; semantic no-ops keep exact bytes.

### Negative / Accepted Trade-offs

- Connections are independent snapshots; refreshing a project needs `connect --update`.
- Multi-file writes are recoverable, not one atomic filesystem snapshot.
- State schema bumps (2 then 3) reject older directories rather than migrate them.

### Mitigations

- `plan` and `--dry-run` preview every change; `recover` restores interrupted transactions.

## Implementation Notes

`src/lib/installation.ts`, `src/lib/storage.ts`, `src/cli.ts`; behavior is documented in [../../src/README.md](../../src/README.md) and [../cli.md](../cli.md).
