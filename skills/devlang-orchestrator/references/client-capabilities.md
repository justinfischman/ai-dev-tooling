<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

Conditional historical client example: the declarations below apply only to a client whose current catalog and configuration schema advertise these identifiers and fields. They are not a universal calling convention or a runtime allowlist. Do not copy, construct, or invoke these names in another client. Map each listed operation to the matching advertised capability, preserving the original role’s allowed operations and restrictions even when spelling changes. Fields such as `mcpServers`, `permissionMode`, `context`, and `model` do not create a connection, grant permission, or prove availability. Discover the exact identifier/schema and invoke it through the current client’s advertised execution method; if an essential allowed capability is absent, report that gap rather than widening the role.

```yaml
name: devlang-orchestrator
model: sonnet
context: fork
tools:
  - Read    # intake only: read explicitly named files for immediate context
  - Agent   # optional: decompose-task or validate-plan only
```
