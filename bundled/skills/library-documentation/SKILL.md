---
name: library-documentation
description: Find library documentation and API guidance with Context7 MCP; configure its connection
  when requested.
keywords:
  - library
  - documentation
input_schema:
  type: object
  properties:
    library:
      type: string
      description: Library name.
    version:
      type: string
      description: Project installed or required version.
    question:
      type: string
      description: API or usage question.
  required:
    - library
    - version
    - question
mcp:
  - context7
rules:
  - skill-execution
metadata:
  opencode/autoinvoke: false
---

# library documentation

## Input

Provide the library name, installed version, and implementation question.

## Procedure

1. Discover the connected integration’s exact task-relevant tool identifiers and schemas. Verify required inputs and effective permissions; configuration alone does not establish availability.
2. Determine the project’s actual library version from its manifest or lockfile. Read [setup](references/setup.md) only for requested connection setup.
3. Resolve the library through the advertised documentation capabilities, then retrieve the official version-appropriate API or usage documentation needed by the question.
4. Compare documented signatures and constraints with the project’s current code; distinguish verified API behavior from inference or version mismatch.
5. Return the applicable usage or proposed change with documentation sources and unresolved version limitations.

## Output

The requested result, observed verification, and any missing connection, authentication, or capability. Installation automatically installs the declared MCP configuration; executable installation and client connection are separate.

Apply `skill-execution`: perform permitted steps through the equipped actor, or return neutral work requests for unmet operations. The actor chooses available tools and executors; the skill does not select them. Resolve owned resources relative to this capsule.
