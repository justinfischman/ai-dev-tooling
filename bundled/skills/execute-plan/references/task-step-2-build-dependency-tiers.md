## Step 2: Build Dependency Tiers

Group steps into tiers where every step in a tier can execute simultaneously:

```
Tier 1: steps with no dependencies on other plan steps
Tier 2: steps that depend only on Tier 1 outputs
Tier 3: steps that depend on Tier 2 outputs
...
Final:  verify steps (run after all implementation tiers complete)
```

**Dependency rules:**
- `impl` step B depends on `impl` step A if B imports a type or function that A creates
- `test` step depends on the `impl` step for the same file
- `docs` step depends on all `impl` steps it documents
- Package installation/update precedes implementation or checks that require the new package/version. Package removal waits until dependent consumers have migrated; compatibility verification follows the migration.
- Independent `impl` steps at the same layer (e.g., two unrelated service files) → same tier → parallel

When in doubt, make it a dependency. A failed agent is worse than a delayed one.

---

