# Harness files and templates

Harness YAML describes where native fields come from. A profile is data: it selects
values from a definition with `$` references and reshapes them with a few directives.
Repeated conversions that cannot yet be written this way are TypeScript functions;
profile authors do not write programs in YAML.

## Object model

`ConfigFile` owns a document, named object references, and a private collection of
`ConfigFileTemplate` handlers. Its public `deriveValue(template: string)` resolves a
literal, an object reference, a boolean expression or interpolated text.
`deriveFields()` applies the same rules to a field dictionary.

`HarnessFile` and `AgenticDevItemFile` inherit that implementation. `Harness`
extends `HarnessFile` with the loaded profile's identity and digest.
`AgenticDevItem` extends `AgenticDevItemFile` with dependencies, owned resources,
entrypoint and digest.

## References

A reference is `$name` followed by `.field` steps. The first name is either an
object bound by the renderer, which is always `$<kind>` for the item being rendered
(`$agent`, `$skill`, `$rule`, `$command`, `$mcp`, `$plugin`), or, inside a directive,
a field of the value being processed.

| Template | Result |
| --- | --- |
| `Review carefully` | Literal text. |
| `$agent.name` | The bound agent object's `name` property. |
| `$skill.interface.displayName` | A nested property. |
| `$agent.capabilities[]` | Every element in that array, in order. |
| `$agent.capabilities[].tools[]` | Chained `[]` gives one flat list. |
| `{$agent.NAME}/{$server}` | Interpolated text. Each reference must resolve to a scalar or the derivation fails. |
| `$$agent.name` | Literal text `$agent.name`. |
| `!$skill.invocation.automatic \|\| $skill.a && ($skill.b)` | Boolean expression (`&&`, `\|\|`, `!`, parentheses). Operands must be boolean; a missing operand counts as false. |

Names written in capitals are provided by the tool and exist on every kind, so a
profile can ask any definition for the same things and a new kind needs no new code:

| Key | Meaning |
| --- | --- |
| `$<kind>.KIND` | The kind, for example `agent`. |
| `$<kind>.NAME` | The name taken from the folder. |
| `$<kind>.ID` | The typed id, for example `agent:reviewer`. |
| `$<kind>.DEPENDENCIES` | The typed dependency ids. |
| `$<kind>.BODY` | The rewritten instructions including the canonical contract (when the profile renders one). |

Missing optional fields produce no value. Unknown object names, invalid paths, unsafe
property names and `[]` on a non-array fail with an error. References never invoke
methods, run scripts or reinterpret source strings as templates.

## Directives

A map that contains `$from` is a directive. Any other map is a plain native object
(its keys are written to the output as they are; keys starting with `$` are
reserved). A directive may contain only the keys below.

| Key | Meaning |
| --- | --- |
| `$from` | The value to select. If it ends in `[]`, everything below applies to each element; otherwise once to the whole value. |
| `$use` | A template for the result. Inside it, the selected value's fields are plain names (`$server`), `$this` is the value itself and `$index` its position. |
| `$map` | A lookup table; with `$use` it runs first and `$use` wraps each result. The key is the value itself or `$key`; a list result is spliced in. |
| `$key` | Reference giving the lookup key, for example `$type`. |
| `$else` | Result for a key `$map` does not contain. Without it an unmapped key is an error. |
| `$unique` | Drop duplicates from a list. |
| `$default`, `$required` | Value to use, or an error, when the source is absent. |

A directive adds to the scope; it never narrows it. Inside `$use`, `$agent.NAME`
still resolves. A name that is both a field of the selected value and a bound object
is ambiguous and fails; write `$this.name` for the field.

```yaml
transforms:
  agent:
    path: .opencode/agents/{name}.md
    encoding: markdown
    resourcePath: .opencode/agent-resources/{name}
    fields:
      description: $agent.description
      model: $agent.model
      permissions:
        $from: $agent.TOOLS[].native.permission[]
        $use: { action: $this, resource: "*", effect: allow }
```

`$agent.TOOLS` is the flat, deduplicated list of declared tools. Each carries `selector`, `type`, `server`, `operation`,
`qualified`, its canonical `id` (client tools) and `native.<context>`: the native names the profile's `tools` block
([below](#tools-block)) gives that tool in each context. A template reads the context it needs and never maps names itself;
`$use` then wraps each native name in a native entry. A tool the client cannot express has no `native`, is left out, and is
recorded as a "no native equivalent" note. A profile whose agent template does not read `$agent.TOOLS` does not resolve
agent tools at all.

## Tools block

`tools` (required) is the one place a profile names native tools; the canonical ids come from
[../src/contracts/tools.yaml](../src/contracts/tools.yaml) (`read`, `write`, `edit`, `shell`, `glob`, `grep`, `webfetch`,
`websearch`, `skill`, `discover_tools`, `read_resource`, `delegate_agent`, `send_agent_message`, `wait_agent_result`,
`question`). Templates, hook selectors and permission maps all read it; none repeats a name table.

```yaml
tools:
  operations:
    write:
      native: [write, edit]            # the default context, e.g. a hook matcher
      contexts:
        permission: [edit]             # a named context where this client needs different identifiers
    wait_agent_result:
      note: No tool waits for a subagent's result.   # no native equivalent: noted, not granted
  io:                                  # where the client keeps each canonical field (fields: src/contracts/tools.yaml)
    shell:
      input: { command: command }      # canonical field: native path, relative to the native tool input
      result:
        output: [output.output, content.0.text]   # a list is kept consistent when a hook rewrites the result; the first is read
        exitCode: output.exit
  mcp:
    native: "{server}_{operation}"     # every MCP tool, unless overridden
    overrides:
      filesystem.read_text_file:       # keyed <server>.<operation>
        contexts:
          allow: [mcp__filesystem__read_text_file, Read]
```

- `operations` is keyed by canonical tool id. An alias (`bash`, `subagent`) is rejected: profiles map the id.
- An entry has `native` (and optional `contexts`) or a `note`, never both. A context name is any lowercase identifier; a
  context an entry does not override falls back to its `native` names.
- `$agent.TOOLS[].native.<context>` and `$hook.selector.tools[].native.<context>` expose the result; `default` always exists.
- `io` is keyed by canonical tool id and names only fields the catalog declares (today `shell` and `read`, the tools with
  captured payloads). A path is dotted, a numeric segment indexes an array, and `$` is the whole native value. A tool
  without `io` is opaque: the envelope has `tool.native` and no canonical `tool.input`/`tool.result`. A hook that
  rewrites a tool's result (`rewrite-output`) can only select tools whose `io.<id>.result` the profile declares; planning
  rejects the rest.
- `io.<id>.unmapped: [input|result]` lists a side the client does not expose or that no payload has captured. `npm run check` requires every profile to map or note every catalog tool and every canonical side of a mapped tool to be mapped or listed `unmapped`.
- A selector that names no canonical id fails with the list of known ids; a canonical id the profile does not map fails
  with `Unmapped value`.

`ai-dev-tooling describe harness` shows the schema. Agents and hooks refer to tools as `$tools.<id>` and
`$tools.mcp.<server>.<operation>` and never by native name.

An omitted capabilities property omits the native field; an empty array produces an
empty array. This mapping grants the declared actions for all resources. It does not
add a deny-all baseline or translate prose task limits into resource patterns.
Conditional requirements remain instructions. OpenCode applies its own ordered
policies. [OpenCode permissions](https://dev.opencode.ai/v2/docs/permissions/),
[MCP action naming](https://dev.opencode.ai/v2/docs/mcp-servers/).


### `$tools` in templates

Every profile template (item transforms and hook selectors) can read the bound object `$tools`: one entry per canonical id, each with `id`, `description` and, when the client maps it, `native.<context>`.

```yaml
allow: { $from: $tools.shell.native.allow }     # the named context, falling back to the default names
```

`$tools` is a closed object: `$tools.nope` (and a deprecated alias such as `$tools.bash`) fails planning with the list of known ids, rather than evaluating to nothing. A tool the profile marks with a `note` has no `native`, so a reference to its `native` is absent. MCP tools are open-ended and are not listed; agents and hooks reach them through their `mcp:` selector, which the catalog resolves. The ids are typed in [../src/definitions/tools.ts](../src/definitions/tools.ts) (`ToolId`); a test fails when that list and `tools.yaml` differ.

## Hooks block

`hooks` (required) declares how the client runs hooks; it is separate from `transforms`. `mode: config` merges
registration groups into a native config file (`config.path`, `format`, `section`, `group`), `mode: file` writes one
generated text file per hook (`file.path`, `template`), `mode: none` declares no hook support and allows nothing else.
`events` maps a canonical event name to `native`, `effects` (a subset of what the event catalog allows), and optionally
`outcomes`, `selector`, `matcherJoin` (default `|`), `denyPrecedence` (the client guarantees a deny beats another hook's allow; absent means planning refuses an allow hook next to a deny hook on the event), `input`, `output` and `snippet`. An event that is absent is unsupported.
`outcomes` (only for events that carry a tool outcome, i.e. `tool.after`) maps `success`, `failure` and `any` to the list of native event names
registered for that outcome; an outcome that is absent is unsupported and fails planning. `effectOutcomes` restricts an effect to the listed requested outcomes (`any` must be
listed to allow a hook that requests `any`); an effect that is absent works with every supported outcome, and a violation fails planning with "effect X is not supported with outcome Y". In `mode: file`, the extra tokens `{$nativeEvent}`,
`{$outcome}` (JSON literals) and `{$snippet}` (the event's profile `snippet`, filled with the same tokens and indented to the token's line) are available.

```yaml
hooks:
  mode: config
  resourcePath: .example/hook-resources/{name}
  events:
    tool.before:
      native: BeforeTool
      effects: [observe, deny]
      selector:
        $from: $hook.selector.tools[].native.default[]
        $unique: true
  config: { path: .example/hooks.json, format: json, section: hooks, group: { matcher: $matcher } }
```

A selector template sees `$hook.selector.tools[]`, each tool with `selector`, `type`, `server`, `operation`, `qualified`,
`id` and `native.<context>` (as `$agent.TOOLS[]` does, resolved through the `tools` block), and is evaluated by the same directive engine; the joined result is the native
matcher. In `mode: config` the `group` template is evaluated per registration with these bound objects: `$hook` (`name`,
`effects`, `handler.command`/`args`/`cwd`/`timeoutSeconds`/`onError`), `$matcher` (the joined native matcher, empty for
every tool), `$runner` (the command line that starts the runner) and `$event` (the native event name); the result is
appended to `entries[<native event>]` of a `ConfigOutput` with `merge: groups`. In `mode: file` the `file.template` text
has the tokens `{name}` and `{digest}` (plain text tokens), and `{$matcherNames}` (JSON array of native tool names, empty for every
tool), `{$runnerArgv}`, `{$runnerTimeoutMs}` and `{$failClosed}` (code literals, JSON-encoded, with the `$` marker); the
profile template itself decides how the names are compared with the client's event, and other braces are left alone. `input` maps envelope
fields (`sessionId`, `cwd`, `prompt`, `source`, `continuation`, `agentType`, `agent`, `reason`, `tool.callId`, `tool.wrapper`, `tool.nativeName`, `tool.input`, `tool.result`,
`tool.error`) to dotted paths in the client's native payload (these read the client's raw values; the runner turns them into canonical ones with `tools.io`, see above; `tools.mcp.io` does the same for MCP tools and `tools.defined.<id>.io` for client-provided tools); `output.deny`, `output.rewrite-input`, `output.rewrite-output`, `output.add-context`, `output.continue-turn` and `output.allow`
are `{exitCode?, stdout?, stderr?}` templates in which `$reason`, `$updatedInput`, `$updatedOutput` and `$additionalContext` (whole value) and `{reason}` (text)
are filled by the runner. For `rewrite-output` the hook returns the canonical result (for example `{output}` for `shell`) and the runner rebuilds the client's own result from the original one before `$updatedOutput` is filled; a result that cannot be rebuilt is dropped with a diagnostic. `tool.name` is not mapped: the runner derives it from `tool.nativeName` with the `tools` table in `hook.json` (generated from the profile's `tools` block: native name to catalog id, plus the MCP template), giving a catalog id such as `shell`, a tool id the profile defines under `tools.defined`, `mcp.<server>.<operation>` for an MCP tool, or no name for a tool the profile does not know. A native name that two ids share equally (Codex `apply_patch` serves `write` and `edit`) is left out, so that tool is opaque. When the profile maps `tools.mcp.io`, the table also carries `mcpIo` (that mapping) and `mcpTools` (the canonical fields of the operations declared by the MCP definitions in the install, keyed `<server>.<operation>`; servers outside the install and undeclared operations are absent); the runner then fills `tool.input` and `tool.result` of those MCP tools from `mcpIo` (an optional field the profile does not map is left out; a required unmapped or missing field makes the value opaque), and `rewrite-output` on an MCP tool is planned only when `tools.mcp.io.result` maps at least one result field and every required result field its definition declares. A tool id defined by `tools.defined` is resolved, listed in `docs/tool-names.md` and covered by `tools --check` like a catalog tool; if two profiles define one id its input and result fields must be identical, otherwise loading a profile fails and the fix is to promote the tool to `src/contracts/tools.yaml`. Both are copied verbatim into the hook's `runner/hook.json`. The runner enforces `handler.timeoutSeconds`, `onError` and `cwd` for every harness, so the hook contract lists no
advisory fields. `hooks.config.otherSources` (optional list of `{path, format, section, ignoreKeys?}`) names other native files the client also loads hooks from; planning and connect add a note when such a file already holds entries in that section (apart from `ignoreKeys`, for example trust state), because the client then loads both files. Hook paths, including `otherSources` paths, follow the scope's `pathMappings` like other outputs.

## Other field templates

```yaml
fields:
  # Numbers, booleans, null, lists and ordinary strings are constants.
  enabled: true
  retries: 3
  tags: [team, local]

  # A nested native object is just a map.
  interface:
    title: $skill.interface.displayName

  # Missing values normally disappear; require one or provide a default if needed.
  label:
    $from: $skill.interface.displayName
    $default: Untitled
  name:
    $from: $skill.name
    $required: true

  # Build a string from the selected value's fields.
  tools:
    $from: $agent.TOOLS[]
    $unique: true
    $key: $type
    $map:
      mcp: "mcp__{$server}__{$operation}"
      client: "{$operation}"

  # Emit a dollar-prefixed value literally without resolving it.
  example: $$skill.name
```

Dots in target keys build nested objects too: `interface.title: $skill.name`.
Source documents remain unchanged. Conflicting target paths and excessive nesting are
rejected.

## Maps, filters and actions

No conversion functions exist; everything is directive syntax.

| Syntax | Meaning |
| --- | --- |
| `$from: $mcp.transport.env{}` | Iterate a map as `{name, value}` entries (`$name`, `$value` inside). |
| `$when: <boolean>` | Keep only elements for which it holds; a filtered result that ends up empty is omitted. |
| `$assert: <boolean>` | Fail with the element named if it does not hold. |
| `$into: object` | Collect `[name, value]` pairs (from `$use: [$name, $value]`) into a map. |
| `$map` then `$use` | Translate each element, then wrap the result; `null` records a "no native equivalent" note. |
| `[$a, $b[]]` | A list element ending in `[]` is spliced into the list. |
| `a == b`, `a != b` | Compare two references in boolean expressions; a missing side is never equal. |
| `!$this` | Invert a Boolean. |

Every string offers uppercase metadata: `$value.LITERAL` (contains no action), `$value.ENV` (the variable
of a sole `{env:NAME}`) and `$value.FORWARDED` (whether it is one).

Canonical MCP values use runtime actions written `{name:argument}`: `{env:GITHUB_TOKEN}` reads an
environment variable and `{path:skills/x/run.py}` is the installed location of an owned resource (resolved
identically for every harness). The legacy `${NAME}` and `${AI_DEV_TOOLING_HOME}/...` spellings are accepted and
normalized when definitions load. Each profile spells `env` natively under `mcp.actions`
(`env: "${<arg>}"` or `env: "{env:<arg>}"`); `null` means unsupported and fails with a clear error.
Compare the Codex profile (forwards a sole `{env:NAME}` by name via `$when`/`$assert`) with the others.

All profiles use the same `HarnessDefinition` schema, available through
`describe harness`.

## Transport and file formats

`mcp.transports.stdio.fields`, `mcp.transports.http.fields`, and optionally
`mcp.transports.sse.fields` describe each supported transport's native fields.
Leaving a transport out means it is unsupported. This avoids conditional programs
inside field mappings. Field templates are identical to those used for agents,
skills, commands, rules and companion files.

Profiles choose Markdown, TOML, JSON, YAML or instruction text output; `encoding` is optional and
follows the file extension (`.md`, `.toml`, `.json`, `.yaml`; aggregated files are text). `defaults`
supplies native constants. `companions` describes additional YAML files. Aggregate
instruction blocks follow the declared path. `supportedActivations` can limit rule
activation modes without custom expressions. `embedContract` (default true) controls whether the
rendered instruction body ends with the canonical definition contract; the shipped profiles set it
to false for rules, because always-on text is paid for on every model call, and the byte-identical
copy under `canonicalPath` keeps the full record. OpenCode accepts path-scoped rules
as general instructions in its managed `AGENTS.md` block. Their original paths
remain in the canonical definition. When a profile lists `activation.paths` as
advisory, the renderer also adds `Applies to: <paths>` to the instruction body,
even with `embedContract: false`. OpenCode does not enforce path filtering.

`mcp.path`, `alternatePaths`, `format` and `section` control configuration merging.
`previousSections` permits migration of owned keys from an old section. Ownership,
conflict detection, update and removal still use temporary-root-tested installer
logic; template derivation itself performs no filesystem writes or client execution.

## Session usage mapping

A profile may declare an optional `usage` section describing where the harness stores
session transcripts and which JSON paths hold per-call token counts, so
`ai-dev-tooling usage --harness <name>` can report context growth without any
harness-specific code. `sources` lists labelled `glob`s (`*` within a segment, `**` across
directories; symbolic links are not followed) relative to the profile's global scope
root. `call.match` selects one record per model call by dotted path equality,
`call.dedupeBy` merges records that repeat the same call (the last wins), and
`contextTokens` lists the paths summed into the context size sent on that call;
`cachedTokens` and `outputTokens` are optional. A harness whose transcript is not a
JSON-lines file omits the section and the command reports that it is not described.

## Installation scopes

Every profile declares the same two `scopes`: `project` and `global`. Each has a
`root` and `pathMappings`. Roots are `.` (the current directory), `~`, or a
home-relative path. A CLI `--target` overrides the root, retaining the chosen layout.
Mappings replace the longest matching output path prefix, and `.` means the root.
Unmatched output paths remain unchanged. Scope mappings apply after resource
mappings, to generated entrypoints, canonical copies, resource trees, companions,
rule capsules, and MCP configuration files and alternatives. Source paths and
canonical definitions are unchanged.

```yaml
scopes:
  project:
    root: .
    pathMappings: {}
  global:
    root: ~/.config/opencode
    pathMappings:
      .opencode: .
```

This writes project skills to `.opencode/skills/` and global skills to `skills/`
relative to their roots. OpenCode's `opencode.json` and `AGENTS.md` already belong
at the root, so they need no mapping. Codex global scope uses `~/.codex`, mapping
`.codex` to `.` and `.agents/skills` to `skills`. Claude Code global scope uses
`~`, mapping the project `.mcp.json` to user `.claude.json`; its `.claude/` resource
paths remain home-relative. Scope is persisted for updates and removal, and an
existing installation cannot change scope in place.

Direct installs use `--scope project|global`, or a `--target` (project by default).
Artifact installs retain `--home`; connections may select their scope separately.
All scope lifecycle tests use temporary roots.

Native destination references: [OpenCode skill locations](https://docs.opencode.ai/docs/skills/),
[OpenCode global rules](https://docs.opencode.ai/docs/rules/),
[Claude Code MCP scopes](https://code.claude.com/docs/en/mcp#mcp-installation-scopes),
and [Codex user skill examples](https://developers.openai.com/blog/eval-skills).


Generic MCP argument mapping supports `tools.mcp.io.inputRoot: ["$"]` (or paths to wrapped argument objects). The runner reads only each operation's declared fields, with explicit `input` field mappings taking precedence. A required unmapped or absent field makes the side opaque; rewrite planning requires all required result fields to be mapped.

Tool io paths may select one array with `blocks[*].value` (equivalently `blocks.*.value`): string leaves join with a newline. Rewriting replaces the first matching block's string and removes subsequent matching string blocks, preserving nonmatching content, the first block's other fields and outer metadata. A joined rewrite requires an original matching block; it cannot synthesize an unknown native block format. Redundant mapped paths are kept consistent.

Owner-defined tool shapes and registry behavior are recorded in [ADR-0018](adr/0018-tool-shapes-belong-to-their-owners.md), which supersedes the catalog-only ownership part of ADR-0017.

A declared io side for a catalog or profile-defined tool must map every required canonical field; optional fields may be omitted, and an unsupported side stays explicitly unmapped/opaque. Generic MCP mappings are checked against each operation at translation/rewrite planning time.

Tool io mappings may declare `resultOmit: [structured, metadata.count]`. After a nonempty canonical result rewrite, the runner removes those existing object properties from its cloned native result so stale structured copies do not survive a text replacement. Observe-only translation and empty decisions leave the native value untouched. A result mapping is required; omission paths cannot overlap mapped result paths, address the root/arrays, or contain prototype keys. The option applies to catalog tools, client-defined tools and generic MCP mappings. Profiles must verify client acceptance of this reduced native result shape live.
