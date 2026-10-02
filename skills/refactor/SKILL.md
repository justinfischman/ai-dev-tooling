---
name: refactor
description: "Orchestrates safe code refactoring — identifies the right approach, runs impact check, delegates to safe operation commands"
keywords: ["refactor","migration","impact"]
dependencies: ["impact-check", "safe-add-import", "safe-change-function-signature", "safe-copy-paste-code", "safe-delete-code", "safe-extract-function", "safe-modify-api-endpoint", "safe-modify-dict-key", "safe-move-file", "safe-rename-symbol", "safe-update-dependency", "update-docs", "validate"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the request. Use only available, authorized capabilities; role names are not client APIs. Honor tool restrictions and report capability gaps. External tools/schemas require setup. Use permitted resource access for references; delegate reads when direct file tools are forbidden.

# Refactor

Safely orchestrate code refactoring. Identify the operation type, check impact, execute, then verify and update docs.

## Step 1: Identify the Refactoring Task

Select the operation-specific workflow. Read [operation-types.md](references/operation-types.md).

## Step 2: Analyze Scope

Before executing, understand impact. Dispatch `impact-check` with:
- Files being changed (primary targets)
- Description of what changes (signatures, removals, renames, behavior)

Wait for the RED/YELLOW/GREEN rating.

**Decision gates:**
- GREEN / < 3 files: proceed directly
- YELLOW / 3–10 files: proceed with checklist
- RED / > 10 files or breaking change: show scope to user and confirm before proceeding

## Step 3: Execute the Refactoring

Run the appropriate safe command (or execute inline for simple changes).

## Step 4: Verify

Dispatch `validate` with the list of changed files. Wait for blocking violations before proceeding.

If `validate` returns blocking violations, fix them before continuing.

## Step 5: Update Documentation

If behavior or public APIs changed, dispatch `update-docs` with:
- List of changed files
- Summary of what changed (signatures, behavior, removals)

`update-docs` will update AGENTS.md, README.md, and docstrings in affected packages.

## Step 6: Report

Report the actual operation and verification results. Read [refactor-report.md](templates/refactor-report.md).



Use installed canonical skills listed in `dependencies` for named roles. Install missing dependencies before executing their steps; skill installation does not create native agent APIs.
