<!-- Portable skill; edit this capsule directly. -->

# Step 4: Report Findings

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
