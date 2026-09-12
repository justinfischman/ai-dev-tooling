---
name: Safe Add Dependency
description: Safely add a new package dependency with proper version pinning
---

# Safe Add Dependency

Safely add a dependency to a Python or Node.js project with proper version management.

## Required Input

Ask the user for:
1. **Package name**: The package to add
2. **Target**: Which project/service needs it
3. **Dev only?**: Is this a dev/test dependency only?
4. **Specific version?**: Any version constraints

## Execution Steps

### Step 1: Check if Already Present

```bash
rg -n "{package_name}" pyproject.toml
rg -n "{package_name}" package.json
```

### Step 2: Check for Conflicts

**Python — Check existing dependencies:**
```bash
cat {target}/pyproject.toml
```

Look for conflicting versions of the same package or packages that require different versions.

### Step 3: Verify Package Safety

Before adding, verify:
- [ ] Package is actively maintained (check last release date)
- [ ] No known security vulnerabilities
- [ ] Compatible license
- [ ] Reasonable download count (not abandoned)

### Step 4: Determine Correct Location

- **Service/application code**: Add to that service's `pyproject.toml`
- **Shared library**: Add to the shared package's dependency file
- **Frontend**: Add to frontend `package.json`

### Step 5: Add Dependency

**Python — edit `pyproject.toml`:**
```toml
[project]
dependencies = [
    "{package_name}>=X.Y.Z",
]

# Dev dependencies:
[project.optional-dependencies]
dev = [
    "{package_name}>=X.Y.Z",
]
```

**Node:**
```bash
npm install {package_name}          # production
npm install --save-dev {package_name}  # dev
```

### Step 6: Update Lock Files

**Python with uv:**
```bash
cd {target_directory}
uv lock
```

**Node:**
```bash
npm install  # updates package-lock.json
```

### Step 7: Test Locally

```bash
cd {target_directory}
uv pip install .
python -c "import {package_name}; print({package_name}.__version__)"
```

### Step 8: Run Tests

```bash
pytest {target_directory}/tests/
```

## Checklist

- [ ] Package is safe and maintained
- [ ] Added to correct `pyproject.toml` or `package.json`
- [ ] Lock file updated
- [ ] Version properly pinned
- [ ] No conflicts with existing deps
- [ ] Local import works
- [ ] Tests pass

## Output

```
Added: {package_name} v{version}
Location: {pyproject.toml or package.json path}
Type: {production/dev} dependency

Verification:
- [ ] Import successful
- [ ] Tests passing
- [ ] No conflicts
```
