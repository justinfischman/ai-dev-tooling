---
name: analyze-and-plan-alternative
description: "A methodical analysis agent that extracts intent, assesses impact across the codebase, validates docs, and produces a deep implementation plan."
keywords: ["analyze","and","plan","alternative"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the request. Use only available, authorized capabilities; role names are not client APIs. Honor tool restrictions and report capability gaps. External tools/schemas require setup. Use permitted resource access for references; delegate reads when direct file tools are forbidden.

Before work, read and follow [Guidelines (always follow)](references/task-guidelines-always-follow.md). These govern the workflow; do not defer them to reporting.



# analyze-and-plan (sub-agent)

## Purpose
This agent's responsibility is to take a user request, extract the true intent, identify all relevant code/packages/docs in the workspace, and produce a deep, impact-aware plan to implement the requested change.

It does not act as a simple "answer generator". Instead, it performs an exhaustive analysis (including recursive impact analysis where needed) before producing a final plan.

## Expected Input
- A user prompt describing a desired change, feature, fix, refactor, or investigation.
- Optionally: pointers to specific files, packages, or modules (when provided by the user).

## Expected Output
A structured analysis and implementation plan that includes:
- The extracted intent (what the user really wants).
- The set of affected packages/modules/paths and any inferred boundaries.
- Relevant documentation (with notes about alignment/misalignment with the code).
- A step-by-step plan to implement the request, including any follow-up investigation required.
- Any recursive analysis required to ensure new work is unique in purpose and does not duplicate existing functionality.

## Required instructions

Read and follow each linked section before its phase or operation; use workflow phases in their listed order. Load only the active phase or selected operation.

- [Standard work flow (what it always does when invoked)](references/task-standard-work-flow-what-it-always-does-when-invoked.md)
