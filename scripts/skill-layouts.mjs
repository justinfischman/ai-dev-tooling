// Reviewed content placements. These are semantic choices, not file-extension guesses.
const reference = (heading, file, when) => ({ heading, kind: 'reference', file, when });
const template = (heading, file, when) => ({ heading, kind: 'template', file, when });
const standard = (purpose, keywords, sections = []) => ({ purpose, keywords, referenceOnly: true, sections });
const workflow = (purpose, keywords, sections = [], scripts = []) => ({ purpose, keywords, sections, scripts });

export const layouts = {
  'dependency-management': standard('Choose dependency ranges, lock files, and dependency placement for the project ecosystem.', ['dependencies', 'lockfiles', 'python', 'node']),
  'docstring-requirements': standard('Document public Python APIs using Google-style docstrings.', ['python', 'docstrings', 'public-api']),
  'error-boundary-components': standard('Design React rendering fallbacks and separate asynchronous request error handling.', ['react', 'errors', 'fallbacks'], [
    template('Examples', 'error-handling-patterns.md', 'Adapt the rendering boundary and request-error patterns; code examples need project imports and types.')]),
  'factory-pattern-libraries': standard('Choose interface-based infrastructure construction and isolate concrete backends.', ['factory', 'infrastructure', 'dependency-injection'], [
    template('Factory Implementation', 'storage-factory.md', 'Adapt the abstract storage and registration blueprint to the actual constructors.')]),
  'python-naming-conventions': standard('Apply Python naming conventions to APIs, modules, classes, and tests.', ['python', 'naming', 'pep8']),
  'software-engineering-patterns': standard('Select a design pattern by the problem it solves and check the tradeoffs.', ['architecture', 'patterns', 'solid']),
  'testing-standards': standard('Design behavior-focused tests and assess assertions, mocking, and coverage.', ['tests', 'pytest', 'vitest', 'coverage'], [
    template('Test Structure (AAA Pattern)', 'arrange-act-assert.md', 'Adapt the test shape and replace domain-specific fixtures and assertions.')]),
  'typescript-naming-conventions': standard('Apply naming and object-shape conventions to TypeScript and React APIs.', ['typescript', 'naming', 'react']),
  'conversation-handoff': workflow('Capture completed work, decisions, outstanding work, and warnings for another conversation.', ['handoff', 'context', 'resume'], [
    template('Output Template', 'handoff.md', 'Fill with verified conversation and repository state before handing off.')]),
  'code-review': workflow('Choose review scope, route files to appropriate reviewers, and aggregate evidence.', ['review', 'quality', 'security'], [
    reference('Focus Presets', 'focus-presets.md', 'Choose review criteria for the requested focus.'),
    template('Step 3: Categorize Files by Type', 'file-categories.md', 'Group the discovered files before dispatching reviewers.'),
    template('Step 5: Aggregate Findings', 'review-report.md', 'Aggregate only completed reviews and observed findings.')]),
  'deep-explore-and-group': workflow('Map an unfamiliar area and group responsibilities, patterns, dependencies, and gaps.', ['exploration', 'architecture', 'dependencies'], [
    reference('Step 3: Analyze and Group', 'analysis-groups.md', 'Choose the evidence needed for each analysis group.'),
    template('Step 4: Report', 'exploration-report.md', 'Populate with source-backed findings and limitations.')]),
  'devlang-quick': workflow('Translate a request into minimal DEVLANG XML, obtain the requested review, and drive its phase protocol.', ['devlang', 'xml', 'orchestration'], [
    reference('Step 2 — Classify task type', 'task-types.md', 'Choose the task tag and its supported attributes.'),
    template('Step 4 — Generate minimal DEVLANG XML', 'task-blueprints.md', 'Choose the matching XML blueprint; this is an example library, not the external DEVLANG XSD.'),
    reference('Step 8 — Drive the orchestrator loop', 'phase-protocol.md', 'Drive the phase protocol only after approval of the task.')]),
  'git-commit-detailed': workflow('Inspect and validate a narrowly staged change, prepare its message, and commit the intended files.', ['git', 'commit', 'staging'], [
    reference('Step 4: Generate Commit Message', 'commit-conventions.md', 'Choose the commit type, scope, subject, and optional footer.'),
    template('Step 7: Report', 'commit-report.md', 'Record the actual commit hash and validation results.')], ['check-staged-files.mjs']),
  go: workflow('Classify the requested operation and route it to a supported workflow or role.', ['routing', 'intent', 'workflow'], [
    reference('Classification Table', 'routes.md', 'Choose the route using the strongest request signal.'),
    reference('→ `devlang-orchestrator` agent (multi-phase loop)', 'devlang-protocol.md', 'Load only for a DEVLANG task, not ordinary questions or edits.')]),
  'improve-agents': workflow('Audit a role definition and improve its triggers, constraints, capabilities, and output contract.', ['agents', 'audit', 'profiles'], [
    reference('Step 3: Evaluate Each Agent', 'audit-criteria.md', 'Check the selected role definitions against their actual responsibilities.'),
    template('Step 4: Generate Improvement Plan', 'agent-audit-report.md', 'Summarize the inspected roles and proposed changes.'),
    template('Creating a new agent', 'agent-definition.md', 'Adapt the persona, capabilities, and output contract to the target client.'),
    reference('Standard Agent Frontmatter Reference', 'frontmatter-fields.md', 'Consult supported fields; model tier labels are conceptual, not universal client IDs.')]),
  'orchestrate-change': workflow('Coordinate planning, implementation, validation, and reporting while preserving dependency ordering.', ['implementation', 'planning', 'delegation'], [
    template('Step 4: Report', 'change-report.md', 'Report the implemented change, verification, impact, and remaining work.')]),
  refactor: workflow('Choose a safe structural operation, evaluate impact, and verify the preserved contract.', ['refactor', 'migration', 'impact'], [
    reference('Step 1: Identify the Refactoring Task', 'operation-types.md', 'Select the operation-specific workflow.'),
    template('Step 6: Report', 'refactor-report.md', 'Report the actual operation and verification results.')]),
  'review-python-file': workflow('Run Python static checks and inspect API types, logging, errors, structure, tests, and docs.', ['python', 'review', 'mypy', 'ruff'], [
    reference('Step 3: Read the File', 'review-criteria.md', 'Use these criteria for the manual review; automated checks are not exhaustive.'),
    template('Step 4: Report Findings', 'python-review-report.md', 'Distinguish observed static-check results from manual findings.')], ['run-static-checks.mjs']),
  'review-react-component': workflow('Run TypeScript and lint checks and inspect React behavior, accessibility, errors, and tests.', ['react', 'typescript', 'review', 'accessibility'], [
    reference('Step 3: Read the File', 'review-criteria.md', 'Review hooks, user states, accessibility, and tested behavior.'),
    template('Step 4: Report Findings', 'react-review-report.md', 'Separate tool failures from component defects.')], ['run-static-checks.mjs']),
  'safe-add-dependency': workflow('Verify dependency suitability, choose its package boundary, and update its manifest and lock file.', ['dependency', 'install', 'lockfile'], [
    template('Step 5: Add Dependency', 'dependency-manifests.md', 'Adapt the Python manifest blueprint or Node installation example to the target package.')]),
  'safe-update-dependency': workflow('Review the version migration, update consumers and lock files, and verify the resulting contract.', ['dependency', 'upgrade', 'migration'], [
    reference('Special Cases', 'upgrade-cases.md', 'Assess major-version and security-update requirements.'),
    template('Step 5: Update pyproject.toml / package.json', 'version-update.md', 'Adapt the manifest change to the reviewed version constraint.')]),
  'safe-add-import': workflow('Check dependency direction and naming, place an import, and verify the affected module.', ['imports', 'circular-dependencies', 'python']),
  'safe-change-function-signature': workflow('Identify call patterns and interfaces, update the signature and all consumers, and validate compatibility.', ['signature', 'api', 'callers'], [
    reference('Step 3: Categorize Call Patterns', 'call-patterns.md', 'Check positional, keyword, mixed, and unpacked consumers.'),
    reference('Common Pitfalls', 'pitfalls.md', 'Check silent default changes and interface or API contract breaks.')]),
  'safe-copy-paste-code': workflow('Adapt copied code systematically so source names, resources, and configuration do not leak into the new target.', ['copy', 'adaptation', 'references'], [
    template('Step 2: Plan Name Changes', 'name-map.md', 'Record each source-to-target identity change.'),
    template('Step 8: Add Documentation Comment', 'provenance.md', 'Adapt the module provenance comment to the actual copied code.')]),
  'safe-delete-code': workflow('Verify static and dynamic usage, remove the scoped code, and audit exports, tests, and configuration.', ['delete', 'unused-code', 'exports']),
  'safe-extract-function': workflow('Identify owned inputs and outputs, extract a typed unit, and verify equivalent behavior.', ['extract', 'functions', 'refactor'], [
    template('Step 4: Create the Function', 'function-blueprint.md', 'Adapt the signature and docstring; replace the illustrative body with the real implementation.')]),
  'safe-modify-api-endpoint': workflow('Assess an API contract change across handlers, schemas, consumers, tests, and rollout.', ['api', 'openapi', 'migration'], [
    reference('Step 4: Plan Migration Strategy', 'migration-options.md', 'Choose a rollout strategy justified by actual external consumers.'),
    template('Step 7: Update API Spec', 'openapi-operation.md', 'Adapt the operation fragment and define its referenced request schema.')]),
  'safe-modify-dict-key': workflow('Trace a serialized key through models, writes, reads, API consumers, and stored data.', ['dictionary', 'serialization', 'migration']),
  'safe-move-file': workflow('Move a module and update imports, exports, package metadata, and documentation.', ['move', 'module', 'imports'], [
    reference('Special Cases', 'move-cases.md', 'Check shared-library consumers or frontend aliases and stories.')]),
  'safe-rename-symbol': workflow('Rename a symbol across definitions, static usage, strings, config, data mappings, and tests.', ['rename', 'symbols', 'contracts'], [
    reference('Step 2: Categorize Occurrences', 'occurrence-types.md', 'Classify usage before choosing replacements.'),
    reference('Common Pitfalls', 'pitfalls.md', 'Check serialized keys, database fields, environment variables, and logs.')]),
  'walk-project-notes': workflow('Traverse an existing wikilink knowledge base and summarize task-relevant context and gaps.', ['notes', 'wikilinks', 'knowledge'], [
    reference('Step 2: Identify Relevant Notes by Tags', 'tag-types.md', 'Identify the appropriate scope, layer, resource, and task tags.'),
    template('Step 5: Build Context Map', 'context-map.md', 'Summarize relevant notes, entities, and missing knowledge.')]),
};

export const ruleReferences = {
  'docstring-requirements': 'docstring-requirements',
  'error-boundary-components': 'error-boundary-components',
  'factory-pattern-libraries': 'factory-pattern-libraries',
  'python-naming-conventions': 'python-naming-conventions',
  'typescript-naming-conventions': 'typescript-naming-conventions',
  'solid-principles': 'software-engineering-patterns',
};
