---
name: veracode-compliance
description: Audit Python files and dependencies for Veracode SAST/SCA CWE
  findings; classify severity and provide remediation.
keywords:
  - veracode
  - compliance
input_schema:
  type: object
  properties:
    paths:
      type: array
      items:
        type: string
      description: Python sources and dependency files
    scope:
      type: string
      description: Audit boundaries and expected report format
  required:
    - paths
skills:
  - dependency-management
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# veracode-compliance

## Input

- `paths`: Python sources and dependency files.
- `scope`: Audit boundaries and expected report format.

## Restrictions

Follow `skill-execution` and the acting agent’s assigned scope. This procedure grants no additional authority.

## Procedure

1. Bound the Python source and dependency files to audit.
2. Inspect all owned SAST detection categories and SCA package risks; distinguish taint sinks from recognized cleansers.
3. Verify each candidate finding, classify its CWE/category/severity, and propose specific remediation.
4. Return an evidence-backed severity-grouped report with limits; do not claim provider findings without provider evidence.

Load the [execution reference](references/execution.md) before the relevant operation; it contains the exact original domain criteria, phase ordering, and output requirements. Do not substitute these steps for those specifics.

## Escape hatches

Skip an optional investigation only when its supplied evidence is sufficient and state the reason. Never skip required verification, permission boundaries, or an explicit blocking gate.

## Expected output

Severity-grouped findings with CWE, source evidence, recognized cleansers, specific remediation, and SAST/SCA audit limitations.

Use the [report template](templates/role-output.md) for the full field structure.


## Work requirements

Read/search Python source and dependency manifests, assess the documented CWE/SAST/SCA criteria, and inspect available advisory or scanner evidence. Return severity, reachable failure, remediation, and coverage limits without altering the audited target.
