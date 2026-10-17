---
name: verify-codebase-graph
description: Verify codebase graph claims with task-directed searches, traces, snippets and coverage
  checks; fall back to source for missed coverage.
keywords:
  - verify
  - codebase
  - graph
input_schema:
  type: object
  properties:
    project:
      type: string
      description: Exact indexed project
    scope:
      type: string
      description: Bounded query or audit scope
    claim:
      type: string
      description: Claim or positive search target
  required:
    - project
skills:
  - codebase-knowledge-graph
rules:
  - skill-execution
metadata:
  opencode/autoinvoke: false
---

# verify-codebase-graph

## Input

- `project`: Exact indexed project.
- `scope`: Bounded query or audit scope.
- `claim`: Claim or positive search target.

## Restrictions

Use only permitted advertised capabilities. A procedure teaches operations; it does not grant permission, install services, or authorize publishing.

## Procedure

1. Select the exact graph project and the claim requiring verification.
2. Locate candidates, inspect relevant relationships, and verify material definitions with snippets.
3. Check all evidence paths and negative-claim scopes for index coverage; fall back to source for gaps.
4. Return task-directed verified findings, project/generation, coverage, and limitations.

Load the [execution reference](references/execution.md) before the relevant operation; it contains the exact original domain criteria, phase ordering, and output requirements. Do not substitute these steps for those specifics.

## Escape hatches

Skip an optional investigation only when its supplied evidence is sufficient and state the reason. Never skip required verification, permission boundaries, or an explicit blocking gate.

## Expected output

Verified claim evidence with project/generation, checked paths/scopes, coverage gaps, source fallback, and limitations.

The [execution reference](references/execution.md) defines detailed report fields and phase-specific contracts.

Apply `skill-execution`: perform permitted steps through the equipped actor, or return neutral work requests for unmet operations. The actor chooses available tools and executors; the skill does not select them. Resolve owned resources relative to this capsule.
