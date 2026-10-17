<!-- Portable skill; edit this capsule directly. -->

# Step 7: Report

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
