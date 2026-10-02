<!-- Portable skill; edit this capsule directly. -->

# Step 8 — Drive the orchestrator loop

The orchestrator is a stateless phase processor. You drive a back-and-forth loop.

**Initial call (from Step 7):**

Wrap the DEVLANG XML and spawn the orchestrator at `phase="intake"`:
```xml
<orchestrate phase="intake">
  <task><!-- approved DEVLANG XML --></task>
</orchestrate>
```

**On each returned `<devlang-directive>`, check `status`:**

- **`blocked`** → surface every `<violation>` to the user. Stop.
- **`conflict`** → surface every `<conflict>` to the user. Stop.
- **`gather`** →
  1. Read `phase-next` and `id` from the directive.
  2. Dispatch all `<call>` agents in `<gather>` **in parallel** (call content = agent prompt).
  3. Read `<understand>` to know what to extract from results.
  4. Re-invoke orchestrator with results:
     ```xml
     <orchestrate phase="{phase-next}" id="{id}">
       <task><!-- original DEVLANG, unchanged --></task>
       <context>
         <result id="..." agent="...">...result...</result>
       </context>
     </orchestrate>
     ```
  5. Repeat from the top with the new directive.
- **`ready`** →
  1. For each `<tier n="...">` (ascending): for each `<dispatch>` extract the text content of its `<spec>` child element as the agent prompt (specs are inline in the directive — no file to read), dispatch all agents in the tier **in parallel**, wait for all before the next tier.
  2. After all tiers: dispatch all `<dispatch>` inside `<verify>` in parallel the same way.
