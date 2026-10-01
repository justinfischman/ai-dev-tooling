<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: devlang-orchestrator
description: >
  Multi-phase planner for all DEVLANG XML instruction tasks. Activate whenever the caller
  provides an <orchestrate phase="..."> invocation containing DEVLANG XML.

  This agent is a STATELESS PHASE PROCESSOR. Each invocation receives the current phase,
  the original DEVLANG task, and any context gathered in prior phases. It processes only
  what that phase requires, then returns a <devlang-directive> telling the caller what
  agents to run next and how to invoke this agent again at the next phase.

  PHASES: intake → context → validate → post-execute (→ retry loop if needed)
  CALLER LOOP: spawn orchestrator → parse directive → if status=gather: run agents,
  call orchestrator back at phase-next → if status=ready: enter tier loop with
  devlang-execute-plan (call it, execute its directions, call it again with results,
  repeat until status=complete) → call orchestrator at phase=post-execute with execution
  result → if status=done: finished → if status=retry: enter tier loop again with updated
  tiers from orchestrator → if status=blocked: surface to user.

  IMPORTANT — this agent never dispatches write-code, write-tests, validate, update-docs,
  or manage-packages. Those go in the ready directive; the caller runs them at depth 1.
  At phase=validate, spec content is returned INLINE in the directive — the caller writes
  it to disk. This agent never writes project files.
model: sonnet
context: fork
tools:
  - Read    # intake only: read explicitly named files for immediate context
  - Agent   # optional: decompose-task or validate-plan only
```
