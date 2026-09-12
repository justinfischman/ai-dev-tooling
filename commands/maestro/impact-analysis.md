---
name: Impact Analysis
description: Analyze the scope and risk of a proposed change before making it — traces dependencies, counts consumers, identifies pattern conflicts, and outputs a GREEN/YELLOW/RED proceed signal
---

# Impact Analysis

Run a thorough impact analysis on a proposed change before implementing it. Use this before any modification that could break consumers or violate layer rules.

## Step 1: Identify the Target

If not provided, ask:
1. **Target**: What are you planning to change? (file path, module, function, class)
2. **Change**: What specifically will change? (rename, modify signature, add field, refactor)
3. **Goal**: Why is this change being made?

## Step 2: Build Deep Context

Invoke the `deep-context` agent on the target with:
- The target path
- The proposed goal/change
- Request for: upward dependencies (consumers), downward dependencies, analogous components

The `deep-context` agent produces:
- Complete dependency graph (who uses this, what this uses)
- List of all change locations
- Analogous patterns to follow
- Ripple effects (what else must change as a result)

## Step 3: Run Impact Check

Pass the `deep-context` output to the `impact-check` agent, which will:
- Validate pattern alignment (naming, error handling, structure)
- Assess breaking change risk (interface changes, API contracts, DB schema)
- Estimate test impact (which tests will break and why)
- Run pre-flight validation (consumer compatibility)

## Step 4: Report

The `impact-check` agent returns a structured report:

```
IMPACT CHECK REPORT

Target: {target_location}
Action: {action_type}

CHANGE SCOPE:
- Primary changes: {count} files
- Ripple effects: {count} files
- Total consumers: {count}

PATTERN ALIGNMENT:
- Naming: {ALIGNED | CONFLICT — detail}
- Error handling: {ALIGNED | CONFLICT — detail}
- Structure: {ALIGNED | CONFLICT — detail}

BREAKING CHANGE RISK:
- Interface changes: {NONE | BACKWARD COMPATIBLE | BREAKING}
- API contracts: {NONE | COMPATIBLE | BREAKING}
- Database schema: {NONE | ADDITIVE | MIGRATION NEEDED}

LAYER RULES (maestro-specific):
- Layer violations: {NONE | VIOLATION — detail}
- Registration order impact: {NONE | AFFECTED — detail}

PROCEED: {GREEN | YELLOW | RED}
```

**GREEN** (auto-proceed): < 3 files, no pattern conflicts, no breaking changes.
**YELLOW** (proceed with caution): 3-10 files, minor adjustments, all backward compatible.
**RED** (requires approval): > 10 files, breaking changes, schema changes, layer violations.

## Step 5: Decide

Present the report to the user with a recommendation:
- GREEN: Proceed to implementation
- YELLOW: Proceed with checklist — list the specific items to verify
- RED: Present options and ask for explicit approval before proceeding
