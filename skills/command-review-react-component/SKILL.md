---
name: command-review-react-component
description: "Deep review of a React/TypeScript component — type safety, hooks rules, accessibility, performance, and test coverage"
keywords: ["react","typescript","review","accessibility"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the user request. Named roles and slash commands express capabilities, not universal APIs. Delegate only when supported and authorized. Do not invent missing APIs or bypass explicit hard restrictions; report a capability gap if it prevents execution. External tools and schemas require separate setup.

# Review React Component

Perform a thorough review of a React/TypeScript component.

## Step 1: Identify the File

If a file path was provided, use it. Otherwise ask: which component should be reviewed?

## Step 2: Static Analysis

```bash
npx tsc --noEmit
npx eslint {file_path}
```

## Step 3: Read the File

Review hooks, user states, accessibility, and tested behavior. Read [review-criteria.md](references/review-criteria.md).

## Step 4: Report Findings

Separate tool failures from component defects. Read [react-review-report.md](templates/react-review-report.md).

## Step 5: Offer to Fix

After reporting:
1. Auto-fix all fixable issues (TypeScript, ESLint, formatting)
2. Fix critical issues only
3. Generate a fix plan and stop

For static analysis, run `node scripts/run-static-checks.mjs --kind react --project /path/to/project --file path/inside/project` from this skill directory. Required validators must already be installed; missing tools are failures, not successful checks. This runs no format fixes and complements the manual review.
