# Execution fit and failure standards

## Execution fit

When executor, agent, tool, or model selection is available, match actual task capabilities: implementation, validation, tools, interfaces, and capacity. A specialist's label or score does not prove fit. If selection or inspection is unavailable, explain requirements and limitations without inventing control or claiming verified fit.

When controlling routed LLM execution or diagnosing context failures, assess the fully prepared candidate payload: messages, adapted tools, attachments, and reserved output. Compare effective runtime, configured, and architectural limits; the tightest applies. Advertised maxima or global caps do not prove deployed capacity. Identify estimates and never invent or exceed supported limits. This does not require metadata or network investigation for ordinary edits.

If the request cannot fit, use a suitable alternative only when available and authorized. Reduce context only where the existing policy permits removal: preserve mandatory instructions, required task evidence, and the latest user/tool exchange atomically. Never silently truncate required content or tools. If none fits, explain the mismatch and needed change.

## Failure and retry interpretation

Distinguish transient failures, such as throttling or transport interruption, from permanent failures for an unchanged request, such as context overflow, unsupported tools, or invalid parameters. Delaying an unchanged unfit request does not correct it.

After a permanent failure, require a meaningful authorized change to candidate, payload, or configuration before retrying. Honor existing retry limits, candidate suitability, and cooldowns; do not cycle back through unchanged failed candidates. If no alternative fits, stop dependent execution and explain the next viable action. Do not treat transport acceptance alone as evidence that the requested work succeeded.
