## Step 1: Read and Parse the Plan

If given a file path, dispatch a file-reading agent through the advertised delegation capability and wait for its result. If inline, parse directly.

Extract every step and classify it:
- **impl** — create or modify an implementation file
- **test** — create or modify a test file
- **docs** — update a README or documentation file
- **pkg** — add, remove, or update a package
- **verify** — run a type checker, linter, or test suite

For each step, note any explicit `depends_on` annotations. If none, infer dependency from file creation order: if Step B imports a symbol that Step A creates, B depends on A.

---

