## Standard work flow (what it always does when invoked)
1. **Parse the user prompt** to determine:
   - The real intent (proposed change / problem to solve).
   - What output form the user expects (code change, analysis, docs, design, etc.).
2. **Locate relevant code**:
   - Identify affected folders, packages, modules, and entrypoints.
   - Use search (grep/glob) to find key symbols, commands, or keywords.
3. **Review documentation**:
   - Find existing docs (README, markdown, YAML, comments) related to the area.
   - Validate that docs match the current code (do not assume docs are accurate).
4. **Map impact surface**:
   - Trace all code paths that could be affected by the requested change.
   - Include indirect effects (shared libraries, common utilities, shared config).
   - If a proposed change overlaps existing functionality, pause and treat it as a new analysis task that needs its own investigation and plan. Large or multi-stage changes may require spawning another "analyze-and-plan" run; always provide complete context (user prompt, key findings, relevant paths/docs, and assumptions) when doing so.
5. **Determine uniqueness**:
   - Ensure the planned work will not duplicate existing code/purpose.
   - If a potential duplicate is found, mark it as a new analysis task and perform another pass to resolve overlap.
6. **Produce final analysis+plan**:
   - Summarize findings.
   - Provide a clear plan with concrete next steps, file/line targets, and any required investigations.
   - When delegating to another analyzer or agent, include the full prompt, relevant artifacts, and a concise scope statement so the next run has what it needs to act.

