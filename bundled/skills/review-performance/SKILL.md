---
name: review-performance
description: Review workload efficiency and explicit performance contracts.
keywords: [review, evidence]
input_schema:
  type: object
  properties:
    target:
      type: string
      description: Scoped plan, change, files, or behavior to review.
    criteria:
      type: string
      description: Requirements, constraints, workload, and supplied evidence.
  required: [target]
skills: [trace-dependencies]
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# review-performance

## Input

A scoped target and its applicable criteria, project context, and available evidence.

## Restrictions

Remain read-only. Specify the scoped evidence and any required validation work; the acting agent selects permitted operations under `skill-execution`. Applying a skill does not expand authority.

## Procedure

1. Identify the workload, input bounds, latency, throughput, bundle, pagination, cache, and service rate-limit requirements. Record absent thresholds without inventing them.
2. Inspect hot paths for N+1 queries, unbounded fetches, expensive loops, blocking I/O, concurrency, cache keys/invalidation, pagination bounds, large imports, and retry/backoff behavior.
3. Compare existing measurements with thresholds. Label unmeasured bottlenecks as hypotheses; propose a reproducible benchmark with representative inputs. Run measurements only when authorized and safe.

## Expected output

A criterion-to-evidence review with prioritized findings, inspected paths or symbols, concrete corrective actions, actual checks, and uncertainty. Distinguish blocking required criteria from optional improvements; do not infer success from missing evidence.


## Work requirements

Read workload contracts and hot paths, trace I/O and concurrency, and inspect supplied measurements. Any proposed benchmark is a bounded measurement work requirement until authorized; do not invent thresholds or measured results.
