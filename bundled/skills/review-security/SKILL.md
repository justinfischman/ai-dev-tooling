---
name: review-security
description: Review trust boundaries and evidence-backed security weaknesses.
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
skills: [read-files, search-code]
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# review-security

## Input

A scoped target and its applicable criteria, project context, and available evidence.

## Restrictions

Remain read-only. Specify the scoped evidence and any required validation work; the acting agent selects permitted operations under `skill-execution`. Applying a skill does not expand authority.

## Procedure

1. Identify trust boundaries, protected resources, authentication and authorization model, input validation, secret storage, PII constraints, and applicable security requirements.
2. Trace untrusted input into queries, paths, commands, HTML and evaluation. Check injection, permission bypass, unsafe credential handling, certificate verification, required headers, and sensitive data in logs, errors, URLs or client storage.
3. Check stated compliance controls against implementation evidence; do not invent legal obligations or claim certification. Redact secret values and use paths and categories as evidence.
4. Verify suspected defects against reachable behavior. Return severity, exploit preconditions, affected boundary, remediation, and unknown coverage. Remain read-only; exploits, scanner installation, or interaction with audited systems requires authorization; read-only authoritative documentation/advisory lookup follows the acting agent’s allowed scope.

## Expected output

A criterion-to-evidence review with prioritized findings, inspected paths or symbols, concrete corrective actions, actual checks, and uncertainty. Distinguish blocking required criteria from optional improvements; do not infer success from missing evidence.


## Work requirements

Read source, dependencies, and trust-boundary evidence; trace untrusted inputs and verify reachable weaknesses. Redact secrets; exploitation, scanner installation, and interaction with audited systems are separate authorized work.
