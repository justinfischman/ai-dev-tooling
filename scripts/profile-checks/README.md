# Native-profile checks

Modules here register with `profile-check-runner.ts` and run from the default `npm run check`, after package/profile coverage and isolated install checks. They do not use Node's test runner, launch MCP services or connect personal client settings.

The only module is `source-neutrality.ts`: it passes native constraints to the generic scanner. The former hook-payload regressions were removed with the installer hooks ([ADR-0021](../../docs/adr/0021-six-kinds-bundles-no-installer-hooks.md)).

Generic codec and lifecycle behavior stays in `tests/` with invented profiles. A profile file supplied to `check:profiles` gets the generic contract, coverage and isolated install checks.
