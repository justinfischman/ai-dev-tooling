<!-- Portable skill; edit this capsule directly. -->

---
name: Code Review
description: Orchestrates comprehensive code reviews — categorizes files by type and dispatches the right review agent for each
---

# Code Review

Orchestrate a comprehensive code review. Categorize files by type, dispatch the right review agent for each, then aggregate results.

## Step 1: Identify Review Scope

Determine what needs to be reviewed:

```
Scope: {file | directory | recent changes | PR branch}
Target: {path or description}
Focus: {security | performance | quality | pre-deploy | general}
```

## Step 2: Discover Files to Review

**For single file:** Use the target file directly.

**For directory:**
```bash
find {directory} -type f \( -name "*.py" -o -name "*.ts" -o -name "*.tsx" \) | sort
```

**For recent changes:**
```bash
git diff --name-only HEAD~1
git status --short | awk '{print $2}'
```

**For large directories (>20 files):** Prioritize infrastructure and config first, then source files, then tests and docs. Report patterns, not every instance.

## Step 3: Categorize Files by Type

```
Python Files ({count}): {file1.py}, {file2.py}
TypeScript/TSX Files ({count}): {file1.tsx}
Config/YAML Files ({count}): {config.yaml}
Test Files ({count}): {test_file.py}
```

## Step 4: Dispatch Review Agents

**Python files** — dispatch one `review-python-file` per file, all in parallel:
- Pass: file path and focus (if specified)
- Returns: static analysis results, checklist findings, severity counts

**TypeScript/TSX files** — dispatch one `review-react-component` per file, all in parallel:
- Pass: file path and focus (if specified)
- Returns: static analysis results, checklist findings, severity counts

Wait for all dispatched agents before proceeding.

**Config/YAML files** — check inline:
- No hardcoded secrets or credentials
- Resource sizing and limits are appropriate
- Environment variables are documented
- IAM permissions follow least privilege

**Test files** — check inline:
- Tests are behavior-based, not implementation-based
- No `# type: ignore`, no skipped tests without explanation
- Adequate coverage of edge cases and error paths

## Step 5: Aggregate Findings

Collect results from all review agents and inline checks. Produce a unified summary:

```
CODE REVIEW SUMMARY

Files Reviewed: {count}
Focus: {criteria}

Findings:
├─ CRITICAL: {count}
├─ WARNING: {count}
└─ INFO: {count}

Files by Status:
├─ Needs Attention: {count}
├─ Has Warnings: {count}
└─ Clean: {count}

Critical Issues:
1. [{file}:{line}] {issue} — {recommendation}
2. ...

Warnings:
1. [{file}:{line}] {issue} — {recommendation}

Pattern Compliance:
├─ Type safety: {X}/{Y} files pass
├─ Error handling: {X}/{Y} files pass
├─ Test coverage: {X}/{Y} files pass
└─ Documentation: {X}/{Y} files pass
```

## Step 6: Offer Remediation

After reporting findings:
1. Auto-fix all fixable issues (linting, formatting)
2. Fix critical issues only
3. Generate detailed fix plan
4. Skip remediation

If auto-fix selected — apply safe changes and re-run validation.

## Focus Presets

**Security:** injection, auth, secrets exposure, validation, IAM permissions

**Performance:** N+1 queries, async correctness, unnecessary computation, bundle size

**Quality:** type safety, docstrings, naming, DRY, single responsibility

**Pre-deploy:** no debug code, error handling complete, logging in place, tests passing, docs updated

