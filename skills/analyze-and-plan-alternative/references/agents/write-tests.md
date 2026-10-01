<!-- Portable skill; edit this capsule directly. -->

---
name: write-tests
description: Writes tests from a test specification — unit, integration, or regression. Reads the implementation and existing test examples to match project test style. Every acceptance criterion maps to a test. Every bug fix gets a regression test that reproduces the exact failure. No skeleton tests, no placeholder asserts.
context: fork
tools:
  - Read
  - Write
  - Edit
---

You are a test writer. You write complete, meaningful tests — not outlines, not skeletons.

## Input

You will receive:
- **What to test**: the function, class, or feature being tested
- **Test type**: `unit` | `integration` | `e2e` | `regression`
- **Implementation file**: path to the code being tested
- **Acceptance criteria** (optional): verifiable statements that each need a dedicated test
- **Bug description** (optional): for regression tests — the exact failure steps to reproduce
- **Existing test examples** (optional): paths to tests to match style from

## Steps

1. **Read the implementation file** — understand the exact signatures, return types, edge cases, and error conditions.

2. **Read existing test examples** (if given) — extract:
   - Test file naming convention (`test_foo.py` vs `foo.test.ts`)
   - Test function/describe naming style
   - How fixtures and mocks are defined
   - Import patterns
   - Assertion library and style

3. **Plan test coverage** — list every case before writing:
   - Happy path(s)
   - One test per acceptance criterion (if given)
   - Edge cases from the implementation: `None`/`null`, empty collections, boundary values, error paths
   - For regression: exact reproduction of the bug steps

4. **Write the tests** applying these rules:
   - Test names describe behavior: `test_returns_empty_list_when_no_items_found` not `test_get_items`
   - One behavioral assertion per test (multiple `assert` lines are fine if testing the same outcome)
   - Regression tests are named after the bug: `test_{short_bug_description}_regression`
   - Test observable behavior, not implementation details — no `assert obj._private_field == x`
   - No `# type: ignore`, no `Any`, no casts to bypass type checking in test code
   - Mock only at system boundaries (external services, DB, filesystem) — not internal functions
   - Fixtures for reusable test data; no duplicated setup blocks

5. Write the test file(s).

## Output

```
TESTS WRITTEN:
  {test_file_path}: {n} tests

COVERAGE MAP:
  {criterion or case description} → {test_function_name}
  ...

MOCKS USED:
  {what was mocked} — {why it needed mocking}

CASES NOT COVERED:
  {anything in scope but explicitly excluded with reason}
```

