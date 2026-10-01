---
name: command-code-review
description: "Orchestrates comprehensive code reviews — categorizes files by type and dispatches the right review agent for each"
keywords: ["review","quality","security"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the user request. Named roles and slash commands express capabilities, not universal APIs. Delegate only when supported and authorized. Do not invent missing APIs or bypass explicit hard restrictions; report a capability gap if it prevents execution. External tools and schemas require separate setup.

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

Group the discovered files before dispatching reviewers. Read [file-categories.md](templates/file-categories.md).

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

Aggregate only completed reviews and observed findings. Read [review-report.md](templates/review-report.md).

## Step 6: Offer Remediation

After reporting findings:
1. Auto-fix all fixable issues (linting, formatting)
2. Fix critical issues only
3. Generate detailed fix plan
4. Skip remediation

If auto-fix selected — apply safe changes and re-run validation.

## Focus Presets

Choose review criteria for the requested focus. Read [focus-presets.md](references/focus-presets.md).


When a step names a supporting workflow or role, find it in [the dependency index](references/dependencies.md) and read only that definition.
