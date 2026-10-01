---
name: command-deep-explore-and-group
description: "Thoroughly explore a codebase area and return a structured, grouped analysis — patterns, responsibilities, dependencies, and gaps"
keywords: ["exploration","architecture","dependencies"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the user request. Named roles and slash commands express capabilities, not universal APIs. Delegate only when supported and authorized. Do not invent missing APIs or bypass explicit hard restrictions; report a capability gap if it prevents execution. External tools and schemas require separate setup.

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

When a step names a supporting workflow or role, find it in [the dependency index](references/dependencies.md) and read only that definition.
