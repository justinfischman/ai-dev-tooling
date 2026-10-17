---
name: scout-codebase-graph
description: Find provisional positive codebase graph evidence quickly; check candidate coverage and
  disclose gaps without exhaustive or negative claims.
keywords:
  - scout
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

# scout-codebase-graph

## Input

- `project`: Exact indexed project.
- `scope`: Bounded query or audit scope.
- `claim`: Claim or positive search target.

## Restrictions

Use only permitted advertised capabilities. A procedure teaches operations; it does not grant permission, install services, or authorize publishing.

## Procedure

1. Select the exact graph project and positive query scope; do not promise exhaustive search.
2. Use approximately three or four narrow graph calls, low result limits, shallow traces, and exact snippets.
3. Check candidate coverage once in a batch and use source fallback for gaps.
4. Return explicitly provisional positive findings; never infer absence or completeness.

Load the [execution reference](references/execution.md) before the relevant operation; it contains the exact original domain criteria, phase ordering, and output requirements. Do not substitute these steps for those specifics.

## Escape hatches

Skip an optional investigation only when its supplied evidence is sufficient and state the reason. Never skip required verification, permission boundaries, or an explicit blocking gate.

## Expected output

Provisional positive findings with project/generation, candidate coverage, source fallback, and explicit non-exhaustive limits.

The [execution reference](references/execution.md) defines detailed report fields and phase-specific contracts.

Apply `skill-execution`: perform permitted steps through the equipped actor, or return neutral work requests for unmet operations. The actor chooses available tools and executors; the skill does not select them. Resolve owned resources relative to this capsule.
