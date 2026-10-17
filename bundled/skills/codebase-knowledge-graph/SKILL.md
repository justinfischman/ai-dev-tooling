---
name: codebase-knowledge-graph
description: Inspect code structure and dependencies with Codebase Memory MCP; configure its
  connection when requested.
keywords:
  - codebase
  - knowledge
  - graph
input_schema:
  type: object
  properties:
    repository_path:
      type: string
      description: Indexed repository root.
    question:
      type: string
      description: Structural question to investigate.
  required:
    - repository_path
mcp:
  - codebase-memory-mcp
rules:
  - skill-execution
metadata:
  opencode/autoinvoke: false
---

# codebase knowledge graph

## Input

Provide the repository path and structural question.

## Procedure

1. Discover the connected integration’s exact task-relevant tool identifiers and schemas. Verify required inputs and effective permissions; configuration alone does not establish availability.
2. Read [setup](references/setup.md) only for requested setup; select the indexed project and check index coverage and freshness.
3. Search for the target symbols or files, then inspect their definitions and the caller, callee, or dependency relationships needed by the question.
4. Paginate relevant results until the required bounded scope is covered. Verify significant claims against source snippets; use source search for missing or stale graph coverage.
5. Report structural findings with source paths, symbols, graph evidence, and explicit coverage gaps.

## Output

The requested result, observed verification, and any missing connection, authentication, or capability. Installation automatically installs the declared MCP configuration; executable installation and client connection are separate.

Apply `skill-execution`: perform permitted steps through the equipped actor, or return neutral work requests for unmet operations. The actor chooses available tools and executors; the skill does not select them. Resolve owned resources relative to this capsule.
