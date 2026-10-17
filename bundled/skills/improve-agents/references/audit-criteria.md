# Evaluate actor definitions

- Mission and description identify the role's purpose and suitable inputs.
- Reusable input-to-output procedures are imported skills, not copied into the role.
- Shared constraints are declared rules; actor instructions establish judgment, responsibility, and authority.
- Tools describe actual permitted capabilities; qualified server tools declare MCP dependencies.
- Delegation targets are distinct actors with scoped responsibilities; no actor is installed as its own task executor.
- Expected output explains deliverables, evidence, and unresolved work.
- Client-specific model hints remain optional metadata and must map to supported client settings.

- All six core actor frontmatter fields are present, even when `agents` or `rules` is empty. Every `tools` selector is exact for a configured MCP server/local operation or has a documented portable client binding; capability prose is insufficient.
- Every tool is required or conditional for an actual imported procedure; scope and read/write/process restrictions remain effective across wrappers and equivalent native tools. Required resources can be loaded without project-I/O escape hatches.
- Compare direct delegate declarations and transitive dependency closure; no missing skill, rule, actor, or MCP item. Check generated client instructions and manual exports retain requirements without falsely claiming native enforcement or runtime availability.
