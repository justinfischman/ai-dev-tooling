---
name: safe-add-dependency
description: Safely add a new package dependency with proper version pinning
keywords:
  - dependency
  - install
  - lockfile
input_schema:
  type: object
  properties:
    package_name:
      type: string
      description: Dependency to add.
    version:
      type: string
      description: Required version or compatibility range.
    manifest_path:
      type: string
      description: Target package manifest.
    dependency_scope:
      type: string
      description: Runtime, development, or optional scope.
  required:
    - package_name
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# Safe Add Dependency

Safely add a dependency to a Python or Node.js project with proper version management.

## Input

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

Apply `skill-execution` for direct execution or unmet work requests. Resolve resources relative to this capsule.


## Work requirements

Read/search manifests and imports, obtain package maintenance/license/advisory/version evidence, edit the assigned manifest/lockfile through the existing manager, and verify installation and affected behavior. Package changes require assigned authorization.

Command snippets are implementation/validation examples; the acting agent selects permitted execution. Required checks and observed outcomes remain mandatory.
