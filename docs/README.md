# Documentation

Entry point for all project documentation. Requirements source of truth: [`project.devlang`](../project.devlang); the definition kinds and how they compose: [`composition.devlang`](../composition.devlang).
Repository authoring policy for agents and contributors: [`AGENTS.md`](../AGENTS.md).

## Status values

| Status | Meaning |
|---|---|
| Current | Describes the implementation; keep it correct in the same change as the code. |
| Audit | A point-in-time review of the code or collection; may be behind it. |
| Historical | Records earlier work; not a description of today's code. |
| Proposal | Design that is not implemented. |

## Contents

| Document | Purpose | Status | Verified against / owner |
|---|---|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Context, module map, runtime flows, invariants, build | Current | `src/`, verified 2026-10-22 |
| [adr/](adr/README.md) | Architecture decision records and their individual statuses | Current | [ADR-0001](adr/0001-record-architecture-decisions.md) |
| [../CHANGELOG.md](../CHANGELOG.md) | Notable changes, `[Unreleased]` backfilled from `47197ce` | Current | `git log` |
| [definitions.md](definitions.md) | Canonical format: types, layouts, fields, examples | Current | `src/contracts/`, `src/definitions/` |
| [format.md](format.md) | Short summary of the canonical format; overlaps `definitions.md` (merge proposed in the survey) | Current | `src/contracts/` |
| [cli.md](cli.md) | Commands, options, exit codes | Current | `src/cli.ts`, `ai-dev-tooling --help` |
| [harness-transforms.md](harness-transforms.md) | Profile language: references, directives, examples | Current | `src/models/config-file.ts`, `src/harnesses/` |
| [client-compatibility.md](client-compatibility.md) | How definitions map to each harness | Current | `src/harnesses/` |
| [migration-hooks-removal.md](migration-hooks-removal.md) | Cleanup-first migration from installer hooks and plugins to bundles | Current | [ADR-0021](adr/0021-six-kinds-bundles-no-installer-hooks.md) |
| [hooks-design.md](hooks-design.md) | Superseded hooks design; short pointer to ADR-0021 and the migration guide | Superseded | [ADR-0021](adr/0021-six-kinds-bundles-no-installer-hooks.md) |
| [definition-field-coverage.md](definition-field-coverage.md) | Bundled field coverage and cross-harness preservation | Audit | its collection counts are out of date (see below) |
| [harness-audit.md](harness-audit.md) | Harness configuration and discovery audit | Audit | profiles in `src/harnesses/` |
| [agent-equipment.md](agent-equipment.md) | Agent operation binding and sources audit | Audit | `bundled/agents/` |
| [skills-audit.md](skills-audit.md) | All-skills procedural audit; counts describe the earlier Markdown collection | Historical | self-declared |
| [../plans/](../plans/README.md) | Implementation plans, each with a Status line | Historical | see the plans index |
| [../plans/docs-overhaul-survey.md](../plans/docs-overhaul-survey.md) | Gap analysis behind this documentation set | Audit | 2026-10-20 |

Per-directory guides: [../src/README.md](../src/README.md) (runtime and lifecycle),
[../src/lib/README.md](../src/lib/README.md), [../src/harnesses/README.md](../src/harnesses/README.md),
[../src/contracts/README.md](../src/contracts/README.md), [../bundled/README.md](../bundled/README.md),
[../tests/README.md](../tests/README.md), [../scripts/README.md](../scripts/README.md).

## Documentation rule

Every change updates the affected documents in the same change:

- `docs/ARCHITECTURE.md` when modules, flows or invariants change;
- an ADR when a decision meets the threshold in [ADR-0001](adr/0001-record-architecture-decisions.md) (never rewrite an Accepted ADR; supersede it);
- `CHANGELOG.md` under `[Unreleased]`, marking breaking changes;
- the READMEs and `docs/` pages of the directories and commands touched;
- this index when a document is added, removed or changes status;
- `project.devlang` when requirements change, and `composition.devlang` when the definition kinds or their composition change.

Documentation follows the repository's harness-agnostic rule: outside profile documentation, do not describe harness-specific logic in `src/`
or hard-wire one harness in examples. Do not state counts of the bundled collection in prose; link to [../bundled/README.md](../bundled/README.md).
Enforcement is by review today; automated checks are proposed in the survey and not implemented.

## Known stale items (outside the documentation overhaul; not fixed)

- `definition-field-coverage.md` says "17 agents, 74 skills, 35 rules, 11 MCPs, one command, and one plugin (139 total)". On 2026-10-20 `bundled/` held 17 agents, 74 skills, 38 rules (35 named `rule-*` plus `agent-collaboration`, `cite-evidence`, `skill-execution`), 11 MCPs, 1 plugin and 1 command, 142 in total (2026-11-01: no hooks; `bundled/` is now 17 agents, 76 skills, 34 rules, 11 MCPs, 1 bundle and 1 command, 140 in total).
