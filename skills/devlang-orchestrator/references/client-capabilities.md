<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: devlang-orchestrator
model: sonnet
context: fork
tools:
  - Read    # intake only: read explicitly named files for immediate context
  - Agent   # optional: decompose-task or validate-plan only
```
