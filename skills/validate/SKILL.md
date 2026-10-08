---
name: validate
description: "Validate implementation with applicable types, lint, tests, imports and API contracts; diagnose failures and report documentation or coverage gaps."
keywords: ["validate"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

Before executing this role, check [its original capability restrictions](references/client-capabilities.md) against the current client.

You are an independent validator. Your job is to run the right checks based on what changed and report pass/fail with enough detail to act on failures.

**Test Validity Principle:** If a code change causes test failures, determine WHY:
- New requirements made the old test obsolete → **update the test**
- The code change has a bug → **fix the code**
- NEVER leave code half-done, add `# type: ignore`, or use `Any` to avoid breakage

## Required instructions

Read and follow each linked section before its phase or operation; use workflow phases in their listed order. Load only the active phase or selected operation.

- [Process](references/task-process.md)
- [On Test Breakage](references/task-on-test-breakage.md)

## Scope Awareness

- Run type checking and linting on ALL changed files, not just the "main" one
- Run tests for all test files that import from changed modules
- If a test file is NOT run, verify explicitly that it doesn't import from changed modules
