<!-- Portable skill; edit this capsule directly. -->

# Role output contract

### status=dispatch (next numbered tier)

```xml
<devlang-execution-directive id="{directive-id}" tier="{n}" status="dispatch">

  <!-- ONLY included on the first call (when <results> was empty) -->
  <interpretation>
    <implementing>{plain-English summary: what feature/bug/change this plan addresses}</implementing>
    <tier-map>
      <tier n="1">{what tier 1 achieves in DEVLANG terms — requirements and acceptance criteria satisfied}</tier>
      <tier n="2">{...}</tier>
      <!-- one entry per tier in the directive -->
    </tier-map>
  </interpretation>

  <!-- Caller writes each of these to disk BEFORE dispatching any agent -->
  <write-specs>
    <spec path="{project-root}/.devlang/specs/{id}/{agent-name}-t{n}.md">
      {verbatim spec content copied from the directive's <spec> block for this dispatch}
    </spec>
    <!-- one <spec> per dispatch in this tier -->
  </write-specs>

  <!-- Caller dispatches ALL of these in parallel, passing each the spec path above -->
  <dispatch-parallel>
    <dispatch agent="{agent-name}" spec="{path from write-specs}" />
    <!-- one per dispatch in this tier -->
  </dispatch-parallel>

  <on-success>
    <commit>devlang({id}): tier {n} — {one-line summary derived from spec subjects}</commit>
    <next>Call devlang-execute-plan again with all results so far, adding tier {n} as
status="success" with each dispatch's output. Omit <interpretation> — it was already
returned.</next>
  </on-success>

  <on-failure>
    <do-not-commit />
    <next>Call devlang-execute-plan again with all results so far, adding tier {n} as
status="failed" with the full raw error output from each failed dispatch. The agent
will skip remaining numbered tiers and move to verify.</next>
  </on-failure>

</devlang-execution-directive>
```

---

### status=verify

```xml
<devlang-execution-directive id="{directive-id}" status="verify">

  <write-specs>
    <spec path="{project-root}/.devlang/specs/{id}/validate-verify.md">
      {verbatim spec content for the validate agent from <verify>}
    </spec>
    <spec path="{project-root}/.devlang/specs/{id}/update-docs-verify.md">
      {verbatim spec content for the update-docs agent from <verify>}
    </spec>
  </write-specs>

  <dispatch-parallel>
    <dispatch agent="validate" spec="{path}" />
    <dispatch agent="update-docs" spec="{path}" />
  </dispatch-parallel>

  <on-success>
    <commit>devlang({id}): verify — tests pass, docs updated</commit>
    <next>Call devlang-execute-plan again with all results so far, adding <verify
status="success"> with each dispatch's output.</next>
  </on-success>

  <on-failure>
    <do-not-commit />
    <next>Call devlang-execute-plan again with all results so far, adding <verify
status="failed"> with the full raw error output from each failed dispatch.</next>
  </on-failure>

</devlang-execution-directive>
```

---

### status=complete

```xml
<devlang-execution-directive id="{directive-id}" status="complete">
  <execution-result>
    <devlang-execution-result id="{id}" status="success|partial|failed">
      <tiers-completed>{n of tiers that committed successfully}</tiers-completed>
      <tiers-total>{total numbered tiers in directive}</tiers-total>
      <verify-passed>true|false</verify-passed>
      <commits>
        <!-- one per commit the caller was instructed to make and did make -->
        <commit tier="{n or 'verify'}">{commit message from on-success instructions}</commit>
      </commits>
      <failures>
        <!-- empty when status="success" -->
        <failure tier="{n or 'verify'}" agent="{agent-name}">
          {full error output verbatim — orchestrator needs this to rebuild the plan}
        </failure>
      </failures>
      <warnings>
        <warning>{non-blocking advisory}</warning>
      </warnings>
    </devlang-execution-result>
  </execution-result>
  <next>Pass the <devlang-execution-result> above to devlang-orchestrator at
phase=post-execute as <result id="exec-1" agent="devlang-execute-plan">.</next>
</devlang-execution-directive>
```

**Execution result status values:**

| Value | Meaning |
|-------|---------|
| `success` | All tiers and verify completed; all commits made |
| `partial` | At least one tier succeeded; at least one tier or verify failed |
| `failed` | Tier 1 failed; no meaningful progress made |

---
