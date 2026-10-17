---
name: code-review
description: Inspect a scoped change and produce actionable source-backed findings.
keywords:
  - review
  - quality
  - security
dependencies:
  - review-python-file
  - review-react-component
input_schema:
  type: object
  properties:
    target:
      type: string
      description: File, directory, diff, or branch to review.
    focus:
      type: string
      description: Review focus and intended behavior.
  required:
    - target
skills:
  - review-python-file
  - review-react-component
  - review-security
  - review-architecture
  - review-performance
  - review-requirements
rules:
  - skill-execution
metadata:
  opencode/autoinvoke: false
---

# Review a code change

## Input

Provide the task and target scope with acceptance criteria and constraints.

## Procedure

1. Identify the files, diff or branch, intended behavior, and review focus. Establish the changed surface and inspect surrounding consumers and tests.
2. Group files using [file categories](templates/file-categories.md). Apply `review-python-file` or `review-react-component` where relevant and [focus criteria](references/focus-presets.md) to the requested scope.
3. Trace changed behavior through inputs, validation, state changes, failures, and consumers. Apply the relevant security, architecture, performance and requirements review skills. When a separate review is needed or the current actor cannot perform it, return scoped review requests with the required skills, operations and evidence; independent reviews may be parallel-ready. The executing actor chooses available reviewers.
4. Validate each suspected issue against source evidence or a reproducible check. Remove speculative and duplicate findings; distinguish blocking defects from suggestions.
5. Fill [the review report](templates/review-report.md) with severity, location, concrete failure, and proposed correction. Perform remediation only when included in the request, then recheck affected behavior.

## Output

Prioritized findings with file or symbol evidence, coverage and verification limits. Review is read-only unless remediation is authorized.

Apply `skill-execution`: perform permitted steps through the equipped actor, or return neutral work requests for unmet operations. The actor chooses available tools and executors; the skill does not select them. Resolve owned resources relative to this capsule.
