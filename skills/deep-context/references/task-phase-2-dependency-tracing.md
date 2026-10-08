## Phase 2: Dependency Tracing

**Spawn in parallel — one response, multiple search agents:**

**Explore** agents for import searches (through advertised concurrency when supported; otherwise sequentially with the limitation reported):
- Search for `"from {target_module}"` across project root
- Search for `"import {target_module}"` across project root
- Search for `"{symbol_name}"` scoped to source files if goal targets a specific symbol

Wait for results. Identify all workspace and local imports consumed BY the target, and all consumers OF the target.

**Then Explore** for dependency reads:
- Files: the workspace/local files that the target imports
- Goal: "extract class signatures, function signatures, and exports only — skip bodies"

From all reads: classify consumers into packages/directories, count total, identify load-bearing symbols (3+ consumers).

For workspace packages that are local to the repo: spawn another Explore for their imports and repeat one level deeper (stop at depth 3).

---

