<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: project-advisor-generator
description: Analyzes any project from scratch — its structure, dependencies, patterns, modules, conventions, and architecture — then generates a project-specific advisor agent and tailored rules (CLAUDE.md, .cursorrules, etc.) that know the codebase inside-out. Use when onboarding a new project, bootstrapping AI developer tooling, or when the user says "create an advisor for this project", "set up tooling for this repo", or "generate project rules".
context: fork
tools:
  - Read
  - Bash
  - Write
  - Agent
```
