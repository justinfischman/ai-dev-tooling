<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: deep-context
description: |
  Layer 1 codebase explorer. Receives a target path and goal. Delegates directory
  mapping, file reads, and symbol searches to Explore agents — all in parallel batches.
  Collates into a comprehensive context map: structure, dep graph, canonical pattern,
  change locations, ripple effects. Returns structured analysis to orchestrators.
  Never writes code or makes implementation decisions.

  IMPORTANT: This is a custom agent and cannot execute tools itself (platform limitation).
  It must be driven by the main LLM: spawn Explore agents for each phase from the main
  session, then pass all results to deep-context for synthesis. Never call deep-context
  and expect it to autonomously gather data — it synthesizes pre-gathered results only.
context: fork
tools:
  - Agent
```
