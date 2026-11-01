# Recorded native-profile checks

These modules preserve the former real-profile regression assertions as CLI validation. They register with `profile-check-runner.ts` and run from the default `npm run check`, after package/profile coverage and isolated install checks. They do not use Node's test runner, launch MCP services or connect personal client settings.

The source-neutrality case passes native constraints to the generic scanner; the other cases validate actual profile templates against the recorded payload fixtures: tool before/after decisions and outcomes, effect templates, permission/allow behavior, lifecycle/session/compaction events, plugin registration, wrapper/cwd/diagnostic handling and bundled guard rendering. They execute only generated runners/plugins and temporary fixture handlers. Existing fixture payloads remain historical evidence; this suite does not replace the pending live captures.

Generic codec, compatibility, registration, emitter, runner and lifecycle behavior stays in `tests/` with invented profiles. A profile file supplied to `check:profiles` gets the generic contract, coverage and isolated install checks; the default package check additionally runs these known-profile regressions. There is no recorded native fixture for an arbitrary external profile.

The Read translation/rewrite regression also uses sanitized OpenCode 2.2.5 evidence in `plans/results/`; a separate live check confirmed the model received the replacement text. New captured evidence belongs in CLI checks, never unit-test fixtures.

Grep matched/no-match regressions verify canonical input/display text, unchanged empty decisions, stale structured-result cleanup and rewritten results against sanitized 2.2.5 live evidence.

The delegation regression replays OpenCode 2.2.5 input/result and model-visible rewrite evidence while checking preserved session/status metadata.
