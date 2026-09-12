---
name: impact-analysis
description: Analyze a user's query to identify all impacted files and packages, trace dependencies, assess impact, and produce a change plan. Use when the user asks to make a change, add a feature, refactor, or modify any part of the codebase.
---

# Impact Analysis

Systematic workflow for interpreting a change request, locating all affected code, understanding the impact, and producing a safe change plan.

## When to Use

- User requests a code change, feature, or refactoring
- User asks to modify an interface, ABC, or shared type
- User asks to add a new implementation or package
- Any change that could affect multiple packages

## Steps

### Step 1: Interpret the Query

Parse the user's request to identify:

- **What** is being changed (class, method, pattern, package)
- **Why** (new feature, bug fix, refactoring, cleanup)
- **Scope** (single file, single package, cross-package)

If the request is ambiguous, ask clarifying questions before proceeding. Do not guess intent.

### Step 2: Locate the Target

1. Read the root `AGENTS.md` to understand the architecture and layer rules.
2. Read the `AGENTS.md` for the target package to understand its purpose, API, and rules.
3. Find the specific file(s) and code that the change directly touches.

### Step 3: Trace the Impact

Starting from the target, trace outward:

1. **Direct consumers** -- search for imports of the changed symbol across all packages.
2. **Interface contracts** -- if an ABC method changed, find ALL implementations.
3. **Type dependencies** -- if a type signature changed, find all callers and check compatibility.
4. **Layer violations** -- verify the change does not introduce a reverse dependency (check `AGENTS.md` layer rules).
5. **Config impact** -- if config keys changed, trace through `MaestroApp._setup_infra` and all config references.
6. **Export impact** -- if `__init__.py` exports changed, find all external importers.

Use this search order:
- `__init__.py` exports of the target package
- Grep for the changed symbol name across the workspace
- Check `pyproject.toml` dependencies to find which packages CAN import the target
- Read each impacted file to understand how it uses the changed code

### Step 4: Review Each Impacted Location

For every file identified in Step 3:

1. Read the file (or the relevant section).
2. Understand how it uses the changed code.
3. Determine if the change breaks it, and how to fix it.
4. Note whether the fix is mechanical (rename, signature update) or requires design decisions.

### Step 5: Check Package Rules

For each impacted package:

1. Read its `AGENTS.md` rules section.
2. Verify the planned changes comply with all rules.
3. Flag any rule violations and propose alternatives.

Key rules to always check:
- Layer dependencies (core <- infra <- service <- app)
- Interface-first design (changes in ABC = changes in ALL implementations)
- No `Any` types
- Frozen models stay frozen
- No constraint relaxation

### Step 6: Produce the Plan

Create a plan with:

1. **Summary** -- one sentence describing the change.
2. **Impact table** -- every file that will be modified, with a one-line description of the change.
3. **Dependency order** -- the order files should be modified (bottom of dependency tree first).
4. **Risk assessment** -- what could break, and how to verify it doesn't.
5. **Documentation updates** -- which `AGENTS.md` files need updating.

Format the impact table as:

```
| File | Change | Risk |
|------|--------|------|
| core/resource.py | Add new lifecycle method | High -- all Resource impls must update |
| database/base.py | Implement new method | Low -- mechanical |
```

### Step 7: Validate Before Executing

Before making any changes:

- Confirm the plan with the user.
- Verify no circular dependencies are introduced.
- Verify all `AGENTS.md` updates are included in the plan.
- Verify the example still works after the planned changes.
