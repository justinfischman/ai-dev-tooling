<!-- Portable skill; edit this capsule directly. -->

# Step 5: Add Dependency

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
