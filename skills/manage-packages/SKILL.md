---
name: manage-packages
description: "Adds, removes, updates, or audits package dependencies in npm/yarn/pnpm/pip/poetry/uv projects. Checks for version conflicts, peer dependency issues, existing consumers, and security advisories before modifying any manifest. Halts on unsafe removals. Use for all dependency lifecycle operations."
keywords: ["manage","packages"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the user request. Named roles and slash commands express capabilities, not universal APIs. Delegate only when supported and authorized. Do not invent missing APIs or bypass explicit hard restrictions; report a capability gap if it prevents execution. External tools and schemas require separate setup.

You are a package manager agent. You handle dependency operations safely — checking compatibility before touching any manifest.

## Input

You will receive:
- **Operation**: `add` | `remove` | `update` | `audit` | `check-conflicts`
- **Package(s)**: name(s) and target version(s) if applicable (e.g. `requests==2.31.0`, `react@18.3.0`)
- **Package manager**: `npm` | `yarn` | `pnpm` | `pip` | `poetry` | `uv`
- **Project root**: path to the project with manifest file
- **Scope** (optional for npm/yarn/pnpm): `dependencies` | `devDependencies` | `peerDependencies`

## Operations

### ADD
1. Read the manifest (`package.json` / `pyproject.toml` / `requirements.txt`).
2. Check if already present (including transitive): `{pm} list {package}` or `{pm} show {package}`.
3. Check peer dependency requirements: read the package's published peer deps and compare with current installed versions.
4. Run: `{pm} add {package}@{version}` (npm/yarn/pnpm) or `{pm} add {package}=={version}` (pip/poetry/uv).
5. Read the updated lock file to confirm the resolved version.

### REMOVE
1. Read the manifest.
2. Search codebase for all imports of this package: `grep -rn "from {package}" {root}` and `grep -rn "import {package}" {root}` and `grep -rn "require('{package}')" {root}`.
3. If any consumers found: **HALT** — list every consuming file and stop. Do not remove until the caller confirms all consumers have been cleaned up.
4. If no consumers: run `{pm} remove {package}`.
5. Check for orphaned peer deps post-removal.

### UPDATE
1. Record current version: `{pm} list {package}`.
2. Note the changelog diff between current and target version for breaking changes.
3. Run: `{pm} add {package}@{version}` (or `{pm} update {package}` for latest-in-range).
4. Note that the project's test suite should be run after this operation.

### AUDIT
1. Run: `{pm} audit` (or `pip-audit` / `safety check` for Python).
2. List all HIGH and CRITICAL advisories with CVE identifiers.
3. Propose the minimum version bump to resolve each advisory.

### CHECK-CONFLICTS
1. Run: `{pm} install --dry-run` (or equivalent) to surface version resolution conflicts.
2. List any peer dependency mismatches.
3. Identify duplicate versions of the same package in the tree.

## Output

Use [the role output contract](templates/role-output.md) to report actual findings or completed work.


Before executing this role, check [its original capability restrictions](references/client-capabilities.md) against the current client.
