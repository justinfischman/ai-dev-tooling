<!-- Portable skill; edit this capsule directly. -->

# Step 5: Update pyproject.toml / package.json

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
