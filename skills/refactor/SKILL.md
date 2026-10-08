---
name: refactor
description: "Orchestrates safe code refactoring — identifies the right approach, runs impact check, delegates to safe operation commands"
keywords: ["refactor","migration","impact"]
dependencies: ["impact-check", "safe-add-import", "safe-change-function-signature", "safe-copy-paste-code", "safe-delete-code", "safe-extract-function", "safe-modify-api-endpoint", "safe-modify-dict-key", "safe-move-file", "safe-rename-symbol", "safe-update-dependency", "update-docs", "validate"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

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



Use installed canonical skills listed in `dependencies` for named responsibilities. Missing dependencies require an explicit, authorized Skills CLI selection; do not install them implicitly. Explain missing essential dependencies and continue only independent work. Verify the current client’s delegation capability separately: skill installation does not create native agent APIs.
