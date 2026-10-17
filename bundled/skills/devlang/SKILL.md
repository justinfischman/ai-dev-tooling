---
name: devlang
description: Read and write lightweight Devlang requests; look up only unclear tags and properties
  from the current XSD.
keywords:
  - devlang
  - project requests
  - coding requests
input_schema:
  type: object
  properties:
    request:
      type: string
      description: Devlang request to interpret or ordinary text to organize.
    schema:
      type: string
      description: Optional local XSD path.
  required:
    - request
mcp:
  - devlang
rules:
  - skill-execution
metadata:
  opencode/autoinvoke: false
---

# Devlang

## Input

A Devlang request, or ordinary text to organize into Devlang. Optionally supply a local XSD path.

## Procedure

1. Read the request as ordinary language organized by tags. Prose and Markdown carry intent; tags label topics or important details. Sections and properties are optional. Use a project or task root with usually two levels and at most three. Prefer bullets over repeated tags. Do not invent missing facts or hidden defaults.
2. Use clear labels directly. When meaning or structure is uncertain, request a targeted definition lookup with the uncertain `tags` and `properties` in one batch; the actor selects its permitted lookup operation. Supply `schema` only to override the configured source. Do not load the full XSD, spec, or catalog into context by default.
3. When permitted connected lookup is unavailable, the owned `scripts/describe_devlang.py` helper offers the same targeted result. Its CLI accepts `--tags`, `--properties`, and optional `--schema`; an equipped actor chooses whether it can run that helper, or returns a lookup work request. Both lookup routes use `DEVLANG_SCHEMA_PATH` or otherwise `~/.devlang/schema/devlang.xsd`.
4. Interpret or author the request using the returned definitions. Unknown tags are custom labels but fail editor validation; use `<detail name="custom-label">...</detail>` inside a topic for valid XML. Custom properties are allowed. Report lookup failures without inventing definitions.

## Output

The interpreted request or authored Devlang, with only relevant definitions and unresolved questions. Installation adds inert MCP configuration; the client must start the server. It requires `uv` and Python 3.10+; first launch resolves the pinned SDK. The XSD remains maintained in the Devlang project.

Apply `skill-execution`: perform permitted steps through the equipped actor, or return neutral work requests for unmet operations. The actor chooses available tools and executors; the skill does not select them. Resolve owned resources relative to this capsule.
