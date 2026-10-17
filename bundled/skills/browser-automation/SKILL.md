---
name: browser-automation
description: Automate browser tasks through Playwright MCP; configure its connection when requested.
keywords:
  - browser
  - automation
input_schema:
  type: object
  properties:
    url:
      type: string
      description: Target URL.
    actions:
      type: string
      description: Ordered browser actions and their authorization.
    success_criteria:
      type: string
      description: Observable successful result.
  required:
    - url
mcp:
  - playwright
rules:
  - skill-execution
metadata:
  opencode/autoinvoke: false
---

# browser automation

## Input

Provide the URL, requested browser actions, success criteria, and permitted account.

## Procedure

1. Discover the connected integration’s exact task-relevant tool identifiers and schemas. Verify required inputs and effective permissions; configuration alone does not establish availability.
2. Read [setup](references/setup.md) only when connection setup is requested. Establish the target browser and inspect its current page before interaction.
3. Navigate to the requested URL and inspect the page through the advertised browser state or locator capabilities. Select elements from observed page evidence.
4. Perform the requested sequence of interactions with supported tool arguments, respecting account and submission authorization. Reinspect state after navigation or changes.
5. Check the visible result against success criteria and report the outcome, unresolved page conditions, and relevant evidence.

## Output

The requested result, observed verification, and any missing connection, authentication, or capability. Installation automatically installs the declared MCP configuration; executable installation and client connection are separate.

Apply `skill-execution`: perform permitted steps through the equipped actor, or return neutral work requests for unmet operations. The actor chooses available tools and executors; the skill does not select them. Resolve owned resources relative to this capsule.
