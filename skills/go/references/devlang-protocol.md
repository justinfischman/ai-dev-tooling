<!-- Portable skill; edit this capsule directly. -->

# → `devlang-orchestrator` agent (multi-phase loop)

The orchestrator is a **stateless phase processor**. You drive a loop — invoke it,
read the directive, act on it, invoke it again at the next phase. Here is the full loop:

---

#### Step 1 — Launch at phase=intake

Wrap the DEVLANG XML in an `<orchestrate>` envelope and spawn the orchestrator:

```xml
<orchestrate phase="intake">
  <task>
    <!-- paste the full original DEVLANG XML here, verbatim -->
  </task>
</orchestrate>
```

---

#### Step 2 — Parse the returned `<devlang-directive>`

The orchestrator always returns a `<devlang-directive>`. Read the `status` attribute:

| status | What to do |
|---|---|
| `gather` | Run the gather agents, then call orchestrator back (Step 3) |
| `ready` | Execute the tiers (Step 4) |
| `blocked` | Surface every `<violation>` to the user. Stop. |
| `conflict` | Surface every `<conflict>` to the user. Stop. |

---

#### Step 3 — Execute a gather directive (loop back to Step 2)

When `status="gather"`:

1. Read `phase-next` from the directive — this is the phase for the next orchestrator call.
2. Read the `id` attribute — carry this forward in every subsequent call.
3. For each `<call id="..." agent="...">` inside `<gather>`:
   - Use the call's text content as the agent prompt.
   - Dispatch independent calls through the current client’s advertised concurrency mechanism when supported; otherwise dispatch sequentially and report the limitation.
4. Collect all results.
5. Read `<understand>` — use it to know which parts of each result to summarize/extract.
6. Build the next invocation and spawn the orchestrator again:

```xml
<orchestrate phase="{phase-next}" id="{id}">
  <task><!-- original DEVLANG XML, unchanged --></task>
  <context>
    <result id="scan-rco-keys"  agent="search-code">...result text...</result>
    <result id="read-source"    agent="read-files">...result text...</result>
  </context>
</orchestrate>
```

7. Go back to Step 2 with the new directive.

---

#### Step 4 — Execute a ready directive

When `status="ready"`:

For each `<tier n="...">` in ascending `n` order:
1. For each `<dispatch agent="...">` in the tier: extract the text content of its `<spec>` child element — that is the complete, self-contained agent prompt. Do not read a file; the spec is inline in the directive.
2. Send all agents in the tier through the advertised parallel delegation mechanism when supported, each receiving its extracted `<spec>` content as the prompt.
3. Wait for all results, then move to the next tier.

Agent routing:
| `agent` value | Agent type |
|---|---|
| `write-code` | `write-code` |
| `write-tests` | `write-tests` |
| `manage-packages` | `manage-packages` |
| `update-docs` | `update-docs` |
| `validate` | `validate` |

After all tiers: dispatch all `<dispatch>` inside `<verify>` in parallel, same way.
