---
name: code-review
description: "Orchestrates comprehensive code reviews — categorizes files by type and dispatches the right review agent for each"
keywords: ["review","quality","security"]
dependencies: ["review-python-file", "review-react-component"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the request. Use only available, authorized capabilities; role names are not client APIs. Honor tool restrictions and report capability gaps. External tools/schemas require setup. Use permitted resource access for references; delegate reads when direct file tools are forbidden.

# Code Review

Orchestrate a comprehensive code review. Categorize files by type, dispatch the right review agent for each, then aggregate results.

## Step 1: Identify Review Scope

Determine what needs to be reviewed:

```
Scope: {file | directory | recent changes | PR branch}
Target: {path or description}
Focus: {security | performance | quality | pre-deploy | general}
```

## Step 2: Discover Files to Review

Read and follow [instructions](references/task-step-2-discover-files-to-review.md) before this phase.

## Step 3: Categorize Files by Type

Group the discovered files before dispatching reviewers. Read [file-categories.md](templates/file-categories.md).

## Step 4: Dispatch Review Agents

Read and follow [instructions](references/task-step-4-dispatch-review-agents.md) before this phase.

## Step 5: Aggregate Findings

Aggregate only completed reviews and observed findings. Read [review-report.md](templates/review-report.md).

## Step 6: Offer Remediation

After reporting findings:
1. Auto-fix all fixable issues (linting, formatting)
2. Fix critical issues only
3. Generate detailed fix plan
4. Skip remediation

If auto-fix selected — apply safe changes and re-run validation.

## Focus Presets

Choose review criteria for the requested focus. Read [focus-presets.md](references/focus-presets.md).



Use installed canonical skills listed in `dependencies` for named roles. Install missing dependencies before executing their steps; skill installation does not create native agent APIs.
