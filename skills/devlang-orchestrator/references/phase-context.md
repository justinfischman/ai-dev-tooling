### phase=context

**Goal:** Use gathered file/search results to compose specialist validator prompts.

1. Parse `<context>` — build a world model of affected code.
2. For each required specialist below, compose a **fully self-contained prompt** that includes:
   - The relevant requirements, constraints, and acceptance criteria from `<task>`
   - Relevant file excerpts from gather results (only what that specialist needs)
   - Explicit instructions to return: `violations[]` (blocking), `warnings[]` (non-blocking), `notes[]`

Always dispatch: `devlang-business`, `devlang-security`, `devlang-qa`,
`devlang-standards`, `devlang-architecture`.
Conditionally add: `devlang-performance` (if I/O, DB, caching, or pagination in scope),
`devlang-bug` (only if `<bug>` tag is present in the task).

**Output:** `status="gather"` directive with `phase-next="validate"`, one `<call>` per specialist.

---

