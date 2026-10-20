# ADR-0011: Golden output per profile; tests use temporary roots and fixtures, not the live collection

- **Status:** Accepted
- **Date:** 2026-10-20
- **Authors:** Justin Fischman

---

## Context and Problem Statement

The profile language was being reworked ([ADR-0005](0005-declarative-profile-language.md)) and needed proof
that rendering did not change unintentionally. At the same time, tests that loaded the bundled collection or
asserted fixed counts over it (for example 74 skills, 17 agents) failed on legitimate content edits
(`a9c0e4d`). Installation also writes to client directories, which tests must never touch.

## Decision

- `tests/golden.test.ts` renders one fixture collection that exercises every mappable field through every
  profile and compares the bytes to `tests/golden/<profile>.json` (`c4d74a7`). An intended change is accepted
  with `UPDATE_GOLDEN=1 npm test`, and the golden diff is reviewed in version control.
- Tests build their own fixture collections (`tests/helpers.ts`: `fixture`, `writeEntity`, `completeCollection`) in
  `os.tmpdir()` and remove them afterwards. They never use personal `~/.agents` or a harness's real directories.
- Tests do not assert on the live `bundled/` collection or on its counts. `scripts/check-package.ts` (run by
  `npm run check`) validates the bundled collection loads and the profiles are valid.
- A packed-install test (`tests/package.test.ts`) checks the tarball contents and runs the packed CLI outside the checkout.

## Alternatives Considered

| Alternative | Evaluation |
|---|---|
| Assert on the bundled collection | Brittle (`a9c0e4d`); content edits are routine. |
| Snapshot only a few fields | Misses unintended changes in the rest of the output. |
| Tests against real harness directories | Unsafe; violates the no-live-config rule. |

## Rationale

A single fixture that covers every field gives complete rendering coverage with a stable input, and
validation of live content belongs in the check script rather than in tests.

## Consequences

### Positive

- Any engine or profile change that alters a byte is visible in review.

### Negative / Accepted Trade-offs

- Intended changes require regenerating and reviewing golden files.
- Bundled content errors are caught by `npm run check`, not `npm test`.

### Mitigations

- `npm run prepack` runs both build and check.

## Implementation Notes

`tests/golden.test.ts`, `tests/golden/`, `tests/helpers.ts`, `scripts/check-package.ts`; see [../../tests/README.md](../../tests/README.md).
