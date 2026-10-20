# Harness files and templates

Harness YAML describes where native fields come from. It uses object references
and small item templates. Repeated conversions are TypeScript functions; profile
authors do not write programs in YAML.

## Object model

`ConfigFile` owns a document, named object references, and a private collection of
`ConfigFileTemplate` handlers. Its public `deriveValue(template: string)` resolves a
literal or an object reference recursively. `deriveFields()` applies those same
rules to a field dictionary and nested item templates.

`HarnessFile` and `AgenticDevItemFile` inherit that implementation. `Harness`
extends `HarnessFile` with the loaded profile's identity and digest.
`AgenticDevItem` extends `AgenticDevItemFile` with dependencies, owned resources,
entrypoint and digest. Source loading and installed-state restoration create real
item instances; harness loading creates real harness instances. The renderer uses
their shared derivation methods. These classes are exported from the package's
existing entrypoint.

| Template | Result |
| --- | --- |
| `Review carefully` | Literal text. |
| `$agent.name` | The bound agent object's `name` property. |
| `$skill.interface.displayName` | A nested property. |
| `$agent.capabilities[]` | Every element in that array, in order. |
| `$item.name` | The current item object's property inside an item template. |
| `$body` | Rewritten instructions including the canonical contract. |
| `$skills[]` | Dependency skill names. |
| `$paths[]` | Path activation selectors, when present. |
| `$$agent.name` | Literal text `$agent.name`. |
| `$skill.invocation.automatic && $skill.invocation.alwaysInPrompt` | Boolean expression over references (`&&`, `\|\|`, `!`, parentheses). Operands must be boolean; a missing operand counts as false. |

Array references may continue into properties: `$agent.groups[].name` selects each
group's name. Nested arrays preserve their shape. Missing optional properties
produce no value; unknown object names, invalid paths, unsafe property names and
array markers on non-arrays fail with an error. References do not invoke methods,
execute scripts or repeatedly reinterpret source strings as templates.

## A readable mapping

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
        from: $agent.capabilities[]
        items:
          action: $item
          resource: "*"
          effect: allow
        use: permission-actions
```

The item template says what each native entry contains. `action` takes the current
capability; `resource` and `effect` are ordinary constant values. The optional
`permission-actions` conversion translates qualified MCP names and uses the
profile's simple alias dictionary for basic operations. See the actual
`src/harnesses/opencode.yaml` for those aliases and unsupported bindings.

An omitted capabilities property omits the native field; an empty array produces
an empty array. This mapping grants the declared actions for all resources. It
does not add a deny-all baseline or translate prose task limits into resource
patterns. Conditional requirements remain instructions. OpenCode applies its
own ordered policies. [OpenCode permissions](https://dev.opencode.ai/v2/docs/permissions/),
[MCP action naming](https://dev.opencode.ai/v2/docs/mcp-servers/).

## Other field templates

```yaml
fields:
  # Numbers, booleans, null, arrays and ordinary strings are constants.
  enabled: true
  retries: 3
  tags: [team, local]

  # A nested native object.
  interface:
    properties:
      title: $skill.interface.displayName

  # A reusable conversion on one source property.
  disable-model-invocation:
    from: $skill.invocation.automatic
    use: not

  # Missing values normally disappear; require one or provide a default if needed.
  label:
    from: $skill.interface.displayName
    default: Untitled
  name:
    from: $skill.name
    required: true

  # Emit a dollar-prefixed value literally without resolving it.
  example:
    literal: $skill.name
```

Dots in target keys build nested objects too: `interface.title: $skill.name`.
`items` requires an array. `$item` can be a scalar or an object; nested item templates
rebind it and `$index`. Source documents remain unchanged. Conflicting target paths
and excessive nesting are rejected.

## Reusable conversions

A field can select one named `use` conversion. Optional `options` supplies simple
settings such as aliases, unsupported names, a name separator, or an environment
placeholder style. Implementations live in `src/lib/config-converters.ts`.

| Conversion | Purpose |
| --- | --- |
| `not` | Invert a Boolean. |
| `string` | Convert a scalar to text. |
| `environment-values` | Resolve owned resource paths in strings, lists or dictionaries; optionally change variable placeholder spelling. |
| `command-array` | Combine a transport's executable and arguments into one array. |
| `literal-string` | Resolve an executable/URL and reject unsupported variable interpolation. |
| `literal-arguments` | Resolve arguments and report placeholders that remain literal. |
| `literal-environment`, `forwarded-environment` | Split literal environment values from same-name forwarded variables. |
| `literal-headers`, `forwarded-headers` | Split literal headers from environment-backed headers. |
| `permission-actions` | Translate action names with profile aliases and normalization; report unsupported bindings. |

Conversions are shared functions. New repeatable behavior belongs in another
small function and its typed/schema registration, not a tree of YAML operations.
All profiles use the same `HarnessDefinition` schema, available through
`describe harness`; legacy operation trees are rejected.

## Transport and file formats

`mcp.transports.stdio.fields`, `mcp.transports.http.fields`, and optionally
`mcp.transports.sse.fields` describe each supported transport's native fields.
Leaving a transport out means it is unsupported. This avoids conditional programs
inside field mappings. Field templates are identical to those used for agents,
skills, commands, rules and companion files.

Profiles choose Markdown, TOML, JSON, YAML or instruction text output. `defaults`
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
