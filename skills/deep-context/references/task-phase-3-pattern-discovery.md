## Phase 3: Pattern Discovery

**Spawn in parallel — one response, two agents:**

1. **Explore** to find analogous components:
   - Search for files with the same base class, decorator, or structural role as the target
   - Return up to 4 candidate paths

2. Wait for results, then **Explore** to read analogues:
   - Files: the 2-4 strongest analogues
   - Goal: "extract class structure, constructor pattern, method signatures, error handling, and logging — skip non-structural code"

Then **spawn `extract-patterns`** with:
- Target: the analogue file list
- Focus: class-structure, error-handling, logging, imports, naming

This returns the **canonical pattern** — the conventions all new code in this layer must follow.

---

