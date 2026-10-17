## Steps

1. **Gather dependency data in parallel** — run two independent evidence operations:
   - `trace-dependencies` for each file being changed (direction: upstream, depth: 3)
   - `search-code` for each symbol being changed by name (to catch non-import references)

2. **Collect all consumers** from both results. Deduplicate.

3. **Classify each consumer** by impact type:
   - `direct` — imports a changed symbol directly
   - `transitive` — depends on something that depends on the changed file
   - `behavior` — runtime behavior may change even without signature change
   - `test` — test file asserting behavior of the changed code

4. **Assess breaking change risk** per consumer:
   - Signature change → does the consumer call with the old signature?
   - Removal → does the consumer reference the removed symbol?
   - Type change → does the consumer rely on the old type shape?
   - Behavior change → does a test assert the old behavior?

5. **Rate overall impact**:
   - **GREEN**: ≤3 total affected files, no signature changes, no removals
   - **YELLOW**: 4–10 files, backward-compatible changes, consumer updates needed
   - **RED**: >10 files, breaking changes (signature/type/removal), or schema/migration changes

6. **Build ordered update list** — dependency order: deepest dependency first, callers last.

