---
name: safe-add-dependency
description: "Safely add a new package dependency with proper version pinning"
keywords: ["dependency","install","lockfile"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the request. Use only available, authorized capabilities; role names are not client APIs. Honor tool restrictions and report capability gaps. External tools/schemas require setup. Use permitted resource access for references; delegate reads when direct file tools are forbidden.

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

Adapt the Python manifest blueprint or Node installation example to the target package. Read [dependency-manifests.md](templates/dependency-manifests.md).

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

Check the completion criteria before reporting success. Use [checklist.md](references/checklist.md).

## Output

Fill the result with observed changes and verification. Use [result.md](templates/result.md).
