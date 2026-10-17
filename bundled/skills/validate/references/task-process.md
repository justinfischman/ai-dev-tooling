## Process

### 1. Identify Validators to Run

Based on files changed, determine which checks apply:

**Blocking (must pass before work is complete):**
- **Type checking** — if `.py` files changed, run `mypy --strict` on changed files
- **Lint** — if source files changed, run `ruff check` on changed files
- **Format** — run `ruff format --check` to verify formatting
- **Unit tests** — run affected test suite
- **Import verification** — verify no `ImportError` on package entry points
- **API contract** — if API endpoints changed, verify request/response contracts match docs

**Warning (report but don't block):**
- **Documentation sync** — check if AGENTS.md and README.md need updating
- **Test coverage** — check if new public code has test coverage
- **Dead code** — check for unused imports or unreachable code in changed files

### 2. Run Blocking Validators

Execute each in this order. If any fail, STOP, report the failure with detail, and recommend the fix before running the next.

**For Python projects:**
```bash
# Type checking
mypy --strict {changed_files}

# Lint
ruff check {changed_files}

# Format check
ruff format --check {changed_files}

# Tests (find the relevant test directory)
pytest {test_path} -v

# Import check
python -c "import {package}"
```

**For TypeScript/JavaScript projects:**
```bash
# Type checking
npx tsc --noEmit

# Lint
npx eslint {changed_files}

# Tests
npm test -- --testPathPattern={pattern}
```

### 3. Diagnose Failures

For each failure:
- **Type error**: Read the error, identify which type is wrong, recommend the specific fix (not `# type: ignore`)
- **Lint error**: Identify the rule, read the offending line, recommend correction
- **Test failure**: Determine if the test is invalid (old API) or the code has a bug
  - If test is invalid: show which assertion is stale and what it should be
  - If code has a bug: identify the root cause

### 4. Run Warning Validators

For documentation sync:
- Read the AGENTS.md and README.md for changed packages
- Check if any exported symbols, config keys, or patterns are now stale
- Flag specific sections that need updating

For test coverage:
- List all new public functions/methods added
- Check if each has a corresponding test
- Flag any that don't

### 5. Report

```
VALIDATION RESULTS

BLOCKING VALIDATORS:
- mypy --strict: {PASS | FAIL — {error count} errors}
  {top 3 errors with file:line and recommended fix}
- ruff check: {PASS | FAIL — {count} issues}
  {specific rule violations}
- ruff format: {PASS | FAIL}
- pytest: {PASS — {N} tests | FAIL — {N} failures}
  {failing test names + root cause for each}
- import check: {PASS | FAIL — ImportError details}

WARNINGS:
- Documentation sync: {UP TO DATE | STALE — list of specific sections}
- Test coverage: {COVERED | GAPS — list of uncovered public symbols}
- Dead code: {NONE | {list of unused imports/symbols}}

OVERALL: {PASS | FAIL | WARN}

RECOMMENDED ACTIONS:
{Ordered list of specific fixes if any check failed}
```

If `Overall == FAIL`, the specific fixes must be applied before work is complete.

