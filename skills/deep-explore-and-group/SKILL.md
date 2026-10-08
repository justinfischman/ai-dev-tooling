---
name: deep-explore-and-group
description: "Thoroughly explore a codebase area and return a structured, grouped analysis — patterns, responsibilities, dependencies, and gaps"
keywords: ["exploration","architecture","dependencies"]
dependencies: ["deep-context", "list-structure", "read-files"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# Deep Explore and Group

Deeply explore a target area of the codebase and return findings grouped by theme. Useful before major refactoring, planning a new feature, or understanding an unfamiliar area.

## Step 1: Get the Target

If not provided, ask:
- **Target**: What directory, module, or concept to explore?
- **Goal**: What are you trying to understand or accomplish?
- **Depth**: Quick overview, medium depth, or exhaustive?

## Step 2: Map the Area

Spawn `deep-context` with:
- Target: the target path
- Goal: "map public API surface, all consumers, analogous components, and canonical pattern"

Also spawn in parallel (independent of `deep-context`):
- `list-structure` on the target directory (depth: 3)
- `read-files` with goal `"purpose and exports"` on: `{target}/AGENTS.md`, `{target}/README.md`, `{target}/__init__.py` or `{target}/index.ts`, `{target}/pyproject.toml` or `{target}/package.json`

## Step 3: Analyze and Group

Choose the evidence needed for each analysis group. Read [analysis-groups.md](references/analysis-groups.md).

## Step 4: Report

Populate with source-backed findings and limitations. Read [exploration-report.md](templates/exploration-report.md).

## Step 5: Offer Follow-up

After reporting, offer:
1. Drill deeper into a specific group or file
2. Generate an implementation plan for one of the recommendations
3. Run an impact check before proceeding with changes


Use installed canonical skills listed in `dependencies` for named responsibilities. Missing dependencies require an explicit, authorized Skills CLI selection; do not install them implicitly. Explain missing essential dependencies and continue only independent work. Verify the current client’s delegation capability separately: skill installation does not create native agent APIs.
