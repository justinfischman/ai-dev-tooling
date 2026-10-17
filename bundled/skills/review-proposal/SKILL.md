---
name: review-proposal
description: Review an improvement proposal for correctness and missing evidence.
keywords:
  - review
  - proposal
input_schema:
  type: object
  properties:
    proposal:
      type: string
      description: Improvement proposal
    evidence:
      type: string
      description: Supporting source references and requirements
  required:
    - proposal
rules:
  - skill-execution
  - cite-evidence
metadata:
  opencode/autoinvoke: false
---

# review-proposal

## Input

- `proposal`: Improvement proposal.
- `evidence`: Supporting source references and requirements.

## Restrictions

Follow `skill-execution` and the acting agent’s assigned scope. This procedure grants no additional authority.

## Procedure

1. Read the proposal, its goals, and supporting evidence.
2. Check whether each proposed change solves the stated problem and follows from cited facts.
3. Identify missing requirements, contradictions, unsupported claims, and likely downstream effects.
4. Return prioritized findings and a reasoned accept/revise recommendation.

Load the [execution reference](references/execution.md) before the relevant operation; it contains the exact original domain criteria, phase ordering, and output requirements. Do not substitute these steps for those specifics.

## Escape hatches

Skip an optional investigation only when its supplied evidence is sufficient and state the reason. Never skip required verification, permission boundaries, or an explicit blocking gate.

## Expected output

Prioritized correctness and evidence findings with an accept/revise recommendation and concrete missing requirements.

The [execution reference](references/execution.md) defines detailed report fields and phase-specific contracts.


## Work requirements

Inspect the supplied proposal, requirements, and supporting source evidence; verify disputed claims and downstream effects. Return accept/revise findings without implementing corrections.
