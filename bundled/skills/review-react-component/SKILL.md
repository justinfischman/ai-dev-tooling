---
name: review-react-component
description: Deep review of a React/TypeScript component — type safety, hooks rules,
  accessibility, performance, and test coverage
keywords:
  - react
  - typescript
  - review
  - accessibility
input_schema:
  type: object
  properties:
    file_path:
      type: string
      description: React or TypeScript component.
    focus:
      type: string
      description: Review goals and relevant user flows.
  required:
    - file_path
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# Review React Component

## Input

- **file_path**: React or TypeScript component.
- **focus**: Review goals and relevant user flows.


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

For static analysis, run `node scripts/run-static-checks.js --kind react --project /path/to/project --file path/inside/project` from this skill directory. Required validators must already be installed; missing tools are failures, not successful checks. This runs no format fixes and complements the manual review.

## Output

Return the requested result, affected targets, checks actually performed, and unresolved prerequisites. Distinguish a proposed action from an executed and verified action.

Apply `skill-execution` for direct execution or unmet work requests. Resolve resources relative to this capsule.


## Work requirements

Read components and consumers, execute the specified installed type/lint checks through the owned static-check helper, and inspect hooks, states, accessibility, performance, and tests. Approved fixes require their own assigned mutation scope.

Command snippets are implementation/validation examples; the acting agent selects permitted execution. Required checks and observed outcomes remain mandatory.
