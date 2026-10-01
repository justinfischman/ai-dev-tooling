---
name: command-refactor
description: "Orchestrates safe code refactoring — identifies the right approach, runs impact check, delegates to safe operation commands"
keywords: ["refactor","migration","impact"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the user request. Named roles and slash commands express capabilities, not universal APIs. Delegate only when supported and authorized. Do not invent missing APIs or bypass explicit hard restrictions; report a capability gap if it prevents execution. External tools and schemas require separate setup.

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


When a step names a supporting workflow or role, find it in [the dependency index](references/dependencies.md) and read only that definition.
