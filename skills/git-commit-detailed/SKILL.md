---
name: git-commit-detailed
description: "Validate staged changes and create a Conventional Commit with scope and impact summary. Use when asked to commit."
keywords: ["git","commit","staging"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the request. Use only available, authorized capabilities; role names are not client APIs. Honor tool restrictions and report capability gaps. External tools/schemas require setup. Use permitted resource access for references; delegate reads when direct file tools are forbidden.

# Git Commit Detailed

Create a well-structured git commit: validate the changes, generate a conventional commit message, and commit.

## Step 1: Survey the Changes

Run these in parallel:

```bash
git status
git diff --staged
git diff
git log --oneline -5
```

## Step 2: Identify What's Changed

Review the diff carefully:
- What files changed?
- What is the nature of the change? (new feature, bug fix, refactor, test, docs, config)
- What is the scope? (which module/package/area is affected?)
- Is this a breaking change?
- Are there any sensitive files accidentally staged? (`.env`, credentials)

**If sensitive files are staged:** Alert immediately. Do NOT commit. Ask user to unstage them.

## Step 3: Stage Files (if needed)

If there are unstaged changes that belong in this commit:
- Stage specific files by path (never `git add .` or `git add -A`)
- Exclude: `AGENTS.md` files, `.env` files, credentials

```bash
git add {specific_file_path_1} {specific_file_path_2}
```

## Step 4: Generate Commit Message

Choose the commit type, scope, subject, and optional footer. Read [commit-conventions.md](references/commit-conventions.md).

## Step 5: Run Pre-Commit Validation

Before committing, run the project's validators on changed files:

```bash
# Python files changed
mypy --strict {changed_python_files}
ruff check {changed_python_files}

# All changed files
pytest {relevant_test_paths} -v --tb=short
```

**If validation fails:** Fix the issues before committing. Do not use `--no-verify`.

## Step 6: Commit

```bash
git commit -m "$(cat <<'EOF'
{type}({scope}): {short description}

{body if needed}

Co-Authored-By: AI Assistant <ai@assistant.local>
EOF
)"
```

## Step 7: Report

Record the actual commit hash and validation results. Read [commit-report.md](templates/commit-report.md).


Before committing, run `node scripts/check-staged-files.mjs --project /path/to/project` from this skill directory. This read-only check flags sensitive paths and staged symlinks; it is not a content secret scanner.
