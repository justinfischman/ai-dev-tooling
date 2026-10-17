---
name: linear-issue-tracking
description: Manage Linear issues through MCP; configure its connection when requested.
keywords:
  - linear
  - issue
  - tracking
input_schema:
  type: object
  properties:
    workspace:
      type: string
      description: Workspace or team.
    operation:
      type: string
      description: Requested issue operation.
    issue:
      type: string
      description: Issue identity or creation fields.
  required:
    - workspace
mcp:
  - linear
rules:
  - skill-execution
metadata:
  opencode/autoinvoke: false
---

# linear issue tracking

## Input

Provide the workspace or team, issue identity, and requested change.

## Procedure

1. Discover the connected integration’s exact task-relevant tool identifiers and schemas. Verify required inputs and effective permissions; configuration alone does not establish availability.
2. Identify the target workspace/team and operation; use [setup](references/setup.md) only for requested connection setup.
3. Read the current issue and relevant project, status, or assignment metadata before changing it.
4. Execute the authorized issue operation with IDs and fields accepted by the advertised API; preserve unrelated fields and avoid inventing status names.
5. Read back the issue and report its URL, actual changes, and remaining blockers.

## Output

The requested result, observed verification, and any missing connection, authentication, or capability. Installation automatically installs the declared MCP configuration; executable installation and client connection are separate.

Apply `skill-execution`: perform permitted steps through the equipped actor, or return neutral work requests for unmet operations. The actor chooses available tools and executors; the skill does not select them. Resolve owned resources relative to this capsule.
