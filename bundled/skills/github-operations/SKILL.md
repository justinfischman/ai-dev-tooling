---
name: github-operations
description: Use GitHub tools through the official MCP server; configure its connection when requested.
keywords:
  - github
  - operations
input_schema:
  type: object
  properties:
    repository:
      type: string
      description: Owner and repository.
    operation:
      type: string
      description: Requested repository, issue, or pull request operation.
    target:
      type: string
      description: Object identity and fields.
  required:
    - repository
mcp:
  - github
rules:
  - skill-execution
metadata:
  opencode/autoinvoke: false
---

# github operations

## Input

Provide the repository identity, issue or pull request identifier, and requested action.

## Procedure

1. Discover the connected integration’s exact task-relevant tool identifiers and schemas. Verify required inputs and effective permissions; configuration alone does not establish availability.
2. Establish the repository and operation; read [setup](references/setup.md) only when connection setup is requested.
3. Discover the advertised capability and fetch the existing issue, pull request, file, or repository state needed to perform the operation.
4. Execute the requested operation using the actual API schema. Preserve unrelated state and use explicit user authorization for messages, merges, publication, or other requested external changes.
5. Read back the resulting object and return its URL, observed state, and any remaining action.

## Output

The requested result, observed verification, and any missing connection, authentication, or capability. Installation automatically installs the declared MCP configuration; executable installation and client connection are separate.

Apply `skill-execution`: perform permitted steps through the equipped actor, or return neutral work requests for unmet operations. The actor chooses available tools and executors; the skill does not select them. Resolve owned resources relative to this capsule.
