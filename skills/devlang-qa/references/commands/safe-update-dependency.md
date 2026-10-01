<!-- Portable skill; edit this capsule directly. -->

---
name: Safe Update Dependency
description: Safely update a package dependency to a new version, checking for breaking changes
---

# Safe Update Dependency

Safely update a dependency to a new version, checking for breaking changes.

## Required Input

Ask the user for:
1. **Package name**: The package to update
2. **Target version** (optional): Specific version, or "latest"
3. **Scope**: All projects or specific one?

## Execution Steps

### Step 1: Find Current Usage

```bash
rg -n "{package_name}" --type toml
rg -n "{package_name}[=><!]" pyproject.toml
```

### Step 2: Check Version Difference

**Python:**
```bash
pip show {package_name} | grep Version
pip index versions {package_name}
```

**Node:**
```bash
npm list {package_name}
npm info {package_name} versions
```

### Step 3: Review Changelog for Breaking Changes

**CRITICAL**: Before updating, check:
1. Package changelog/release notes (GitHub releases or CHANGELOG.md)
2. Migration guide if major version bump
3. Deprecation warnings

### Step 4: Check Breaking Changes Impact

```bash
rg -n "from {package_name}" --type py
rg -n "import {package_name}" --type py
rg -n "{package_name}\." --type py
```

Compare current usage against new version's API.

### Step 5: Update pyproject.toml / package.json

**Python:**
```toml
[project]
dependencies = [
    "{package_name}>={new_version}",
]
```

**Node:**
```bash
npm install {package_name}@{new_version}
```

### Step 6: Update Lock Files

**Python:**
```bash
cd {project_directory}
uv lock
```

**Node:**
```bash
npm install
```

### Step 7: Update Code for Breaking Changes

If the new version has breaking changes:
1. Update import statements
2. Update function calls with changed signatures
3. Update deprecated method usage
4. Update type annotations if types changed

### Step 8: Run Tests

```bash
pytest
pytest tests/integration/
```

## Special Cases

### Major Version Update (X.0.0)

1. Review full migration guide
2. Consider phased rollout
3. May need parallel support temporarily

### Security Update

1. Prioritize speed
2. Still test, but expedite
3. Document the CVE being fixed

## Checklist

- [ ] Reviewed changelog for breaking changes
- [ ] Checked dependent packages compatibility
- [ ] Updated pyproject.toml/package.json
- [ ] Updated lock files
- [ ] Updated code for any API changes
- [ ] All tests passing

## Output

```
Updated: {package_name}
Version: {old_version} → {new_version}
Type: {major/minor/patch} update

Breaking changes addressed:
- {change1}: Updated in {file1}

Files modified: {count}

Verification:
- [ ] All tests passing
- [ ] Build successful
```

