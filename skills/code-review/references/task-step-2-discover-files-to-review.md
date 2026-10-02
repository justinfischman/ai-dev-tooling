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

