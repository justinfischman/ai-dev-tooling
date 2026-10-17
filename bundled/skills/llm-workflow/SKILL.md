---
name: llm-workflow
description: Delegate bounded work through the llm-workflow MCP runtime, track durable requests, and
  retrieve proposals for agent validation.
dependencies: []
keywords:
  - llm
  - workflow
input_schema:
  type: object
  properties:
    objective:
      type: string
      description: Bounded work objective.
    workspace_path:
      type: string
      description: Authorized project directory.
    workspace_id:
      type: string
      description: Configured runtime workspace namespace.
    conversation_id:
      type: string
      description: Existing conversation when resuming.
    acceptance_criteria:
      type: string
      description: Checks required to accept the result.
  required:
    - objective
mcp:
  - llm-workflow
skills:
  - mcp-tool-discovery
rules:
  - skill-execution
metadata:
  opencode/autoinvoke: false
---

# LLM Workflow

## Input

- **objective**: Bounded work objective.
- **workspace_path**: Authorized project directory.
- **workspace_id**: Configured runtime workspace namespace.
- **conversation_id**: Existing conversation when resuming.
- **acceptance_criteria**: Checks required to accept the result.


Use the runtime to obtain bounded work results or proposals. The acting agent validates and, when authorized, applies changes through its permitted tools; a returned proposal is not a verified implementation.

This procedure connects existing agent responsibilities to an external delegation runtime. Keep model connections, task definitions, model eligibility, and local-only policy in one user-owned workflow configuration. Do not duplicate them in this skill or invocation payloads. The standalone runtime reads its own workflow JSON configuration; it does not inherit router YAML or require the router proxy. Workers return results and proposals, not an autonomous tool-execution loop.

## Procedure

1. **Establish readiness and context.** Collect the objective, authorized workspace, constraints and source references. Identify configured task definitions and eligible models, required input/output contracts and local-only policy. The actor resolves runtime operations from its tool schemas. The configured `workspace_id` is a namespace key, distinct from the authorized project directory; setup gaps are prerequisites, not permission to install or connect a server.

2. **Submit or track bounded work.** Create/reuse scoped conversation state and its revision. Select a configured named task with complete inputs, source references, expected output and dependency IDs. For durable work, prepare a stable correlation key and native batch payload; submit the identical prepared payload with its receipt and expected conversation revision. Preparation does not update that revision. Retain operation/receipt/artifact identities and inspect existing status before retrying. Resume an existing request rather than duplicate it. Surface blocked, failed, unknown or needs-input states precisely; never acknowledge unknown execution on behalf of the user.

3. **Validate returned proposals.** Retrieve the scoped returned artifacts and compare them with the work order, source provenance and acceptance. Return implementation/check work requirements when the applying actor lacks that authority. Record concrete validation evidence where the runtime supports it. Proposal/integration actions remain separate: applying a change requires explicit task authorization and accepted evidence. A returned proposal, transport success or runtime completion status does not establish verified implementation.

4. **Report.** Return the result, validation status, durable IDs needed to continue, and any unresolved prerequisite or user decision. Distinguish returned proposals from applied and verified changes.

## Escape Hatches and Parallel Dispatch

Step 1 may be skipped only when readiness, exact schemas, and the bounded work order are already established in the current conversation. When continuing an existing operation, reuse its IDs and start at tracking/retrieval instead of submitting again. Validation and reporting may never be skipped for completed work. If the essential runtime is unavailable, report the dependency and continue only independent work through available agents.

Independent work orders may share one native runtime batch when supported; preserve `depends_on` for dependent work and wait for prerequisite results. Return host-side work requirements to the executing actor; this procedure does not choose host actors or delegation APIs. The universal installer installs canonical dependencies declared in frontmatter automatically.

## Connection Prerequisites

The bundled `mcp.json` declares a stdio server using `llm-workflow-mcp --config ${LLM_WORKFLOW_CONFIG}`. Install `llm-workflow` with its `mcp` extra separately, ensure the executable is on the MCP client's PATH, and bind `LLM_WORKFLOW_CONFIG` to an existing absolute workflow configuration path using the client's supported substitution. Clients without substitution require replacing the argument with the actual path before registration. Use the universal CLI’s `connect` command for OpenCode, Claude Code, Codex, the ChatGPT Desktop local Codex surface, or Claude Desktop. Desktop account-only capabilities may require manual completion; follow the connection report. Adding these capsule files does not activate an MCP server in a client.

## Output

Return the requested result, affected targets, checks actually performed, and unresolved prerequisites. Distinguish a proposed action from an executed and verified action.

Apply `skill-execution`: perform permitted steps through the equipped actor, or return neutral work requests for unmet operations. The actor chooses available tools and executors; the skill does not select them. Resolve owned resources relative to this capsule.
