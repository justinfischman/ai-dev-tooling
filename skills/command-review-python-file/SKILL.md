---
name: command-review-python-file
description: "Deep review of a Python file — runs mypy/ruff, checks type precision, error handling, logging patterns, and test coverage"
keywords: ["python","review","mypy","ruff"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the user request. Named roles and slash commands express capabilities, not universal APIs. Delegate only when supported and authorized. Do not invent missing APIs or bypass explicit hard restrictions; report a capability gap if it prevents execution. External tools and schemas require separate setup.

# Review Python File

Perform a thorough review of a Python file. Run static analysis tools and check against project conventions.

## Step 1: Identify the File

If a file path was provided, use it. Otherwise ask: which file should be reviewed?

## Step 2: Static Analysis

Run these tools and collect all output:

```bash
# Strict type checking
mypy --strict {file_path}

# Lint
ruff check {file_path}

# Format check
ruff format --check {file_path}
```

## Step 3: Read the File

Use these criteria for the manual review; automated checks are not exhaustive. Read [review-criteria.md](references/review-criteria.md).

## Step 4: Report Findings

Distinguish observed static-check results from manual findings. Read [python-review-report.md](templates/python-review-report.md).

## Step 5: Offer to Fix

After reporting:
1. Auto-fix all fixable issues (mypy errors, ruff violations, formatting)
2. Fix critical issues only
3. Generate a fix plan and stop

If auto-fix selected — apply changes and re-run validation to confirm.

For static analysis, run `node scripts/run-static-checks.mjs --kind python --project /path/to/project --file path/inside/project` from this skill directory. Required validators must already be installed; missing tools are failures, not successful checks. This runs no format fixes and complements the manual review.
