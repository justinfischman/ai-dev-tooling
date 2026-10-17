---
name: audit-codebase-graph
description: Audit a bounded codebase scope with full graph pagination, relevant call directions,
  coverage checks and source fallback; disclose limitations.
keywords:
  - audit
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

# audit-codebase-graph

## Input

- `project`: Exact indexed project.
- `scope`: Bounded query or audit scope.
- `claim`: Claim or positive search target.

## Restrictions

Use only permitted advertised capabilities. A procedure teaches operations; it does not grant permission, install services, or authorize publishing.

## Procedure

1. Require a bounded audit scope and record the exact project and current graph generation.
2. Paginate all relevant scope results and inspect both call directions and material architectural relationships.
3. Check scope and path coverage; perform source fallback for every gap or unknown range.
4. Return audit evidence, checked scope, generation, unresolved gaps, and only justified exhaustive claims.

Load the [execution reference](references/execution.md) before the relevant operation; it contains the exact original domain criteria, phase ordering, and output requirements. Do not substitute these steps for those specifics.

## Escape hatches

Skip an optional investigation only when its supplied evidence is sufficient and state the reason. Never skip required verification, permission boundaries, or an explicit blocking gate.

## Expected output

Bounded audit evidence with project/generation, pagination and bidirectional trace coverage, source fallback, and unresolved audit gaps.

The [execution reference](references/execution.md) defines detailed report fields and phase-specific contracts.

Apply `skill-execution`: perform permitted steps through the equipped actor, or return neutral work requests for unmet operations. The actor chooses available tools and executors; the skill does not select them. Resolve owned resources relative to this capsule.
