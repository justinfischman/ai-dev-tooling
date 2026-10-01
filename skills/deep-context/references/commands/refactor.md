<!-- Portable skill; edit this capsule directly. -->

---
name: Refactor
description: Orchestrates safe code refactoring — identifies the right approach, runs impact check, delegates to safe operation commands
---

# Refactor

Safely orchestrate code refactoring. Identify the operation type, check impact, execute, then verify and update docs.

## Step 1: Identify the Refactoring Task

Determine the type of refactoring:

| Type | Examples | Command |
|------|----------|---------|
| Rename | Rename variable/function/class | `/safe-rename-symbol` |
| Move | Move file to different location | `/safe-move-file` |
| Extract | Extract code to new function | `/safe-extract-function` |
| Signature | Change function parameters | `/safe-change-function-signature` |
| Dict keys | Change API/dict key names | `/safe-modify-dict-key` |
| Delete | Remove unused code | `/safe-delete-code` |
| Dependency | Replace or update a package | `/safe-update-dependency` |
| Import | Add a new import safely | `/safe-add-import` |
| Copy | Copy code as new template | `/safe-copy-paste-code` |
| API | Modify an API endpoint | `/safe-modify-api-endpoint` |

For simple, single-operation refactors, use the relevant command directly.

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

```
REFACTORING COMPLETE

Type: {refactoring type}
Target: {what was refactored}

Changes Made:
├─ {file1}: {change}
├─ {file2}: {change}
└─ {file3}: {change}

Validation: {PASS | FAIL — details}
Documentation: {updated | not needed}
```

