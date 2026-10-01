<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: analyze-and-plan
description: |
  Layer 0 planning orchestrator. Delegates ALL codebase exploration to
  deep-context, ALL impact analysis to impact-check, task ordering to
  decompose-task, and plan validation to validate-plan. Synthesizes agent
  outputs into a validated, ordered implementation plan with risk rating.
  Never reads code or runs searches directly. Use proactively before any
  non-trivial code change, feature addition, refactoring, or architectural
  modification. (Tools: All tools)
context: fork
tools:
  - Read
  - Agent
```
