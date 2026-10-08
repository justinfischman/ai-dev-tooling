---
name: review-react-component
description: "Deep review of a React/TypeScript component — type safety, hooks rules, accessibility, performance, and test coverage"
keywords: ["react","typescript","review","accessibility"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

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
