# Plan: Fix Multi-Agent Orchestration Failures

## Context

Session `e462dc66` ran the full DEVLANG pipeline and every single one of its 14 spawned subagents produced **zero real tool calls**. Every JSONL is `1 user + 1 assistant`, `content[].type == "text"` only. Agents that should run Bash commands generated markdown code blocks showing what a command *would* look like. Agents that should read files invented `list_directory` calls and fabricated directory listings. The orchestrator generated `<invoke name="Write">` XML in text — files never landed. Everything downstream built on hallucinated outputs.

The main LLM (same model, same session) made 57 real tool calls — so this is not a model incapacity issue. It's an agent-definition issue: the agent system prompts are structured in a way that triggers completion-mode behavior (the model fills in the template) instead of tool-invocation behavior.

---

## Root Cause

The `## Steps` sections and `## Output` format templates in the agent definitions show the model exactly what a response *should look like* — including example commands and formatted output. Instead of running the commands, the model treats those sections as a template and completes it directly from training knowledge, bypassing tool execution entirely.

The `search-code` agent says "Your only job is to run search commands and return exactly what they produced" — but it doesn't say "You MUST call Bash before writing anything." The model satisfies the letter of the instruction by generating correctly-formatted output without executing a command.

Additionally: the `devlang-orchestrator` at `phase=validate` has detailed steps that end with "Write all spec files to `/tmp/devlang-{id}/`." The model generates those Write calls as `<function_calls>` XML inside its text — same completion-mode failure pattern.

---

## Affected Agents

### Group A — Tool-execution agents (confirmed failing): 3 files
These agents must run Bash or Read and return real results. They're generating fabricated outputs instead.

| Agent | File | Tool | Failure |
|---|---|---|---|
| `search-code` | `search-code.md` | `bash` | Generates fake `find`/`grep` code blocks with fabricated file listings |
| `list-structure` | `list-structure.md` | `bash` | Same — generates fake `find`/`du` output |
| `read-files` | `read-files.md` | `read` | Invents `list_directory` tool; generates fake file contents |

### Group B — Orchestrator write agent (confirmed failing): 1 file
The agent's Write calls are emitted as `<invoke>` XML in text. Spec files never land on disk.

| Agent | File | Failure |
|---|---|---|
| `devlang-orchestrator` | `devlang-orchestrator.md` | Generates Write calls as text XML; also needs inline-spec redesign |

### Group C — Cascade-affected orchestrators: not broken themselves, but depend on Group A
These agents spawn Group A agents. Once Group A is fixed, these should work. No changes needed unless testing reveals otherwise.

| Agent | File | How it depends on Group A |
|---|---|---|
| `deep-context` | `deep-context.md` | Spawns `list-structure`, `read-files`, `search-code` |
| `analyze-and-plan` | `analyze-and-plan.md` | Spawns `deep-context` |
| `impact-check` | `impact-check.md` | Spawns `deep-context`, `search-code` |
| `map-impact` | `map-impact.md` | Spawns `trace-dependencies`, `search-code` |
| `answer-question` | `answer-question.md` | Spawns specialist agents |

### Group D — Analysis-only agents: working correctly
These receive code in their prompts and return text analysis. Their text-only responses ARE the correct behavior — they don't need to execute tools to do their job.

`devlang-business`, `devlang-security`, `devlang-qa`, `devlang-standards`, `devlang-architecture`, `devlang-bug`, `devlang-performance`, `devlang-task`, `decompose-task`, `validate-plan`

### Group E — Execution agents: not confirmed broken, verify post-fix
Not spawned in the failing session. May work if multi-tool + multi-step agents handle it better. Verify after Group A fix.

`write-code`, `write-tests`, `update-docs`, `validate`, `manage-packages`, `trace-dependencies`, `extract-patterns`, `execute-plan`, `change-audit`, `veracode-compliance`, `project-advisor-generator`

### Memory file: 1 file
`feedback_rules.md` has a wrong SendMessage rule that caused the main LLM to try resuming dead agent IDs.

---

## Changes

### Change 1: `~/.claude/agents/search-code.md`

**Problem**: The `## Steps` section shows the exact `grep` command to run, and `## Output` shows the exact format to return. Model treats them as a completion template.

**Fix**: Add a `## CRITICAL — TOOL USE REQUIRED` block at the very top of the agent body (before anything else). Strip the example commands from Steps — replace them with plain English descriptions. Do NOT show the command syntax.

New top section (insert after the `---` separator following the frontmatter):
```
## CRITICAL — EXECUTE BASH FIRST

Your FIRST action MUST be a real Bash tool call. Do not write any text before calling Bash. Do not describe what you are about to do. Do not show what the command looks like. CALL IT.

If you have written text without first calling Bash, you have hallucinated. Stop. Call Bash now.
```

Change `## Steps` from showing `grep -rn ...` command syntax to:
```
## Steps

1. Run an appropriate grep or find command via Bash. Scope to the given directory and file types.
2. If grep returns nothing and the pattern looks like a filename, run a find command.
3. Cap at 100 matches. If more exist, note the total and show the first 100.
4. Report what Bash returned, verbatim.
```

### Change 2: `~/.claude/agents/list-structure.md`

Same fix as search-code. Add the `CRITICAL — EXECUTE BASH FIRST` block at top. Replace `## Steps` command examples with plain English descriptions (no `find {root} -maxdepth {depth} ...` syntax shown).

### Change 3: `~/.claude/agents/read-files.md`

**Problem**: The "Verbatim Extraction Procedure" section describes reading in steps ("scan first/last 20 lines first") which the model simulates instead of performs. It also uses language like "If you did not read a line..." that implies the model knows what's in the file before reading.

**Fix**: Add `CRITICAL — READ TOOL REQUIRED` block at top. Tighten the instructions to make clear that the model has NO knowledge of the file contents before calling Read:

```
## CRITICAL — READ FILES FIRST

Your FIRST action MUST be a Read tool call on the first file in the list. Do not output any text before reading. You have NO knowledge of what any file contains until you read it. Never describe, summarize, or invent content from a file you have not yet read.

If you have written text about a file without first calling Read on it, you have hallucinated. Stop. Read the file.
```

Remove the step that says "scan first/last 20 lines first to understand layout" — this invites the model to simulate a scan. Replace with: "Read the file using the Read tool. Then extract the relevant lines."

Also add to the "Anti-Hallucination Rule": "The `Read` tool is your only source of file content. You may not use `list_directory`, `ls`, or any other tool — only `Read`. If you are tempted to list a directory, you have been asked to do a discovery task that is out of scope for this agent — return `CANNOT DISCOVER: this agent requires explicit file paths`."

### Change 4: `~/.claude/agents/devlang-orchestrator.md`

**Two-part fix:**

**A. Remove the `/tmp` write responsibility and inline spec content instead.**

This eliminates the Write tool call failure entirely. The orchestrator returns ALL spec content inside the `<devlang-directive>` text. The MAIN session extracts and writes spec files itself before dispatching execution agents.

Changes:
- Remove `write` from `tools:` list (lines 23-24)
- Update the description (line 19): remove "The only write this agent performs is /tmp spec files at phase=validate"
- Update `phase=validate` rule (line 105): replace "Write all spec files to `/tmp/devlang-{id}/`" with "Emit all spec content inline inside the `<devlang-directive>`, inside `<spec>` child elements on each `<dispatch>`"
- Update the `status=ready` output format (lines 155-177): replace `spec="/tmp/devlang-{id}/tier1-write-models.md"` with inline `<spec>...</spec>` children
- Update SPEC FILE STANDARDS section: remove all `/tmp/devlang-{id}/` references, describe inline content format instead
- Update TOOL INVENTORY table: remove `write` row
- Update ABSOLUTE RULES: remove "Never emit `status=ready` without first writing all referenced spec files to `/tmp`"

New `status=ready` format:
```xml
<devlang-directive id="{id}" phase="validate" status="ready">
  <tier n="1">
    <dispatch agent="write-code">
      <spec>
        # Spec: {slug}
        ## File
        {exact path}
        ## Implementation
        {full spec content — self-contained, no cross-references}
      </spec>
    </dispatch>
    <dispatch agent="write-tests">
      <spec>
        {full test spec content}
      </spec>
    </dispatch>
  </tier>
  <verify>
    <dispatch agent="validate">
      <spec>
        {validation instructions}
      </spec>
    </dispatch>
  </verify>
</devlang-directive>
```

**B. Change gather agent recommendation from `search-code`/`read-files` to `Explore`.**

Update the example `<call>` entries in the `status=gather` output format section to use `agent="Explore"` instead of `agent="search-code"` and `agent="read-files"`. `Explore` has all tools and proven execution.

Update the `<understand>` block of the example to reflect that Explore returns richer output.

### Change 5: `~/.claude/projects/.../memory/feedback_rules.md`

**A. Replace the wrong SendMessage rule** (the entire "Agent Continuation via SendMessage" section) with:

```
## devlang-orchestrator Protocol: Always Spawn New

`devlang-orchestrator` is a **stateless phase processor**. Each phase invocation is complete and done — the agent exits after returning its `<devlang-directive>`. Never use SendMessage to "resume" it.

The correct loop: spawn a NEW orchestrator Agent at the next phase, passing the accumulated context in the `prompt` parameter. The `<next>` section of the directive tells you exactly how to construct that call.

Previous-session agent IDs are permanently unreachable. Same-session IDs for completed orchestrator phases are also done.

**Why:** Trying to SendMessage to a done orchestrator either times out or silently fails. The design is explicit: stateless → spawn → receive directive → gather → spawn new.
```

**B. Add path-verification rule:**

```
## Verify Paths Before Spawning Agents

Before spawning any agent that will read or search files: run `find` or `ls` directly in the main session to get exact absolute paths. Inject only verified paths into agent prompts.

**Why:** Python packages use underscores in their names but the service directories sometimes use dashes (or vice versa). The model's memory of path names is unreliable. In session e462dc66, all agents received `aot-pipeline` (dashes) when the real path is `aot_pipeline` (underscores) — every read failed silently.

**How to apply:** Before any `Agent` call that takes file paths: run `find /path/to/services -maxdepth 2 -name "*.py" | head -20` first to confirm names, then pass the verified paths.
```

**C. Add read-files exact-paths rule:**

```
## read-files Requires Explicit Paths — Never Discovery

`read-files` only has the `Read` tool. Never ask it to discover, list, or find files. Give it an explicit list of absolute file paths to read, nothing else.

For discovery (finding which files exist), use `Explore` or run `find` in the main session first.

**Why:** When asked to "list the directory," read-files hallucinated a `list_directory` tool that doesn't exist, then invented fake directory contents. The agent has one tool: Read. If it doesn't have the paths, it cannot help.
```

**D. Extend the hallucination guard:**

Add to the existing "Agent Hallucination Guard" section:

```
**Prefer `Explore` over `search-code` and `read-files` for gather tasks.** `Explore` has all tools and reliably executes them. `search-code` and `read-files` are narrow-tool agents that have historically failed to execute tools in this project, generating fabricated outputs instead.
```

---

## Files Changed

| File | Change |
|---|---|
| `~/.claude/agents/search-code.md` | Add CRITICAL-EXECUTE-BASH-FIRST block; strip command syntax from Steps |
| `~/.claude/agents/list-structure.md` | Same as search-code |
| `~/.claude/agents/read-files.md` | Add CRITICAL-READ-FILES-FIRST block; add no-list-directory rule; tighten anti-hallucination |
| `~/.claude/agents/devlang-orchestrator.md` | Remove write tool + /tmp design; inline spec content in directive; change gather to Explore |
| `~/.claude/projects/.../memory/feedback_rules.md` | Fix SendMessage rule; add path-verification; add exact-paths rule; extend hallucination guard |

---

## What Is NOT Changed

- `devlang-business`, `devlang-security`, `devlang-qa`, `devlang-standards`, `devlang-architecture`, `devlang-bug`, `devlang-performance`, `devlang-task` — these are analysis-only agents; their text-only responses are correct behavior
- `deep-context`, `analyze-and-plan`, `impact-check`, `map-impact`, `answer-question` — cascade-affected orchestrators; should recover once Group A agents are fixed
- `write-code`, `write-tests`, `update-docs`, `validate`, `manage-packages`, etc. — unconfirmed broken; verify post-fix

---

## Verification

After changes, verify sequentially:

1. **search-code**: Spawn with `subagent_type: "search-code"`, `prompt: "Search for class Pipeline under /path/to/services, *.py files."` Confirm the JSONL shows a real `tool_use` Bash call before any text output.

2. **list-structure**: Spawn with a simple path. Confirm real Bash tool_use in JSONL.

3. **read-files**: Spawn with an explicit list of 2 known file paths. Confirm real Read tool_use calls in JSONL. Confirm no `list_directory` calls.

4. **devlang-orchestrator at validate**: Spawn with a minimal `<orchestrate phase="validate">` input with simple context. Confirm the returned `<devlang-directive>` contains inline `<spec>` content, not `/tmp` paths.

5. **End-to-end**: Run `/devlang-quick` on a small single-file change and trace the full pipeline — intake → gather (confirm Explore agent makes real tool calls) → context → validate (confirm inline spec received) → main LLM writes spec files → dispatches write-code.
