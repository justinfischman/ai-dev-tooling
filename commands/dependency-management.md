---
name: Dependency Management
description: Reference for dependency management — version pinning, lock files, adding/removing packages, and security hygiene for Python and Node.js projects.
---

# Dependency Management

## Version Pinning

### Python (pyproject.toml)
```toml
[project]
dependencies = [
    "pydantic>=2.0,<3.0",       # Compatible range
    "httpx~=0.27.0",             # Patch-level updates only
    "boto3>=1.34",               # Minimum version
]
```

### Node.js (package.json)
```json
{
  "dependencies": {
    "react": "^18.2.0",
    "next": "^14.0.0"
  }
}
```

## Lock Files

**Always commit lock files** — they ensure reproducible builds.

| Ecosystem | Lock File | Commit? |
|---|---|---|
| Python (uv) | `uv.lock` | Yes |
| Python (pip) | `requirements.lock` | Yes |
| Python (poetry) | `poetry.lock` | Yes |
| Node.js (npm) | `package-lock.json` | Yes |
| Node.js (yarn) | `yarn.lock` | Yes |
| Node.js (pnpm) | `pnpm-lock.yaml` | Yes |

## Adding Dependencies

1. **Check if already available** — search existing dependencies first
2. **Evaluate the package** — maintenance activity, download count, license, security
3. **Use the package manager** to add (don't edit manifests manually)
4. **Pin to a compatible range** — not exact versions (allows patch updates)
5. **Verify the lock file updated** — commit both manifest and lock file

## Removing Dependencies

1. Remove from manifest
2. Search codebase for remaining imports/usages
3. Regenerate lock file
4. Run tests to verify nothing broke

## Dev vs Production

```toml
# Python
[project.optional-dependencies]
dev = ["pytest", "ruff", "mypy"]
```

```json
// Node.js
{
  "devDependencies": {
    "jest": "^29.0.0",
    "typescript": "^5.0.0"
  }
}
```

## Security

- Run `npm audit` / `pip-audit` / `safety check` regularly
- Update vulnerable dependencies promptly
- Prefer packages with active maintenance
- Check licenses are compatible with your project
