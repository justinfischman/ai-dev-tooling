---
name: mcp-tool-discovery
description: Discover relevant client MCP capabilities, including optional Code Mode wrappers,
  preserve agent permissions, and verify actual read-only tool execution.
keywords:
  - mcp
  - tool
  - discovery
input_schema:
  type: object
  properties:
    operation:
      type: string
      description: Task-relevant required operation.
    target:
      type: string
      description: Explicit task target.
    agent_permissions:
      type: string
      description: Effective restrictions when relevant.
  required:
    - operation
rules:
  - skill-execution
metadata:
  opencode/autoinvoke: false
---

# Relevant tool discovery

## Input

- **operation**: Task-relevant required operation.
- **target**: Explicit task target.
- **agent_permissions**: Effective restrictions when relevant.


Apply these reference standards when a task needs connected tools. They do not register servers, grant permissions, or override a workflow role. Load this skill through the client's always-on instructions when discovery must apply without trigger words.

## Task-driven runtime discovery

Identify the user's intended action, target, and required evidence first. Match those needs against the tool names, descriptions, input schemas, and namespace catalogs advertised by the active client. Derive capability selection from that live evidence; do not maintain a fixed server-role map, a list of expected tools, or an expected inventory count. New connections and renamed operations must be usable without changing this skill.

When the client offers on-demand discovery, use its actual advertised interface to search for the task's required operation or evidence. Inspect only the matching candidates and their schemas. Search by the user's intent and relevant target, refine when results are insufficient, and use any continuation or namespace inspection only as documented. Do not enumerate all connected servers or load unrelated tool catalogs. If a relevant direct tool is already advertised, no additional catalog scan is required.

Configuration and connection labels may help locate a namespace but do not prove a callable operation, authentication, or permission. Do not infer underlying MCP availability from the number of top-level client schemas. Discovery results identify available operations; select using their advertised descriptions and contracts rather than assumptions about the server name.

## Calling convention and permission checks

1. Inspect the active tool catalog or its advertised discovery mechanism. Find the exact operation identifier, input schema, and return contract needed for the task. Never invent tool names, normalize punctuation, or construct a namespace from a server name.
2. If the client advertises Code Mode or another execution wrapper, follow its documented discovery/search operation and invoke the discovered operation through the documented wrapper. Names such as `search` and `execute` are hints only; do not assume they exist, share signatures, or expose MCP exclusively. A wrapper can make many operations available behind one top-level schema.
3. When direct tools are advertised, use their exact identifiers and schemas. Preserve native file, shell, browser, and other direct options when authorized and appropriate. Do not require a wrapper in clients that expose direct tools or use a wrapper to bypass a restricted direct tool.
4. Check the active agent's effective permissions, tool allow/deny rules, repository scope, and read-only/delegation boundaries. Availability does not grant permission. A discovery helper may search and describe operations without gaining permission to run them. Delegate execution only through an advertised, authorized agent mechanism; if the capability is essential but unavailable, report the specific gap and continue independent work.

## Verification and evidence

For an authorized connection smoke check, select one harmless read-only operation with an explicit task-relevant target. Invoke it using the actual advertised schema and inspect the returned result. Record the client, selected agent, discovered operation, whether direct or wrapped, permission outcome, and success/failure evidence without credentials or private result content. A dry run, listed server, search result, generated prompt, or HTTP 200 alone does not establish successful MCP execution. Missing target inputs, authentication, transport, or agent permissions are distinct failures; do not guess arguments or broaden permissions to hide them.

Repeat the same bounded check after changing instructions or client registration. Compare actual calls and outcomes, not an expected tool count. Report which connection was verified and which remain untested. Tool execution belongs to the client; a routing proxy forwards caller schemas and tool-call instructions and does not discover or execute the client's MCP tools.

## Output

Return the requested result, affected targets, checks actually performed, and unresolved prerequisites. Distinguish a proposed action from an executed and verified action.

Apply `skill-execution`: perform permitted steps through the equipped actor, or return neutral work requests for unmet operations. The actor chooses available tools and executors; the skill does not select them. Resolve owned resources relative to this capsule.
