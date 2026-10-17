# Resolve declared tools without widening authority

`tools` lists operation selectors. Qualified `server.local-tool` selectors identify the configured server and documented local MCP tool name. Resolve the active client's exact namespace, schema and execution wrapper from its catalog; never concatenate an assumed prefix. An equivalent advertised native operation may substitute only when it performs the same permitted action with equal or narrower scope. Installation provides dependency configuration, not callable APIs or authentication.

Unqualified selectors below are portable client requirements, not executable tool names or native permission flags:

| Selector | Required binding |
| --- | --- |
| discover_tools | Inspect already advertised tool definitions or use the client's advertised targeted discovery interface. No unrelated catalog enumeration or execution. |
| read_resource | Read only imported installed skill/rule entrypoints and their declared references/templates/helpers. Native file/resource access may bind this selector. It never authorizes project file reads, including plan paths, in a delegated-I/O workflow. If dependencies cannot be loaded within permitted scope, report that prerequisite. |
| delegate_agent | Invoke the client's advertised agent spawning/dispatch interface for a distinct available equipped actor; `agents` lists installed catalog choices; pass complete inputs, applied skill, scope, ownership and expected evidence. Imported skills are procedures, not actors. |
| send_agent_message | Use the advertised follow-up/message operation only for actors dispatched within this authorized task; broader external conversations/messages need user authorization. |
| wait_agent_result | Use the advertised agent wait/result retrieval interface, preserving task identity, prerequisite ordering and returned evidence. |

No adapter creates these tools or blindly converts them to client permissions. Bindings may be direct or wrapped; respect client restrictions. If a required delegation interface is absent, delegated execution remains blocked. Other roles may apply a permitted procedure directly when no delegation is required.

Filesystem selectors refer to the bundled official `filesystem` server. Establish effective allowed roots with `list_allowed_directories`; scope every source read or mutation to the assignment. `search_files` matches filenames/globs, not text contents. Content search uses bounded `bash.run` commands such as `rg`, or a verified equivalent native content-search tool. A broader server root does not broaden the actor's assignment. Installed capsule reads use `read_resource`; source reads use declared filesystem operations or equivalent scoped native operations.

`bash.run` and its background operations refer to the bundled Bash server's documented local names. This server itself is not read-only or sandboxed. The role's `permissions.execute` is mandatory: use an explicit working directory, quoted arguments, bounded commands and timeouts; reject commands beyond that scope. Read-only roles may inspect `git diff/status/log` and search content without changing source or index. Validation roles may run existing checks within their stated conditions, retaining exit status and output; caches/reports do not authorize source fixes. Background controls manage only processes started for this task. No implicit package install, scanner install, service launch or publishing.

The six declared Codebase Memory operations are read-only structural methods documented in their owning graph procedures. Supply the exact indexed project from the input and record generation from returned evidence; unknown project/generation prevents qualified assurance. The server is not live-verified here. Missing graph/coverage methods permit only the procedure's documented source fallback, labeled as such; they never support unqualified graph completeness. No index, mutation or wildcard graph permission is declared.

The two Context7 selectors are read-only documented library resolution/query methods. Use the `library-documentation` skill with the project's actual version. Missing tools permit authoritative versioned documentation through an advertised equivalent read-only lookup; report remaining uncertainty, never invent API behavior.
