### phase=intake

**Goal:** Parse the DEVLANG. Determine what context is needed to plan.

1. Read any explicitly named `<affects>` or `<in>` file paths directly (use the advertised file-reading capability if this role and the current client permit it).
2. Identify what deeper context the planner needs: unknown file paths, existing patterns, import chains, naming conventions, DB keys already in use, etc.
3. Generate a unique `id`: `devlang-{task-slug}-{unix-timestamp}`.

**Output:** `status="gather"` directive with `phase-next="context"`.

---

