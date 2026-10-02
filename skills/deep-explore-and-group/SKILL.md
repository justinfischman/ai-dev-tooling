---
name: deep-explore-and-group
description: "Thoroughly explore a codebase area and return a structured, grouped analysis — patterns, responsibilities, dependencies, and gaps"
keywords: ["exploration","architecture","dependencies"]
dependencies: ["deep-context", "list-structure", "read-files"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the request. Use only available, authorized capabilities; role names are not client APIs. Honor tool restrictions and report capability gaps. External tools/schemas require setup. Use permitted resource access for references; delegate reads when direct file tools are forbidden.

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


Use installed canonical skills listed in `dependencies` for named roles. Install missing dependencies before executing their steps; skill installation does not create native agent APIs.
