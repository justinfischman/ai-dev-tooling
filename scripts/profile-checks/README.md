# Recorded native-profile checks

These modules preserve the former real-profile regression assertions as CLI validation. They register with `profile-check-runner.ts` and run from the default `npm run check`, after package/profile coverage and isolated install checks. They do not use Node's test runner, launch MCP services or connect personal client settings.

The source-neutrality case passes native constraints to the generic scanner; the other cases validate actual profile templates against the recorded payload fixtures: tool before/after decisions and outcomes, effect templates, permission/allow behavior, lifecycle/session/compaction events, plugin registration, wrapper/cwd/diagnostic handling and bundled guard rendering. They execute only generated runners/plugins and temporary fixture handlers. Existing fixture payloads validate native event transport; shared payload-mapping capture gates are superseded by ADR-0020.

Generic codec, compatibility, registration, emitter, runner and lifecycle behavior stays in `tests/` with invented profiles. A profile file supplied to `check:profiles` gets the generic contract, coverage and isolated install checks; the default package check additionally runs these known-profile regressions. There is no recorded native fixture for an arbitrary external profile.
