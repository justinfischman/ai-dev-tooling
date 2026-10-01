<!-- Portable skill; edit this capsule directly. -->

---
name: Review Python File
description: Deep review of a Python file — runs mypy/ruff, checks type precision, error handling, logging patterns, and test coverage
---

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

Read the entire file. Analyze it against these criteria:

### Type Safety

- [ ] Every public function/method has type hints on all parameters AND return type
- [ ] No bare `Any` — use concrete types, `Protocol`, `TypeVar`, or `object`
- [ ] No `dict[str, Any]` — use `dict[str, object]` or a `TypedDict`
- [ ] No `# type: ignore` — fix the underlying type error instead
- [ ] Return types match what the function actually returns

### Logging

- [ ] No `import logging` / `from logging import` — must use project's logger
- [ ] Log messages include structured context, not bare f-strings
- [ ] Errors are logged at ERROR level; expected flows at DEBUG/INFO

### Error Handling

- [ ] No bare `except:` or `except Exception:` without logging
- [ ] Exceptions are specific (not just `Exception`)
- [ ] Errors include enough context to diagnose (file path, IDs, etc.)

### Structure

- [ ] File is ≤ 300 lines (excluding tests, docs, generated files)
- [ ] No helper/utils files (`_helpers.py`, `_utils.py`, `_common.py`) — behavior belongs on classes
- [ ] Single responsibility — the file does one thing well
- [ ] No dead code or commented-out blocks

### Test Coverage

- [ ] Every public function/class has at least one test
- [ ] No deferred test TODOs (`# TODO: add tests`, etc.)
- [ ] Tests verify behavior, not implementation details

### Documentation

- [ ] Public classes and functions have docstrings (if non-trivial)
- [ ] AGENTS.md for this package is up to date with this file's public API

## Step 4: Report Findings

```
PYTHON FILE REVIEW: {file_path}

Static Analysis:
├─ mypy --strict: {PASS | FAIL — N errors}
├─ ruff check: {PASS | FAIL — N issues}
└─ ruff format: {PASS | NEEDS FORMATTING}

Manual Review:
├─ CRITICAL: {count}
├─ WARNING: {count}
└─ OK: {count}

Issues:
1. [{severity}] {description} — line {N}
   Fix: {specific recommendation}
2. ...

Checklist Status:
├─ Type safety: {PASS | N issues}
├─ Logging: {PASS | N issues}
├─ Error handling: {PASS | N issues}
├─ File structure: {PASS | N issues}
└─ Test coverage: {PASS | MISSING}
```

## Step 5: Offer to Fix

After reporting:
1. Auto-fix all fixable issues (mypy errors, ruff violations, formatting)
2. Fix critical issues only
3. Generate a fix plan and stop

If auto-fix selected — apply changes and re-run validation to confirm.

