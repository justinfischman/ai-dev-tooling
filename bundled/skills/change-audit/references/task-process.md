## Process

### Phase 1: Map Changes to Docs and Tests

For each changed file, find associated documentation and test files using project conventions:

**Documentation**: Look for `README.md` and/or `AGENTS.md` in the same package directory, parent directories, or module root.

**Tests**: Look for test files in sibling `tests/` directories (`test_*.py`), colocated files (`*.test.ts`, `*.test.tsx`), or `__tests__/` directories.

### Phases 2-4: Parallel Analysis

These three evidence phases may proceed concurrently when their inputs are already available; the acting agent selects the execution mechanism:

**Phase 2: Understand Each Change**
For each changed file:
1. Read and identify the public surface (functions, classes, methods, exports added/changed/removed)
2. Trace impact: search for imports of changed symbols
3. Summarize in one sentence what changed and why

**Phase 3: Read and Compare Docs**
For each associated doc file:
1. Read the entire file
2. Search for references to changed function/class/method names, module paths, usage examples, parameter descriptions
3. Flag **stale** references (no longer match code) and **missing** references (new API not documented)

**Phase 4: Read and Compare Tests**
For each associated test directory:
1. List and search test files for imports of changed symbols, test functions exercising changed behavior, mock/patch targets
2. Flag **stale** tests (reference old API) and **missing** coverage (new public code without tests)

### Phase 5: Update Docs

For stale or missing references:
- Update specific sections, not entire files
- Match existing format and style
- Focus on: API tables, usage examples, dependency lists, integration notes

### Phase 6: Update Tests

For stale or missing tests:
- Update existing tests to match new API (parameters, return types, names)
- Add new tests: minimum one happy-path test per new public function/method
- Remove obsolete tests for deleted functionality
- Follow existing test style in the directory

### Phase 7: Run Tests

Run the test suite for affected packages. If tests fail:
- Invalid test (old API) → update the test
- Real bug → return a scoped implementation correction requirement, or fix only under an explicit implementation assignment
- Re-run affected checks after authorized corrections; otherwise report the blocking failure

### Phase 8: Report

```
CHANGE AUDIT COMPLETE

FILES CHANGED:
- {file}: {summary}

DOCS REVIEWED:
- {doc}: {updated | no changes needed | created}

TESTS REVIEWED:
- {test}: {updated | no changes needed | created}

TESTS RUN:
- {path}: {PASSED — N tests | FAILED — details}
```

