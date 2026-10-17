---
name: trace-dependencies
description: Traces all import and dependency relationships for a given file or
  symbol — downstream (what it imports) and upstream (who imports it).
keywords:
  - trace
  - dependencies
input_schema:
  type: object
  properties:
    target:
      type: string
      description: File or symbol
    root:
      type: string
      description: Repository root
    direction:
      type: string
      description: upstream, downstream, or both
  required:
    - target
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# trace-dependencies

## Input

- `target`: File or symbol.
- `root`: Repository root.
- `direction`: upstream, downstream, or both.

## Restrictions

Follow `skill-execution` and the acting agent’s assigned scope. This procedure grants no additional authority.

## Procedure

1. Read the target and classify imports as standard-library, third-party, workspace, or local.
2. Trace local/workspace dependencies downstream to the supplied depth; stop at external boundaries.
3. Search upstream consumers and symbol references, verifying dynamic or string-based usages when material.
4. Return both directions, consumer counts, load-bearing symbols, and trace limits.

Load the [execution reference](references/execution.md) before the relevant operation; it contains the exact original domain criteria, phase ordering, and output requirements. Do not substitute these steps for those specifics.

## Escape hatches

Skip an optional investigation only when its supplied evidence is sufficient and state the reason. Never skip required verification, permission boundaries, or an explicit blocking gate.

## Expected output

Upstream and downstream dependency records, classified imports, consumer counts, load-bearing symbols, and depth/coverage limits.

Use the [report template](templates/role-output.md) for the full field structure.


## Work requirements

Read definitions and import/export metadata, search consumers including dynamic/string references, and follow requested dependency directions to the bounded depth. Source or verified structural evidence may satisfy tracing; disclose missing coverage.
