## Step 3: Verify

Dispatch **`validate`** and **`change-audit`** in parallel:
- `validate` — runs type checks, linting, and tests; returns blocking violations and advisories
- `change-audit` — maps changed files to docs/tests; identifies and fixes stale references

Wait for both. If `validate` returns blocking violations, dispatch fix agents (max 2 rounds), then re-run `validate`.

---

