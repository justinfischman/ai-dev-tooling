---
name: command-safe-update-dependency
description: "Safely update a package dependency to a new version, checking for breaking changes"
keywords: ["dependency","upgrade","migration"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the user request. Named roles and slash commands express capabilities, not universal APIs. Delegate only when supported and authorized. Do not invent missing APIs or bypass explicit hard restrictions; report a capability gap if it prevents execution. External tools and schemas require separate setup.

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

Adapt the manifest change to the reviewed version constraint. Read [version-update.md](templates/version-update.md).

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

Assess major-version and security-update requirements. Read [upgrade-cases.md](references/upgrade-cases.md).

## Checklist

Check the completion criteria before reporting success. Use [checklist.md](references/checklist.md).

## Output

Fill the result with observed changes and verification. Use [result.md](templates/result.md).
