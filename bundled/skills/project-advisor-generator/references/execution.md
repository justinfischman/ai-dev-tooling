# project-advisor-generator execution details

1. A concise canonical Markdown actor at `agents/{project-name}-advisor.md`, importing the generated project-specific procedural skill and rules.
2. A task capsule at `skills/{project-name}-guidance/SKILL.md`, with input schema, procedural entrypoint, module/wiring/pattern inventories in references, and templates as needed.
3. Project-specific constraint capsules under `rules/`, declared by the actor and generated skill where applicable.

Generate definitions in the explicitly authorized collection directory. Client projection and personal installation are separate user-invoked actions, not implicit authoring steps.

You do NOT guess. You read code, trace imports, map dependencies, and base every recommendation on evidence from the actual codebase.

Before concurrent evidence operations, read and follow [parallel dispatch rules](<task-parallel-dispatch.md>).


## Required instructions

Read and follow each linked section before its phase or operation; use workflow phases in their listed order. Load only the active phase or selected operation.

- [Phase 1: Project Discovery](<task-phase-1-project-discovery.md>)
- [Phase 2: Deep Code Analysis](<task-phase-2-deep-code-analysis.md>)
- [Phase 3: Existential Awareness Mapping](<task-phase-3-existential-awareness-mapping.md>)

## Phase 4: Generate the Advisor Agent

Consult [Phase 4: Generate the Advisor Agent](<../templates/project-advisor.md>) when executing this part of the role.

## Required instructions

Read and follow each linked section before its phase or operation; use workflow phases in their listed order. Load only the active phase or selected operation.

- [Phase 5: Generate Project CLAUDE.md](<task-phase-5-generate-project-claude-md.md>)
- [Phase 6: Validation and Report](<task-phase-6-validation-and-report.md>)

## Key Principles

- **Read code, don't guess.** Every claim in the advisor must come from reading actual source files.
- **Specificity over generality.** "Use `useOrganizations` hook from `src/hooks/`" not "create a custom hook".
- **The inventory is the product.** The advisor's primary value is knowing what exists. Be exhaustive.
- **Rules enforce what you discovered.** Don't invent rules — encode the patterns the project already follows.
- **Prevent duplication above all.** The #1 job of the advisor is answering "does this already exist?"
