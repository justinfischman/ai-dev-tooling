---
name: search-code
description: Find scoped definitions, consumers, and text matches with verified source evidence.
keywords:
  - search
  - code
input_schema:
  type: object
  properties:
    query:
      type: string
      description: Literal pattern, symbol, or expression
    root:
      type: string
      description: Search scope
  required:
    - query
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# search-code

## Input

- `query`: Literal pattern, symbol, or expression.
- `root`: Search scope.

## Restrictions

Follow `skill-execution` and the acting agent’s assigned scope. This procedure grants no additional authority.

## Procedure

1. Translate the question to literal strings, symbols, file globs, or regular expressions.
2. Search the scoped source content and paths; broaden terms only when initial results are insufficient.
3. Read relevant matches to distinguish definitions, consumers, generated copies, and false positives.
4. Return file/line matches, search scope, and limits on negative claims.

Load the [execution reference](references/execution.md) before the relevant operation; it contains the exact original domain criteria, phase ordering, and output requirements. Do not substitute these steps for those specifics.

## Escape hatches

Skip an optional investigation only when its supplied evidence is sufficient and state the reason. Never skip required verification, permission boundaries, or an explicit blocking gate.

## Expected output

Verified file:line matches grouped by definitions and consumers, plus the searched scope and unresolved alternatives.

The [execution reference](references/execution.md) defines detailed report fields and phase-specific contracts.


## Work requirements

Search scoped paths and source content for literal, symbol, or regex queries, then read relevant matches. Return verified file/line evidence and search limits; do not infer absence from incomplete search.
