## Step 3: Dispatch Each Tier in Parallel

For each tier, send **all agents in that tier through the advertised parallel delegation mechanism when supported**. Wait for all results before sending the next tier.

**Route each step to the correct agent:**

| Step type | Agent | What to pass |
|-----------|-------|-------------|
| `impl` | `write-code` | file path, exact spec for that file, pattern files, language |
| `test` | `write-tests` | what to test, test type, implementation file path, test example paths |
| `docs` | `update-docs` | change summary, changed file paths, doc file paths to update |
| `pkg` | `manage-packages` | operation, package name(s), package manager, project root |

**Context discipline:** Pass each agent only what it needs for its specific step — not the full plan. The plan is yours to manage; agents need only their spec.

---

