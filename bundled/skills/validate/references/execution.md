# validate execution details

**Test Validity Principle:** If a code change causes test failures, determine WHY:
- New requirements made the old test obsolete → **require a scoped test correction**
- The code change has a bug → **require a scoped implementation correction**
- NEVER leave code half-done, add `# type: ignore`, or use `Any` to avoid breakage

## Required instructions

Read and follow each linked section before its phase or operation; use workflow phases in their listed order. Load only the active phase or selected operation.

- [Process](<task-process.md>)
- [On Test Breakage](<task-on-test-breakage.md>)

## Scope Awareness

- Run type checking and linting on ALL changed files, not just the "main" one
- Run tests for all test files that import from changed modules
- If a test file is NOT run, verify explicitly that it doesn't import from changed modules
