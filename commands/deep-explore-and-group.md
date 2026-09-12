---
name: Deep Explore and Group
description: Thoroughly explore a codebase area and return a structured, grouped analysis — patterns, responsibilities, dependencies, and gaps
---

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

Organize findings into these groups:

### Group 1: Responsibilities

What does this area do? List each distinct responsibility with its primary file(s).
- Note: should each responsibility be in its own module/class?
- Flag: any file trying to do too many things (god classes/modules)

### Group 2: Patterns Used

What patterns are consistently applied?
- Base classes / abstract classes / protocols
- Error handling approach
- Logging approach
- Configuration/injection approach
- Testing approach

Flag inconsistencies — same thing done multiple ways.

### Group 3: Dependencies

**Outward (what this area uses):**
- Standard library, third-party, workspace packages, local modules

**Inward (who uses this area):**
- Which other modules/packages depend on this?
- Count of consumers — is this a hub (high risk to change)?

**Circular dependencies:**
- Flag any A → B → A import cycles

### Group 4: Quality Signals

Indicators of health or debt:
- Files >300 lines (complexity risk)
- Functions >50 lines (extraction candidates)
- Missing type hints (type safety gaps)
- Missing tests (coverage gaps)
- TODO/FIXME comments (known debt)
- Dead code (unused exports, unreachable paths)

### Group 5: Gaps and Opportunities

- Missing abstractions (raw infrastructure in business logic)
- Duplication (same pattern implemented multiple ways)
- Missing tests for public API
- Documentation out of sync with code

## Step 4: Report

```
EXPLORATION REPORT: {target}
Goal: {what user is trying to accomplish}

RESPONSIBILITIES ({count}):
1. {responsibility} — {primary_file}
   Status: {CLEAN | FLAG: reason}

PATTERNS:
- Base class / inheritance: {pattern or NONE}
- Error handling: {pattern}
- Logging: {pattern}
- Config: {pattern}
- Tests: {pattern}
Inconsistencies: {list or NONE}

DEPENDENCIES:
- Uses ({count} packages): {list}
- Used by ({count} consumers): {list}
- Circular deps: {list or NONE}

QUALITY SIGNALS:
- Oversized files: {list or NONE}
- Type hint gaps: {list or NONE}
- Missing tests: {list or NONE}
- Known debt: {list or NONE}

GAPS AND OPPORTUNITIES:
1. {gap/opportunity} — {recommendation}
2. ...

RECOMMENDED NEXT STEPS:
1. {action with highest value}
2. {action}
3. {action}
```

## Step 5: Offer Follow-up

After reporting, offer:
1. Drill deeper into a specific group or file
2. Generate an implementation plan for one of the recommendations
3. Run an impact check before proceeding with changes
