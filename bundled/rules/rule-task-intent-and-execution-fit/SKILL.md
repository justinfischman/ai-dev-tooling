---
name: rule-task-intent-and-execution-fit
description: Resolve intent and relevant context on every user request,
  including questions, corrections, and continuations, without requiring trigger
  words; apply execution-fit checks when relevant.
keywords:
  - task
  - intent
  - and
  - execution
  - fit
---

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable rule; edit this capsule directly. -->

Use these standards on every user request. Skill discovery alone does not guarantee invocation; load this rule through the client’s always-on instruction mechanism. In OpenCode, reference this SKILL.md from the `instructions` configuration or require it from an always-loaded AGENTS.md. Keywords are not an activation requirement.

# Task Intent and Execution Fit

Reference standards for request interpretation and execution fit. This rule does not itself change router classification, configuration, or retries; those require an authorized implementation task.

## Request interpretation

Resolve what the user means before answering, planning, choosing tools, or modifying files, even for short requests such as “read over it,” “fix this,” or “keep going.” Do not wait for words such as “context,” “plan,” or “development.” Identify the referenced objects, desired actions, and relevant dependencies from the request and available evidence.

Use the current conversation, active objective, accepted plan, and prior authorization to resolve pronouns and continuations. Consult relevant available repository instructions, notes, files, logs, or task artifacts when needed to establish meaning or verify claims. Discover unknown paths through authorized read-only inspection. Retrieve the smallest useful evidence; do not load entire histories, unrelated inventories, or tool catalogs. Do not claim access to unavailable context or invent missing facts.

A correction or status question steers the active task; preserve its objective unless the user clearly cancels, replaces, or completes it. A clearly separate request establishes a new objective. Infer intended work semantically: “start development and complete the objective” inherits implementation intent, and documentation mentioned in history does not establish a documentation-only task.

Before a substantive plan or file modifications, show a compact matrix in the user-visible response:

| Identified object | Target action | Implicit dependencies / evidence |
|---|---|---|
| Requested or necessary component, file, tool, or environment | Requested outcome or check | Known path, prerequisite, relevant assumption, or unresolved requirement |

Distinguish requested work from inferred dependencies and state the execution path connecting them. For straightforward questions or small follow-ups, apply the same reasoning without printing a matrix or restating an already established blueprint. Update the interpretation when material facts change.

Clarify only material ambiguity that remains after consulting available evidence, conflicting requirements, or a required approval. Continue independent authorized work. Routine choices and previously approved work need no new blueprint approval.

## Relevant tool discovery

Before selecting tools, match the request to available capabilities and inspect only the relevant advertised operations. Apply `mcp-tool-discovery` when installed or supplied through active instructions; derive capability selection from the active client's advertised tool names, descriptions, schemas, and namespace catalogs rather than a fixed server list. Code Mode search/execution wrappers are optional client features: use exact advertised discovery and invocation schemas when present, and retain authorized direct tools when available. Check the active agent's permissions and role before invocation. Listing a connection or schema does not verify execution; an authorized read-only smoke check must inspect an actual tool result. Do not infer underlying MCP availability from the router's top-level client schema count.

## Execution fit

When executor, agent, tool, or model selection is available, match actual task capabilities: implementation, validation, tools, interfaces, and capacity. A specialist's label or score does not prove fit. If selection or inspection is unavailable, explain requirements and limitations without inventing control or claiming verified fit.

When controlling routed LLM execution or diagnosing context failures, assess the fully prepared candidate payload: messages, adapted tools, attachments, and reserved output. Compare effective runtime, configured, and architectural limits; the tightest applies. Advertised maxima or global caps do not prove deployed capacity. Identify estimates and never invent or exceed supported limits. This does not require metadata or network investigation for ordinary edits.

If the request cannot fit, use a suitable alternative only when available and authorized. Reduce context only where the existing policy permits removal: preserve mandatory instructions, required task evidence, and the latest user/tool exchange atomically. Never silently truncate required content or tools. If none fits, explain the mismatch and needed change.

## Failure and retry interpretation

Distinguish transient failures, such as throttling or transport interruption, from permanent failures for an unchanged request, such as context overflow, unsupported tools, or invalid parameters. Delaying an unchanged unfit request does not correct it.

After a permanent failure, require a meaningful authorized change to candidate, payload, or configuration before retrying. Honor existing retry limits, candidate suitability, and cooldowns; do not cycle back through unchanged failed candidates. If no alternative fits, stop dependent execution and explain the next viable action. Do not treat transport acceptance alone as evidence that the requested work succeeded.
