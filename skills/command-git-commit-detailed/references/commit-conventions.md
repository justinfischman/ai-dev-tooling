<!-- Portable skill; edit this capsule directly. -->

# Step 4: Generate Commit Message

Follow **Conventional Commits** format:
```
{type}({scope}): {short description}

{body — what changed and why, not what was done mechanically}

{footer — breaking changes, closes #issue}
```

**Type options:**
- `feat` — new feature
- `fix` — bug fix
- `refactor` — code restructure without behavior change
- `test` — adding/updating tests
- `docs` — documentation only
- `chore` — config, build, deps
- `perf` — performance improvement

**Scope:** The module, service, or layer affected (e.g., `auth`, `api`, `di-framework`, `checkout`).

**Short description:** Imperative mood, ≤72 chars, no period. Focuses on the "why", not the "what".

**Body:** 1-3 sentences explaining motivation. Skip if the subject line is self-explanatory.

**Breaking changes:** Start footer with `BREAKING CHANGE:` if applicable.

**Examples:**
```
feat(di-framework): support lazy app initialization via _LazyApp
```
```
fix(checkout): prevent double-charge on payment retry

The retry logic was not idempotent — requests without an idempotency
key could trigger duplicate charges on transient failures.

Closes #142
```
```
refactor(infra/bedrock): extract reranking to standalone class

Separates reranking concern from the base client, making it easier
to swap implementations and test in isolation.
```
