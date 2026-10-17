# All-skills procedural audit

Historical procedural audit: counts below describe the earlier Markdown collection. Canonical entrypoints are now SKILL.yaml/RULE.yaml and repeated MCP declarations were consolidated into MCP.yaml packages; see [current definition contracts](definitions.md).

The audit covered all 74 skill entrypoints and every owned reference, template, helper, test, schema and connection resource: 249 authored files (74 entrypoints + 175 resources), plus 3 generated helper JavaScript files inspected for agreement with their TypeScript sources. None of the 74 capsules was excluded. All entrypoints now import the shared neutral execution rule; resource edits were selective, preserving substantive knowledge and implementation examples.

## Findings and resulting contract

Fixed catalog actor references existed in five capsules: code-review, execute-plan, go, orchestrate-change, and project-advisor-generator. Four declared nonempty actor dependencies. The two coordinating workflows and their resources forced named dispatch and prohibited all direct execution, preventing reusable standalone application. Their procedures now derive phased ready work requests from goals/plans/results; actors select available equipped executors, preserve ownership/prerequisites, and feed accepted evidence back into the procedure.

Ordinary investigation, editing, validation and domain-review skills remain actionable input-to-output procedures. Unavailable/out-of-scope operations produce neutral work requirements rather than invented success or mandatory delegation. The canonical request includes goal, applicable skills, complete inputs, scope, necessary operations, restrictions, prerequisites, expected output and acceptance. Results distinguish artifacts and actual check evidence from status claims. Actor/tool IDs are not request fields.

Generic source/context skills no longer force a particular filesystem/graph backend. Intentional integration capsules retain MCP configurations and necessary protocol concepts—coverage/freshness, targeted definitions, receipts/revisions, transport/runtime prerequisites—and owned helper interfaces. Invocation binding lives with actors and current schemas. Generated actor templates retain exact tools/agents fields because those are the artifact being authored. Validator commands and code examples are domain implementation knowledge, not model-tool APIs; they remain within permission/authorization boundaries.

The canonical rules are [skill execution](../bundled/rules/skill-execution/RULE.yaml), its [request/result contract](../bundled/rules/skill-execution/references/work-request.md), and actor-side [routing guidance](../bundled/rules/agent-collaboration/references/actor-routing.md). No canonical definition is duplicated into skill resources.

## Complete coverage

Every row includes one audited/edited entrypoint. Resource counts exclude generated JavaScript; all listed resources were inspected, with edits distinguished from retained knowledge. Sources remain in the owning capsule.

| Skill | Authored files | Resource disposition / preserved procedure |
| --- | ---: | --- |
| analyze-and-plan | 5 | Planning criteria/templates retained; actor/tool selection removed from common execution contract. |
| answer-question | 6 | Resources audited and retained; neutral operation requirements in entrypoint. |
| audit-codebase-graph | 2 | Integration/graph operations remain semantic; setup/configuration, assurance tiers and coverage/result knowledge retained; runtime binding belongs to actor. |
| browser-automation | 3 | Integration/graph operations remain semantic; setup/configuration, assurance tiers and coverage/result knowledge retained; runtime binding belongs to actor. |
| change-audit | 3 | Resources audited and retained; neutral operation requirements in entrypoint. |
| code-review | 4 | Replaced fixed reviewer dispatch with domain procedures/work requests; retained review focus/report resources. |
| codebase-knowledge-graph | 3 | Integration/graph operations remain semantic; setup/configuration, assurance tiers and coverage/result knowledge retained; runtime binding belongs to actor. |
| conversation-handoff | 2 | Resources audited and retained; neutral operation requirements in entrypoint. |
| decompose-task | 5 | Decomposition and named-step/assumption/test criteria retained; neutral execution contract added. |
| deep-context | 10 | Resources audited and retained; neutral operation requirements in entrypoint. |
| deep-explore-and-group | 3 | Resources audited and retained; neutral operation requirements in entrypoint. |
| dependency-management | 2 | Resources audited and retained; neutral operation requirements in entrypoint. |
| devlang | 8 | Abstracted lookup invocation; retained targeted tags/properties/schema semantics, live helper/protocol tests and pinned runtime. |
| docstring-requirements | 2 | Resources audited and retained; neutral operation requirements in entrypoint. |
| error-boundary-components | 3 | Resources audited and retained; neutral operation requirements in entrypoint. |
| evidence-notes | 1 | Resources audited and retained; neutral operation requirements in entrypoint. |
| execute-plan | 8 | Reworked all phase resources into ready requests/results; retained tier ordering, ownership and mandatory verification. |
| extract-patterns | 3 | Resources audited and retained; neutral operation requirements in entrypoint. |
| factory-pattern-libraries | 3 | Resources audited and retained; neutral operation requirements in entrypoint. |
| filesystem-access | 2 | Abstracted scope-inspection invocation; retained effective-root and authorization checks. |
| git-commit-detailed | 4 | Resources audited and retained; neutral operation requirements in entrypoint. |
| github-operations | 3 | Integration/graph operations remain semantic; setup/configuration, assurance tiers and coverage/result knowledge retained; runtime binding belongs to actor. |
| go | 2 | Replaced actor route table with intent-to-skill/operation requirements. |
| handle-general-task | 2 | Resources audited and retained; neutral operation requirements in entrypoint. |
| impact-check | 5 | Resources audited and retained; neutral operation requirements in entrypoint. |
| improve-agents | 5 | Resources audited and retained; neutral operation requirements in entrypoint. |
| library-documentation | 3 | Integration/graph operations remain semantic; setup/configuration, assurance tiers and coverage/result knowledge retained; runtime binding belongs to actor. |
| linear-issue-tracking | 3 | Integration/graph operations remain semantic; setup/configuration, assurance tiers and coverage/result knowledge retained; runtime binding belongs to actor. |
| list-structure | 2 | Resources audited and retained; neutral operation requirements in entrypoint. |
| llm-workflow | 2 | Abstracted runtime call names; retained configured tasks, scope, receipts/revisions, duplicate-prevention and proposal validation. |
| manage-packages | 4 | Resources audited and retained; neutral operation requirements in entrypoint. |
| map-impact | 4 | Resources audited and retained; neutral operation requirements in entrypoint. |
| mcp-tool-discovery | 1 | Integration/graph operations remain semantic; setup/configuration, assurance tiers and coverage/result knowledge retained; runtime binding belongs to actor. |
| obsidian-notes | 2 | Integration/graph operations remain semantic; setup/configuration, assurance tiers and coverage/result knowledge retained; runtime binding belongs to actor. |
| orchestrate-change | 2 | Reworked phase procedure; report template distinguishes pending requests from performed changes. |
| project-advisor-generator | 10 | Resources audited and retained; neutral operation requirements in entrypoint. |
| project-summary | 3 | Resources audited and retained; neutral operation requirements in entrypoint. |
| python-naming-conventions | 2 | Resources audited and retained; neutral operation requirements in entrypoint. |
| read-files | 2 | Resources audited and retained; neutral operation requirements in entrypoint. |
| refactor | 3 | Resources audited and retained; neutral operation requirements in entrypoint. |
| review-architecture | 1 | Resources audited and retained; neutral operation requirements in entrypoint. |
| review-performance | 1 | Resources audited and retained; neutral operation requirements in entrypoint. |
| review-proposal | 2 | Resources audited and retained; neutral operation requirements in entrypoint. |
| review-python-file | 4 | Resources audited and retained; neutral operation requirements in entrypoint. |
| review-react-component | 4 | Resources audited and retained; neutral operation requirements in entrypoint. |
| review-requirements | 1 | Resources audited and retained; neutral operation requirements in entrypoint. |
| review-security | 1 | Resources audited and retained; neutral operation requirements in entrypoint. |
| review-test-coverage | 1 | Resources audited and retained; neutral operation requirements in entrypoint. |
| safe-add-dependency | 4 | Resources audited and retained; neutral operation requirements in entrypoint. |
| safe-add-import | 3 | Resources audited and retained; neutral operation requirements in entrypoint. |
| safe-change-function-signature | 5 | Resources audited and retained; neutral operation requirements in entrypoint. |
| safe-copy-paste-code | 6 | Resources audited and retained; neutral operation requirements in entrypoint. |
| safe-delete-code | 4 | Resources audited and retained; neutral operation requirements in entrypoint. |
| safe-extract-function | 5 | Resources audited and retained; neutral operation requirements in entrypoint. |
| safe-modify-api-endpoint | 6 | Resources audited and retained; neutral operation requirements in entrypoint. |
| safe-modify-dict-key | 4 | Resources audited and retained; neutral operation requirements in entrypoint. |
| safe-move-file | 3 | Resources audited and retained; neutral operation requirements in entrypoint. |
| safe-rename-symbol | 5 | Resources audited and retained; neutral operation requirements in entrypoint. |
| safe-update-dependency | 5 | Resources audited and retained; neutral operation requirements in entrypoint. |
| scout-codebase-graph | 2 | Integration/graph operations remain semantic; setup/configuration, assurance tiers and coverage/result knowledge retained; runtime binding belongs to actor. |
| search-code | 2 | Resources audited and retained; neutral operation requirements in entrypoint. |
| shell-execution | 2 | Abstracted foreground/background invocation; retained cwd/quoting/process ownership and safe execution conditions. |
| software-engineering-patterns | 2 | Resources audited and retained; neutral operation requirements in entrypoint. |
| testing-standards | 3 | Resources audited and retained; neutral operation requirements in entrypoint. |
| trace-dependencies | 3 | Resources audited and retained; neutral operation requirements in entrypoint. |
| typescript-naming-conventions | 2 | Resources audited and retained; neutral operation requirements in entrypoint. |
| update-docs | 3 | Resources audited and retained; neutral operation requirements in entrypoint. |
| validate | 4 | Resources audited and retained; neutral operation requirements in entrypoint. |
| validate-plan | 3 | Resources audited and retained; neutral operation requirements in entrypoint. |
| veracode-compliance | 4 | Resources audited and retained; neutral operation requirements in entrypoint. |
| verify-codebase-graph | 2 | Integration/graph operations remain semantic; setup/configuration, assurance tiers and coverage/result knowledge retained; runtime binding belongs to actor. |
| walk-project-notes | 3 | Resources audited and retained; neutral operation requirements in entrypoint. |
| write-code | 4 | Resources audited and retained; neutral operation requirements in entrypoint. |
| write-tests | 3 | Resources audited and retained; neutral operation requirements in entrypoint. |

## Installation and validation limits

Every bundled skill closure includes procedural/rule dependencies and any intentional integration configuration, with no fixed actor dependencies. Actor selections retain their declared tools/delegate catalog and transitive closures. External sources still support actor dependency metadata; this is a bundled authoring constraint rather than removal of universal format support. Wildcards expand against the appropriate source/installed catalog and preserve the same closure semantics.

Regression checks cover every skill's neutral rule, absence of actor dependencies/names/runtime bindings, phased result inputs, canonical request schema, actor equipment/routing, resource links and standalone installation. Existing helper/package/client tests preserve portable resources and strict compilation. These checks demonstrate static catalog/projection behavior; they do not prove live tools or model execution.

The requested llm-workflow runtime was used for bounded local-only review of the contract and ordinary skills. Both attempts failed to produce an accepted outcome and returned no usable artifacts, so they supplied no acceptance evidence. Host source review and checks remained authoritative. No personal installation, configuration update, service launch or model setup changes were performed.
