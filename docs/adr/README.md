# Architecture decision records

Records of significant architecture decisions. Format, lifecycle and the threshold for writing an ADR are
defined in [ADR-0001](0001-record-architecture-decisions.md); copy [0000-template.md](0000-template.md) for a new one.

| ADR | Title | Status |
|---|---|---|
| [0001](0001-record-architecture-decisions.md) | Record architecture decisions | Accepted |
| [0002](0002-harness-agnostic-core.md) | Harness-agnostic core; harness knowledge only in profile YAML | Accepted |
| [0003](0003-six-canonical-definitions.md) | Six canonical definitions, each with a YAML entrypoint, TypeScript interface and contract | Accepted |
| [0004](0004-dependency-closure-and-capability-groups.md) | Transitive dependency closure and prefixed capability tool groups | Accepted |
| [0005](0005-declarative-profile-language.md) | Declarative harness profile language (directives, `$when` / `$assert`, `{name:arg}` actions) | Accepted; extended by ADR-0023 |
| [0006](0006-native-output-is-generated.md) | Native output is generated, never canonical; `embedContract` per kind | Accepted |
| [0007](0007-installation-scopes-and-artifact-connect.md) | Project and global installation scopes; artifact-then-connect workflow | Accepted |
| [0008](0008-skills-neutral-actors-own-delegation.md) | Skills are neutral procedures; actors own delegation and tool binding | Accepted |
| [0009](0009-typescript-only-strict.md) | Strict TypeScript only; no untyped JavaScript implementations | Accepted |
| [0010](0010-token-reduction.md) | Token reduction: on-demand skills, contract-free always-on rules, usage report | Accepted |
| [0011](0011-golden-output-and-isolated-tests.md) | Golden output per profile; tests use temporary roots and fixtures | Accepted |
| [0012](0012-hooks-as-seventh-kind.md) | Hooks as a seventh canonical kind | Superseded by ADR-0021 |
| [0013](0013-permission-and-subagent-events.md) | Permission and subagent hook events | Superseded by ADR-0021 |
| [0015](0015-permission-allow-effect.md) | Canonical allow effect on permission.request | Superseded by ADR-0021 |
| [0016](0016-per-harness-install-state.md) | Per-harness install state and composed AGENTS.md block | Accepted |
| [0017](0017-canonical-tool-references-and-shapes.md) | Canonical tool references and shapes at contract boundaries | Hook portions superseded by ADR-0021; payload portions by ADR-0020 |
| [0018](0018-tool-shapes-belong-to-their-owners.md) | Tool shapes belong to their owners | Payload portions superseded by ADR-0020; hook portions by ADR-0021 |
| [0019](0019-synthetic-unit-tests-and-profile-validation.md) | Synthetic unit tests and native-profile CLI validation | Accepted |
| [0020](0020-canonical-identity-native-payloads.md) | Canonical tool identity and provider-owned payloads | Hook envelope portions superseded by ADR-0021 |
| [0021](0021-six-kinds-bundles-no-installer-hooks.md) | Six kinds, portable bundles and no installer-owned hooks | Accepted |
| [0022](0022-skills-and-rules-grant-tools.md) | Skills and rules grant tools to installed agents | Accepted |
| [0023](0023-generic-render-transforms.md) | Generic render transforms (profile model, sinks, contract-derived coverage) | Accepted |
| [0024](0024-dependents-grant-target.md) | `@dependents` grant target: grants follow direct dependency | Accepted |
| [0014](0014-additional-handler-types.md) | Additional hook handler types | Deferred; superseded by ADR-0021 |

Statuses: Proposed, Accepted, Deferred, Superseded by ADR-NNNN. An Accepted ADR is never rewritten; a new ADR
supersedes it. ADRs 0002 to 0011 were recorded retroactively on 2026-10-20 from `AGENTS.md`, the source and git history.
