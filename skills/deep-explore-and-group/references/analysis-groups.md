<!-- Portable skill; edit this capsule directly. -->

# Step 3: Analyze and Group

Organize findings into these groups:

### Group 1: Responsibilities

What does this area do? List each distinct responsibility with its primary file(s).
- Note: should each responsibility be in its own module/class?
- Flag: any file trying to do too many things (god classes/modules)

### Group 2: Patterns Used

What patterns are consistently applied?
- Base classes / abstract classes / protocols
- Error handling approach
- Logging approach
- Configuration/injection approach
- Testing approach

Flag inconsistencies — same thing done multiple ways.

### Group 3: Dependencies

**Outward (what this area uses):**
- Standard library, third-party, workspace packages, local modules

**Inward (who uses this area):**
- Which other modules/packages depend on this?
- Count of consumers — is this a hub (high risk to change)?

**Circular dependencies:**
- Flag any A → B → A import cycles

### Group 4: Quality Signals

Indicators of health or debt:
- Files >300 lines (complexity risk)
- Functions >50 lines (extraction candidates)
- Missing type hints (type safety gaps)
- Missing tests (coverage gaps)
- TODO/FIXME comments (known debt)
- Dead code (unused exports, unreachable paths)

### Group 5: Gaps and Opportunities

- Missing abstractions (raw infrastructure in business logic)
- Duplication (same pattern implemented multiple ways)
- Missing tests for public API
- Documentation out of sync with code
