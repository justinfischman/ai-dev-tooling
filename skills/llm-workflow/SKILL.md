---
name: llm-workflow
description: Delegate bounded work through the llm-workflow MCP runtime, track durable requests, and retrieve proposals for agent validation.
dependencies: ["general-purpose", "validate"]
---

# LLM Workflow

**Never read, write, edit files, or run shell commands directly. Dispatch agents for all filesystem I/O and implementation.** Runtime MCP calls below delegate work or retrieve runtime records; they do not authorize applying a proposal.

This procedure connects existing agent responsibilities to an external delegation runtime. Keep model connections, task definitions, model eligibility, and local-only policy in one user-owned workflow configuration. Do not duplicate them in this skill or invocation payloads. This runtime does not inherit the router's `config.yaml`; the router's `specialist-tasks` server is a separate connection. Workers return results and proposals, not an autonomous tool-execution loop.

## Procedure

1. **Dispatch `general-purpose` for readiness and context.** Give it the user's objective, authorized workspace, constraints, and existing context. It returns a bounded work order, selected source references, and runtime readiness. Discover the connected server's exact advertised identifiers and schemas before calling tools; client prefixes vary. The current server exposes `schemas_discover`, `tasks_list`, `tasks_run`, `tasks_artifact`, `conversations_create`, and `requests_prepare`, `requests_submit`, `requests_status`, `requests_resume`, `requests_cancel`. Operation names inside schema discovery use dots, such as `tasks.run`. Follow current schemas, including workspace/conversation scope and pagination. Installation alone does not establish a connected server. If setup is needed, this agent inspects the bundled `mcp.json` and reports the missing prerequisite; do not install dependencies or register servers implicitly.

2. **Dispatch the runtime worker.** Use the advertised `tasks_run` operation for a synchronous batch of named tasks discovered with `tasks_list`. Supply the actual inputs, explicit workspace and selected file references; preserve dependency IDs. Return compact task reports and artifact IDs. For durable work, create or reuse the authorized conversation, prepare the request with a stable correlation key, then submit the unchanged payload with its returned receipt and revision. Retain operation IDs, receipts, revisions, and artifact IDs. Query `requests_status` when tracking an existing request; resume using the advertised schema rather than submitting a duplicate. A transport success or `proposed` state is not validated completion. Surface `blocked`, `failed`, `unknown`, or `needs_input` results with the action needed; do not blindly retry unknown execution or acknowledge it on the user's behalf.

3. **Dispatch `validate` for acceptance.** Retrieve returned artifacts through the advertised `tasks_artifact` operation and give them, the work order, and source provenance to `validate`. It returns acceptance evidence or specific remaining work. Any required implementation or concrete checks belong to an agent with suitable tools. When durable validation applies, record its evidence through the advertised `validation_record` schema. `integration_propose` and `integration_apply` are separate runtime capabilities: use them only for implementation already authorized by the user and supported by the validating agent's result; this skill grants no additional authorization.

4. **Report.** Return the result, validation status, durable IDs needed to continue, and any unresolved prerequisite or user decision. Distinguish returned proposals from applied and verified changes.

## Escape Hatches and Parallel Dispatch

Step 1 may be skipped only when readiness, exact schemas, and the bounded work order are already established in the current conversation. When continuing an existing operation, reuse its IDs and start at tracking/retrieval instead of submitting again. Validation and reporting may never be skipped for completed work. If the essential runtime is unavailable, report the dependency and continue only independent work through available agents.

Independent work orders may share one runtime batch when supported; dependent work waits for prerequisite results. Use only the client's advertised delegation mechanism for host agents. The named responsibilities refer to the canonical skills in `dependencies`; missing skills require explicit Skills CLI selection, not implicit installation.

## Connection Prerequisites

The bundled `mcp.json` declares a stdio server using `llm-workflow-mcp --config ${LLM_WORKFLOW_CONFIG}`. Install `llm-workflow` with its `mcp` extra separately, ensure the executable is on the MCP client's PATH, and bind `LLM_WORKFLOW_CONFIG` to an existing absolute workflow configuration path using the client's supported substitution. Clients without substitution require replacing the argument with the actual path before registration. Codex uses `config.toml` MCP registration; this repository's JSON MCP installer currently supports Claude Code, Cursor, Gemini CLI, and OpenCode, not Codex. Adding these capsule files does not activate an MCP server in a client.
