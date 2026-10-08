---
name: code-review
description: "Orchestrates comprehensive code reviews — categorizes files by type and dispatches the right review agent for each"
keywords: ["review","quality","security"]
dependencies: ["review-python-file", "review-react-component"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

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



Use installed canonical skills listed in `dependencies` for named responsibilities. Missing dependencies require an explicit, authorized Skills CLI selection; do not install them implicitly. Explain missing essential dependencies and continue only independent work. Verify the current client’s delegation capability separately: skill installation does not create native agent APIs.
