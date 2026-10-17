## Phase 2: Dependency Tracing

**Identify independent source-search requirements:**

read-only import-search requirements (the acting agent selects permitted execution and concurrency):
- Search for `"from {target_module}"` across project root
- Search for `"import {target_module}"` across project root
- Search for `"{symbol_name}"` scoped to source files if goal targets a specific symbol

Wait for results. Identify all workspace and local imports consumed BY the target, and all consumers OF the target.

**Then read source** for dependency reads:
- Files: the workspace/local files that the target imports
- Goal: "extract class signatures, function signatures, and exports only — skip bodies"

From all reads: classify consumers into packages/directories, count total, identify load-bearing symbols (3+ consumers).

For workspace packages that are local to the repo: repeat the source search for their imports and repeat one level deeper (stop at depth 3).

---

