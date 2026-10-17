---
name: git-commit-detailed
description: Validate staged changes and create a Conventional Commit with scope and
  impact summary. Use when asked to commit.
keywords:
  - git
  - commit
  - staging
input_schema:
  type: object
  properties:
    repository_path:
      type: string
      description: Repository to inspect.
    commit_scope:
      type: string
      description: Authorized changes to stage and commit.
  required:
    - repository_path
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# Git Commit Detailed

## Input

- **repository_path**: Repository to inspect.
- **commit_scope**: Authorized changes to stage and commit.


Create a well-structured git commit: validate the changes, generate a conventional commit message, and commit.

1. **Survey the Changes**

Run these in parallel:

```bash
git status
git diff --staged
git diff
git log --oneline -5
```

2. **Identify What's Changed**

Review the diff carefully:
- What files changed?
- What is the nature of the change? (new feature, bug fix, refactor, test, docs, config)
- What is the scope? (which module/package/area is affected?)
- Is this a breaking change?
- Are there any sensitive files accidentally staged? (`.env`, credentials)

**If sensitive files are staged:** Alert immediately. Do NOT commit. Ask user to unstage them.

3. **Stage Files (if needed)**

If there are unstaged changes that belong in this commit:
- Stage specific files by path (never `git add .` or `git add -A`)
- Exclude: `AGENTS.md` files, `.env` files, credentials

```bash
git add {specific_file_path_1} {specific_file_path_2}
```

4. **Generate Commit Message**

Choose the commit type, scope, subject, and optional footer. Read [commit-conventions.md](references/commit-conventions.md).

5. **Run Pre-Commit Validation**

Before committing, run the project's validators on changed files:

```bash
# Python files changed
mypy --strict {changed_python_files}
ruff check {changed_python_files}

# All changed files
pytest {relevant_test_paths} -v --tb=short
```

**If validation fails:** Fix the issues before committing. Do not use `--no-verify`.

6. **Commit**

```bash
git commit -m "$(cat <<'EOF'
{type}({scope}): {short description}

{body if needed}

Co-Authored-By: AI Assistant <ai@assistant.local>
EOF
)"
```

7. **Report**

Record the actual commit hash and validation results. Read [commit-report.md](templates/commit-report.md).


Before committing, run `node scripts/check-staged-files.js --project /path/to/project` from this skill directory. This read-only check flags sensitive paths and staged symlinks; it is not a content secret scanner.

## Output

Return the requested result, affected targets, checks actually performed, and unresolved prerequisites. Distinguish a proposed action from an executed and verified action.

Apply `skill-execution` for direct execution or unmet work requests. Resolve resources relative to this capsule.


## Work requirements

Inspect working/staged diffs and history, check staged paths with the owned helper, stage explicit authorized paths, execute applicable validators, and create the authorized commit. Mutation requires commit scope; do not push or bypass checks.

Command snippets are implementation/validation examples; the acting agent selects permitted execution. Required checks and observed outcomes remain mandatory.
