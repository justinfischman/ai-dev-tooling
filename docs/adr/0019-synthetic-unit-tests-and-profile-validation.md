# ADR-0019: Synthetic unit tests and native-profile CLI validation

- **Status:** Accepted
- **Date:** 2026-11-01
- **Authors:** Justin Fischman

## Context

Unit tests built around actual client profiles and captured payloads mixed generic behavior with profile correctness. The user required invented profiles for tests, external profile-file validation and replacement of the three client goldens with one synthetic golden. The replacement was reviewed and approved on 2026-11-01.

## Decision

- Unit tests cover contracts and generic algorithms with inline data or the invented profile in `tests/fixtures/profiles/synthetic.yaml`. `fakeHarness`, `fakeProfiles`, `installationWith` and explicit layout variants control each behavior under test.
- CLI dispatch and installation operations accept a typed `ProfileProvider`, defaulting to package-owned profiles. The supplied provider flows through nested status/connect/update/remove and shared-rule lookups. Subprocess and packed-package tests invoke the production dispatch with invented providers.
- One golden, `tests/golden/synthetic.json`, exercises generic rendering. Config/file/none hook modes and codec/transport/activation variations have synthetic behavioral coverage. A new real profile does not add a golden. Intended golden changes still need review.
- `npm run check` validates actual profiles, bundled definitions, tool coverage and generated references; it installs a small fixture into temporary artifact roots, checks idempotence and removes it. `check:profiles` accepts `--harness <name>` or `--profile <file>` for the same generic validation.
- Recorded native-profile regressions retain their assertions under `scripts/profile-checks/` and run during the default package check. They validate known profile templates against historical native payloads, not generic code against a client test matrix. They never launch MCP services or connect personal settings. Arbitrary external profiles have no recorded payload fixture; they get the generic validation path.
- Generic source-neutrality scanning accepts forbidden patterns from its caller; actual native constraints are supplied by CLI validation. The unit-profile boundary guard rejects shipped profile names, direct package-loader use, direct shipped-profile paths and recorded client-payload fixture paths in unit source.
- Architecture/boundary guards may enumerate profile filenames to discover prohibited names. They never open those profiles or use their implementation as a test fixture. Packed artifact checks inspect metadata and compiled-source existence, while lifecycle behavior uses a supplied synthetic profile.

## Consequences

This supersedes ADR-0011's per-real-profile golden decision, leaving its temporary-root, no-live-collection, cleanup and offline packed-install requirements intact. ADR-0011 remains unchanged as the accepted historical record. Unit/source guards are bounded static checks; code review still verifies indirect fixture access. Live client captures remain evidence under `plans/results/` and are a separate gate before enabling new canonical fields or real profile mappings.
