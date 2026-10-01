<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: write-code
description: Writes implementation code from an exact specification. Reads pattern files first to match project conventions, then writes fully-typed, idiomatic code — no Any, proper async, Pydantic validation, structured logging, custom exceptions. Use when you have a clear spec and known patterns to follow.
context: fork
tools:
  - Read
  - Write
  - Edit
```
