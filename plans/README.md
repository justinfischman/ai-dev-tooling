# Plans

Implementation plans and handoffs. Requirements are in [`project.devlang`](../project.devlang). Plans record intent
at the time they were written; [ADRs](../docs/adr/README.md), [ARCHITECTURE](../docs/ARCHITECTURE.md) and
[CHANGELOG](../CHANGELOG.md) are authoritative over a plan.

## Status convention

Each plan has exactly one `Status:` line directly under its title, starting with one of:

| Value | Meaning |
|---|---|
| Planned | Not started. |
| In progress | Work is under way. |
| Complete | Built; the plan matches what shipped, or says where it differs. |
| Historical | Describes earlier work or a layout that no longer exists; kept for context. |

Survey and proposal documents may use a descriptive value (for example `survey`, `proposal`). Update the line in the change that changes the plan's state.

| Plan | Status |
|---|---|
| [typescript-migration-plan.md](typescript-migration-plan.md) | Complete |
| [bundled-role-skill-refactor-plan.md](bundled-role-skill-refactor-plan.md) | Complete |
| [universal-installer-implementation-plan.md](universal-installer-implementation-plan.md) | Historical |
| [client-integration-plan.md](client-integration-plan.md) | Historical |
| [agents-skills-split-handoff.md](agents-skills-split-handoff.md) | Historical |
| [docs-overhaul-survey.md](docs-overhaul-survey.md) | survey |
| [multi-harness-install-root-plan.md](multi-harness-install-root-plan.md) | Complete |
| [canonical-tools-completion-handoff.md](canonical-tools-completion-handoff.md) | Complete — installer simplification merged locally |
| [plugin-to-bundle-plan.md](plugin-to-bundle-plan.md) | Planned — remove hooks/runtime, rename plugins to bundles, add concise guide skill |
| [canonical-tool-references-plan.md](canonical-tool-references-plan.md) | Historical — unfinished work superseded |
| [tool-definitions-extension-plan.md](tool-definitions-extension-plan.md) | Historical — payload normalization superseded |
| [canonical-tool-identity-native-payloads-plan.md](canonical-tool-identity-native-payloads-plan.md) | Complete — identity/native payload contract; consumer remains separate |
| [test-fake-profile-migration-plan.md](test-fake-profile-migration-plan.md) | Complete |

`plans/hooks/` holds the hooks design effort (Status: Implemented; the plan documents are kept as the record) and is maintained separately ([ADR-0012](../docs/adr/0012-hooks-as-seventh-kind.md)).

Current decision: retain canonical tool identities, pass native payloads and let consumers own adapters. Capture expansion is stopped; the new plan includes the commit-history assessment and exact removal/migration steps. Runtime now implements envelope 3/config 2 (ADR-0020); the next proposal removes installer-owned hooks/runtime and replaces the plugin kind with portable bundles (six retained kinds).
