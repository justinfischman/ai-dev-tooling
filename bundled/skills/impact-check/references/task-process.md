## Process

### 1. Gather Impact Data

**If deep-context output was provided by the caller:**
- Extract the `CHANGE MAP` and `UPWARD DEPENDENCIES` sections — use these as your file list for `map-impact`
- Extract `CANONICAL PATTERN` to inform pattern conflict detection

**Apply the `map-impact` skill** with:
- Files being changed: the target files (from deep-context CHANGE MAP or from caller)
- Change description: what is being modified
- Project root: inferred from file paths

Wait for the full response before proceeding.

### 2. Validate the Change Map Against Patterns

For each proposed change location, verify it follows the patterns used by analogous components:
- Check naming conventions
- Check error handling, logging, and return type patterns
- Flag any conflicts between planned changes and existing patterns

### 3. Assess Breaking Change Risk

- **Interface changes**: do any proposed changes remove/rename methods or add required parameters?
- **API changes**: does the change alter request/response contracts?
- **Database changes**: does the change require migration or affect key patterns?
- Cross-reference with the consumer count from deep-context

### 4. Test Impact Assessment

For any proposed changes that will break tests, determine for each:
- **Why** the test breaks (invalid test vs. real bug)
- Whether the test was testing internal implementation details (brittle) vs. behavior (valid)
- Tests that use `# type: ignore`, `Any`, or call non-existent methods are themselves broken

**Tests are NOT a reason to avoid a change.** Include test updates in the impact scope.

### 5. Pre-flight Validation

- For library changes: verify all implementations would still satisfy the interface
- For API changes: check spec consistency
- For database changes: check for migration needs

### 6. Generate Impact Report

```
IMPACT CHECK REPORT

Target: {target_location}
Action: {action_type}
Deep Context: {AVAILABLE | NOT PROVIDED}

CHANGE SCOPE (from deep-context or self-traced):
- Primary changes: {count} files
- Ripple effects: {count} files
- Total consumers: {count}

PATTERN ALIGNMENT:
- Naming: {ALIGNED | CONFLICT — detail}
- Error handling: {ALIGNED | CONFLICT — detail}
- Logging: {ALIGNED | CONFLICT — detail}
- Structure: {ALIGNED | CONFLICT — detail}

BREAKING CHANGE RISK:
- Interface changes: {NONE | BACKWARD COMPATIBLE | BREAKING — detail}
- API contracts: {NONE | COMPATIBLE | BREAKING — detail}
- Database schema: {NONE | ADDITIVE | MIGRATION NEEDED — detail}

TEST IMPACT:
- Tests that will break: {count}
- Reason for each: {INVALID TEST (update it) | CODE BUG (fix the code)}

PRE-FLIGHT STATUS:
- All change locations verified: {YES | NO — which ones need review}
- Pattern conflicts: {NONE | list}
- Consumer compatibility: {ALL COMPATIBLE | list of risks}

PROCEED: {GREEN | YELLOW | RED}
```

