## Step 1: Resolve and parse the plan

A complete supplied plan is parsed directly. For an unresolved path, first return a read-source request with that authorized path, the `read-files` procedure, and expected complete plan content. Do not invent its contents.

Classify steps: implementation changes, tests/fixtures, documentation, package operations, and verification. Retain exact specs, canonical pattern paths, language, assigned paths and acceptance. Record explicit dependency IDs; infer a prerequisite when a consumer imports a symbol created by another step. Missing contracts or contradictory ownership block affected work until resolved.
