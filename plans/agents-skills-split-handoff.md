# Agents and skills split: remaining work

Status: Historical. A handoff written before the TypeScript rebuild; the current layout is in [the TypeScript migration plan](typescript-migration-plan.md) and [the architecture](../docs/ARCHITECTURE.md).

Historical plan: JavaScript source paths and archive references below describe earlier work. The current layout and cleanup are recorded in [the TypeScript migration plan](typescript-migration-plan.md).

## Start here: context for the next agent

You are taking over an interrupted implementation in `/Users/justinfischman/Documents/projects/ai-dev-tooling`. The previous agents will not finish and their messages or runtime state are unavailable. Do not wait for them, contact them, or depend on their reports. Use the files and Git diff in this checkout as the source of truth. Complete the existing implementation; do not restart the migration from scratch.

The user explained that this repository formerly had an `agents/` directory whose role definitions were converted into skills. They now want a proper separation: identify executable agent roles, extract each into `agents/<agent-name>.md` with agent frontmatter, and let agents reference reusable skills. Workflow procedures and reference knowledge should remain skills. The user authorized these repository changes, but did not request a commit, installation into personal client directories, or publication.

Read the current root `AGENTS.md` before working. Its authoring rules distinguish procedures that dispatch agents from agents that execute tasks. Follow those rules, preserve explicit skill installation, and keep MCP installers self-contained.

## Goal

Restore canonical executable agent definitions in `agents/<agent-name>.md`, separate from workflow, capability, and reference skills. Preserve agent behavior, valid frontmatter, resources, and explicit skill references.

## Implementation left in the checkout (verify before relying on it)

- Extracted 35 role capsules into `agents/`, with `name`, `description`, and `skills` frontmatter. Coordinator agents also declare `agents` dependencies.
- Preserved role instructions, output templates, capability restrictions, and MCP declarations in `agents/resources/<name>/`.
- Removed migrated role capsules from `skills/`, retaining 74 workflow/reference/capability skills.
- Kept `analyze-and-plan` as a workflow skill and extracted `analyze-and-plan-alternative` as an agent.
- Updated workflow metadata to distinguish agent dependencies from skill dependencies.
- Updated build/catalog validation, package contents, README, repository authoring guidance, and cleanup behavior for canonical agents.
- Added `agents/manifest.json`; do not move it into the client-owned `.agents/` directory.
- Independent review confirmed preserved resources, resolved local Markdown links, and no stale links to removed role entrypoints.
- Integration worker reported `npm run build`, `npm run check`, and `npm test` passing with 74 skills, 35 agents, and 35 tests before its final resource-check strengthening.

## Remaining steps

1. Establish the actual checkout state with `git status --short`, `git diff --stat`, and targeted diffs. Inventory `agents/*.md`, `agents/resources/`, surviving `skills/*/SKILL.md`, and generated manifests/catalogs. The prior run was interrupted while resource validation and integration review were in progress; treat all outstanding work as yours. Inspect `scripts/build-skills.mjs`, `scripts/skill-document.mjs`, `scripts/agent-cleanup-config.mjs`, `scripts/cleanup-agent-installations.mjs`, `tests/tooling.test.mjs`, `tests/agent-cleanup.test.mjs`, `package.json`, README, INDEX, and the agent manifest as applicable. Check whether the pending validation changes actually landed.
2. Review the catalog/schema changes: validate agent names and descriptions, all `skills` references against canonical skills, all `agents` references against canonical agents, and bundled resource links. Ensure metadata does not imply automatic skill installation or universal client support for custom fields.
3. Confirm moved MCP resources remain self-contained and references to installer/configuration resources still resolve. Check that cleanup preserves canonical agent files and symlinks while retaining its intended handling of obsolete installations.
4. Review README and `AGENTS.md` for accurate instructions about canonical ownership, explicit skill selection, portable agent definitions, and any client-specific installation limitations. Avoid claiming a new agent installer exists unless implemented.
5. Run `npm run build`, then `npm run check`, then `npm test` after the last edits. Fix substantive failures without weakening validation. The earlier passing results are historical reports, not proof of the final interrupted state. Record fresh results for the checkout you finish.
6. Inspect `git diff --stat`, relevant diffs, and `git status --short`. Preserve pre-existing/unrelated modifications and untracked files. Do not stage or commit unless requested.
7. Report completion with a link to `agents/`, the 35-agent extraction, retained skill distinction, and final validation results. Mention any actual unresolved client portability limitation.

## Working state and boundaries

- All remaining ownership transfers to you. No previous agent will provide a final report or complete pending edits.
- Work is in the existing checkout; no separate worktree was created for this task.
- Many deletions under migrated role skills and new `agents/` files are intentional migration changes. Compare former role content against Git HEAD when checking preservation.
- Some other modifications and untracked files may predate this task. Do not revert, delete, or overwrite unrelated work. If attribution is uncertain, inspect the content and keep changes outside this task intact.
- Agent frontmatter currently uses `skills` for reusable skill references and `agents` for coordinator role dependencies. These are repository metadata; verify documentation does not promise every client accepts them directly.
- Resource preservation and dependency resolution were checked before interruption, but final script/test edits still need independent review.

## Acceptance criteria

- Every intended executable role has one canonical agent definition with meaningful frontmatter, preserved restrictions, inputs, process, and output contract.
- Workflow and reference skills remain skills; migrated role definitions are not duplicated as canonical skill capsules.
- All declared skill/agent dependencies and local resource links resolve. Generated catalogs accurately reflect the final split.
- Packaging includes canonical agents and their resources. Cleanup cannot remove canonical agent definitions as obsolete installations.
- Documentation explains the split and actual supported usage without inventing installation support.
- `npm run build`, `npm run check`, and `npm test` pass on the completed checkout, or any external blocker is precisely documented.
- Finish with a concise summary and links to the resulting agents and relevant documentation. Do not commit unless separately instructed.
