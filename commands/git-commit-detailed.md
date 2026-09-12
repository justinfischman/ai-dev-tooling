---
name: Git Commit Detailed
description: Smart git commit — validates changes, generates a conventional commit message with scope and impact summary, then commits
---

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

Follow **Conventional Commits** format:
```
{type}({scope}): {short description}

{body — what changed and why, not what was done mechanically}

{footer — breaking changes, closes #issue}
```

**Type options:**
- `feat` — new feature
- `fix` — bug fix
- `refactor` — code restructure without behavior change
- `test` — adding/updating tests
- `docs` — documentation only
- `chore` — config, build, deps
- `perf` — performance improvement

**Scope:** The module, service, or layer affected (e.g., `auth`, `api`, `di-framework`, `checkout`).

**Short description:** Imperative mood, ≤72 chars, no period. Focuses on the "why", not the "what".

**Body:** 1-3 sentences explaining motivation. Skip if the subject line is self-explanatory.

**Breaking changes:** Start footer with `BREAKING CHANGE:` if applicable.

**Examples:**
```
feat(di-framework): support lazy app initialization via _LazyApp
```
```
fix(checkout): prevent double-charge on payment retry

The retry logic was not idempotent — requests without an idempotency
key could trigger duplicate charges on transient failures.

Closes #142
```
```
refactor(infra/bedrock): extract reranking to standalone class

Separates reranking concern from the base client, making it easier
to swap implementations and test in isolation.
```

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

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

## Step 7: Report

```
COMMITTED

Hash: {short hash}
Message: {type}({scope}): {short description}

Files committed: {count}
- {file1}
- {file2}

Validation: {mypy: PASS | ruff: PASS | tests: N passed}
```

If the user asks to push after committing, summarize the branch and ask for confirmation before running `git push`.
