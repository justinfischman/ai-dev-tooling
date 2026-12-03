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
(`$agent`, `$skill`, `$rule`, `$command`, `$mcp`, `$bundle`), or, inside a directive,
a field of the value being processed.

| Template | Result |
| --- | --- |
| `Review carefully` | Literal text. |
| `$agent.name` | The bound agent object's `name` property. |
| `$skill.interface.displayName` | A nested property. |
| `$agent.capabilities[]` | Every element in that array, in order. |
| `$agent.capabilities[].tools[]` | Chained `[]` gives one flat list. |
| `{$agent.NAME}/{$server}` | Interpolated text. Each reference must resolve to a scalar or the derivation fails. |
| `{ $join: $rule.activation.paths, with: ", ", prefix: "Applies to: " }` | Renders an array of scalars as one string; an absent source gives no value, an empty array gives `""`. In boolean `when` expressions a reference may be compared with a quoted literal (`$rule.activation.mode == 'on-demand'`). |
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
    path: ".opencode/agents/{name}.md"
    entrypoint: true
    resources:
      path: ".opencode/agent-resources/{name}"
    bindings:
      TOOLS: { provider: effectiveTools }
    defaults:
      mode: subagent
    fields:
      description: $agent.description
      model: $agent.model
      permissions:
        $from: $agent.TOOLS[].native.permission[]
        $use: { action: $this, resource: "*", effect: allow }
```

`bindings: { TOOLS: { provider: effectiveTools } }` makes the profile, not the item kind, choose where `TOOLS` comes from; a kind that declares no binding never resolves tools or reports tool notes. `$agent.TOOLS` is the flat, deduplicated list of the agent's effective tools: its own `capabilities`, then tools granted to it by selected skills and rules (`grants`, see [definitions](definitions.md#grants-skills-and-rules-lend-tools)). Each carries `selector`, `type`, `server`, `operation`,
`qualified`, its canonical `id` (client tools) and `native.<context>`: the native names the profile's `tools` block
([below](#tools-block)) gives that tool in each context. A template reads the context it needs and never maps names itself;
`$use` then wraps each native name in a native entry. A tool the client cannot express has no `native`, is left out, and is
recorded as a "no native equivalent" note. A kind that carries no `capabilities` gets an empty `TOOLS`. An agent with no `capabilities` still gets `TOOLS` when it is granted tools.

## Tools block

`tools` (required) is the one place a profile names native tools; the canonical ids come from
[../src/contracts/tools.yaml](../src/contracts/tools.yaml) (`read`, `write`, `edit`, `shell`, `glob`, `grep`, `webfetch`,
`websearch`, `skill`, `discover_tools`, `read_resource`, `delegate_agent`, `send_agent_message`, `wait_agent_result`,
`question`). Templates and permission maps read it; none repeats a name table.

```yaml
tools:
  operations:
    write:
      native: [write, edit]            # the default context
      contexts:
        permission: [edit]             # a named context where this client needs different identifiers
    wait_agent_result:
      note: No tool waits for a subagent's result.   # no native equivalent: noted, not granted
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
- `$agent.TOOLS[].native.<context>` exposes the result; `default` always exists.
- `defined` adds client-owned identities as `{description, native, contexts?}`. It cannot reuse a catalog or reserved id.
- Provider payload schemas are not declared in profiles; coverage checks require each catalog identity to be mapped or noted.
- A selector that names no canonical id fails with the list of known ids; a canonical id the profile does not map fails
  with `Unmapped value`.

`ai-dev-tooling describe harness` shows the schema. Agents refer to tools as `$tools.<id>` and
`$tools.mcp.<server>.<operation>` and never by native name.

An omitted capabilities property omits the native field; an empty array produces an
empty array. This mapping grants the declared actions for all resources. It does not
add a deny-all baseline or translate prose task limits into resource patterns.
OpenCode applies its own ordered
policies. [OpenCode permissions](https://dev.opencode.ai/v2/docs/permissions/),
[MCP action naming](https://dev.opencode.ai/v2/docs/mcp-servers/).


### `$tools` in templates

Every profile template (item transforms) can read the bound object `$tools`: one entry per canonical id, each with `id`, `description` and, when the client maps it, `native.<context>`.

```yaml
allow: { $from: $tools.shell.native.allow }     # the named context, falling back to the default names
```

`$tools` is a closed object: `$tools.nope` (and a deprecated alias such as `$tools.bash`) fails planning with the list of known ids, rather than evaluating to nothing. A tool the profile marks with a `note` has no `native`, so a reference to its `native` is absent. MCP tools are open-ended and are not listed; agents reach them through their `mcp:` selector, which the catalog resolves. The ids are typed in [../src/definitions/tools.ts](../src/definitions/tools.ts) (`ToolId`); a test fails when that list and `tools.yaml` differ.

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
normalized when definitions load. Each profile spells `env` natively under the `actions` of its mcp merge sink
(`env: "${<arg>}"` or `env: "{env:<arg>}"`; codex still uses the old top-level `mcp.actions`); `null` means unsupported and fails with a clear error.
Compare the Codex profile (forwards a sole `{env:NAME}` by name via `$when`/`$assert`) with the others.

All profiles use the same schema (`src/contracts/harness.yaml`, loaded into a `Harness`), available through
`describe harness`.

## Transport and file formats

In a `schemaVersion: 2` profile the `transforms.mcp` variants `stdio`, `http` and `sse` (each with `when`,
`path` and `fields`) describe each supported transport's native fields; a variant with `unsupported: "<message>"`
fails with that message. A codex-style old profile writes them as `mcp.transports.<type>.fields` instead, and
leaving a transport out there means it is unsupported. This avoids conditional programs
inside field mappings. Field templates are identical to those used for agents,
skills, commands, rules and companion files.

Profiles choose Markdown, TOML, JSON, YAML or instruction text output; `encoding` is optional and
follows the file extension (`.md`, `.toml`, `.json`, `.yaml`; aggregated files are text). `defaults`
supplies native constants. Aggregate
instruction blocks follow the declared path. In a `schemaVersion: 2` profile an output's `contract: embed|omit` (default `omit`)
controls whether the rendered instruction body ends with the canonical definition contract. The legacy `schemaVersion: 1` keys
`companions` (additional YAML files, now `outputs` entries), `supportedActivations` (limits rule activation modes), `embedContract`
(default true; adapted to `contract: embed`), `aggregate` and `onDemandPath` are adapted at load and deprecated (see below). The shipped profiles leave the contract out
for agents, skills, commands and rules, because the text is paid for on every model call
or load, and the byte-identical copy under `canonicalPath` keeps the full record. Agents carry
their tools only through the profile's native tool fields. OpenCode has no native path filtering: it writes
each path-scoped rule as a capsule and lists its globs in the `AGENTS.md` capsule index (see below). Original paths
remain in the canonical definition. For a `schemaVersion: 1` profile that lists `activation.paths` as
advisory (codex), the adapter also adds `Applies to: <paths>` to the instruction body,
even without an embedded contract.

### Rules in the new entry layout

The shipped claude-code and opencode `rule` entries use the new layout (an entry of either layout may sit in a `schemaVersion: 1` file; the loader decides per entry). A concrete base states the default (`path` or `fields`); `variants` override it field by field, and the first variant whose `when` holds is used.

- claude-code: base `.claude/rules/{name}.md` with `fields: { paths: $rule.activation.paths }`; the `on-demand` variant writes `.claude/rule-capsules/{name}/RULE.md` with `fields: {}`, which renders exactly like an omitted `paths`.
- opencode: base `sink: aggregate` into `AGENTS.md` (aggregated outputs are text), an `always` variant (`$rule.activation.mode == 'always'`, `sink: file`, capsule path, `index` heading `always-rules` with a `format` line, so `AGENTS.md` lists each always rule by one-line description instead of inlining it), and a `capsule` variant selected by `$rule.activation.mode != 'always'` with `sink: file` to `.opencode/rule-capsules/{name}/RULE.md` and `index: { file: AGENTS.md, heading: on-demand-rules, intro: ..., limit: 60 }` (no globs), so every rule leaves `AGENTS.md` for a capsule and appears in the `always-rules` or `on-demand-rules` index. The legacy `supportedActivations` is not used; opencode handles every mode.
- `entrypoint: true` marks the output other items link to; `contract` defaults to `omit`. The advisory scan (fields a profile never maps natively) skips an entry's or variant's `when` and `append` keys, and only those transform-spec keys, never a field named so inside `fields:` or `defaults:`. `append` writes a value into the text, which is not a native field mapping, so naming `activation.paths` in an `append` still reports it as advisory.

**Coverage.** A kind contract names the values a profile entry must handle. `src/lib/coverage-derivation.ts` (`CoverageDerivation.derive`) walks the contract's `definition.properties`: every `enum` property and every `oneOf` discriminator (a property with `const` or `enum` in a branch, values unioned) becomes a field such as `$rule.activation.mode`; top-level single `const` properties (`schemaVersion`, `kind`) are skipped. Array `items.enum` is walked too; enum or const values that are not text are an error (opt out with `coverage: false`). A `coverage` annotation opts a property out or lists its values, and a list must equal the values the schema gives, so the two cannot drift (see [definitions](definitions.md#coverage-annotation)). The loader attaches the set to each entry of either layout.

**Fallback and strictness (coverage-gated).** An item no variant selects uses a concrete base. A note (`<id>: <field> "<value>" has no variant in this profile; the default <kind> entry was used.`) is added only when the item's value lies outside the coverage set; a value inside the set that no variant names uses the base silently, so claude-code output is unchanged. Because the set is derived from the same contract the items are validated against, the note is mostly a guard against a stale explicit `coverage.values` list. An abstract base (no `path`, no `fields`) is strict: such an item fails with `profile entry for <kind>: <field> "<value>" matches no variant and the base is abstract. Add under variants: <value>: { when: "<reference> == '<value>'", fields: ... }`. Entries lowered from the old layout keep their legacy text, for example `Profile cannot preserve path-scoped rules` for a profile whose `supportedActivations` omits `paths`.

**Check time.** `tools --check` (`--harness` or `--profile`, after any `extends` merge) fails with `Profile coverage of <name>:` when a coverage value has no variant and the base is abstract, so the render-time error is caught before an item hits it. It lists, as `info`, each coverage value a variant-branched field leaves to a concrete base. A variant covers a value when its `when`, evaluated with that value for the field and every other reference absent, is true; a condition that also needs another field does not count as covering it. A profile that deliberately omits a transport (an abstract mcp base without `sse`) must declare it with an `unsupported` variant to pass the check.

**Design addition (decision 37, unsupported variants).** A variant may declare `unsupported: "<message>"` instead of `path`, `fields` or any other body key (only `when` may accompany it; any other key, or an empty message, is a load error). It states that the value its `when` selects is deliberately not renderable: the coverage check counts that value as covered, and selecting it throws exactly the message, so a profile no longer needs hand-written gap errors. `tools --check` lists each one as `info` (`<kind>: <field> "<value>" declared unsupported: <message>`), never as an error; an abstract base with a gap and no such variant stays an error (its text now also suggests `unsupported: "<message>"`). The old-layout adapter lowers its gaps into these variants with the texts unchanged (`Profile cannot preserve path-scoped rules`, `Profile cannot represent SSE transport`). Decision 22 (the coverage-gated fallback above) is unchanged: a concrete base still serves values no variant names, and `unsupported` is the opt-in alternative that refuses them.

**Capsule index.** Any output may declare `index: { file, heading?, intro?, limit?, globs?, format? }` (the mechanism is not rule-specific; the defaults `on-demand-rules`, `Load a rule below when its description matches the task:` and 100 live in the model, `INDEX_DEFAULTS` in `src/models/transform-model.ts`). `file` is the aggregate file that lists the output; it then ends with one `## <heading>` section per distinct heading (in heading order) holding the intro and one line per indexed output in item-id order. The built-in line is `- <name>[ — <description>][ (applies to: <globs>)] → <path>`; `format` replaces it with a template using the markers `{{name}}`, `{{description}}` (already cut), `{{globs}}` (comma-separated, empty when none) and `{{path}}`, where whitespace inside the braces is ignored, an unknown marker is a load error, and an empty value leaves its surrounding text in place. The path is the path relative to the aggregate file, the description cut at `limit` characters on a word boundary with `…`. `globs` names the reference whose list is shown (for example `$rule.activation.paths`); without it no globs are shown. Two outputs using one heading in one file with different intros are an error. The opencode profile uses two sections; `tests/render-rule-pilot.test.ts` covers it with the synthetic profile.

The claude-code and opencode profiles are `schemaVersion: 2` files: top-level `dir` (`.claude`, `.opencode`) is expanded as `{dir}` in every template, then the scope `pathMappings` apply to the expanded path (project and global); `opencode` keeps `AGENTS.md` and `opencode.json` literal. They write `mcp` and `bundle` as ordinary `transforms` entries. `mcp` is an abstract base that names a top-level `sinks:` entry (`mcp-config` in claude-code, `opencode-config` in opencode; sink names are slugs) holding the flat merge options (`sink: merge`, `format`, `section`, `key: "{name}"`, `actions`, and in opencode `alternatePaths`, `previousSections`), plus `content: none`, with one variant per transport that adds `path` and `fields`; a transport the profile cannot write is an `unsupported` variant (opencode `sse`: `Profile cannot represent SSE transport`). `bundle` is a plain file entry (`content: definition`, `note`, `entrypoint: false`, `related: false`). The older top-level `mcp:`/`bundle:` blocks below remain for profiles that still use them (codex).

Sink names are lowercase slugs (`mcp-config`; a camelCase name such as `opencodeConfig` is rejected when the profile loads). A named sink carries only the flat merge options (`format`, `section`, `key`, `alternatePaths`, `previousSections`, `actions`), while a variant keeps its own `path` per output. Outputs that name one sink share one instance and must agree on `path`, `section` and `format`; a later output that differs throws `Harness sink collision`, and two entries written under one key of the merged section throw `Harness config collision` instead of overwriting each other. Entries are written in the selection's item order, after any entry already in the file.

The output `path` and the sink's `alternatePaths`, `format` and `section` control configuration merging.
`previousSections` permits migration of owned keys from an old section. Ownership,
conflict detection, update and removal still use temporary-root-tested installer
logic; template derivation itself performs no filesystem writes or client execution.

### Minimal example profile

A complete `schemaVersion: 2` profile for a new client covering all six kinds. It loads and passes
`ai-dev-tooling tools --profile <file> --check` (exit 0). The loader requires `scopes`, `tools` (with `tools.mcp` and every
canonical tool id mapped or noted), `canonicalPath`, a lowercase sink name, an `index` object, block-style `$from`
directives, and a variant (or `unsupported`) for each `$mcp.transport.type` value.

```yaml
schemaVersion: 2
name: acme
dir: .acme
sinks:
  cfg: { sink: merge, path: acme.json, format: json, section: servers, key: "{name}", actions: { env: "${<arg>}" } }
scopes:
  project: { root: ., pathMappings: {} }
  global: { root: "~", pathMappings: {} }
tools:
  operations:
    read: { native: [read] }
    write: { native: [write] }
    edit: { native: [edit] }
    shell: { native: [shell] }
    glob: { native: [glob] }
    grep: { native: [grep] }
    webfetch: { native: [fetch] }
    websearch: { native: [search] }
    skill: { native: [skill] }
    discover_tools: { note: Not available. }
    read_resource: { note: Not available. }
    delegate_agent: { native: [task] }
    send_agent_message: { note: Not available. }
    wait_agent_result: { note: Not available. }
    question: { native: [ask] }
  mcp: { native: "{server}_{operation}" }
canonicalPath: "{dir}/definitions/{kind}/{name}.yaml"
transforms:
  skill:
    path: "{dir}/skills/{name}/SKILL.md"
    fields: { name: $skill.name, description: $skill.description }
  command:
    path: "{dir}/commands/{name}.md"
    fields: { description: $command.description }
  agent:
    path: "{dir}/agents/{name}.md"
    bindings: { TOOLS: { provider: effectiveTools } }
    fields:
      description: $agent.description
      tools:
        $from: $agent.TOOLS[].native.allow[]
  rule:
    path: "{dir}/AGENTS.md"
    sink: aggregate
    variants:
      capsule: { when: "$rule.activation.mode != 'always'", path: "{dir}/rule-capsules/{name}/RULE.md", sink: file, index: { file: AGENTS.md, globs: $rule.activation.paths } }
  mcp:                       # abstract base: no path and no fields, so an unhandled transport is an error
    sink: cfg
    content: none
    variants:
      stdio: { when: "$mcp.transport.type == 'stdio'", fields: { command: $mcp.transport.command, args: $mcp.transport.args } }
      sse: { when: "$mcp.transport.type == 'sse'", unsupported: "acme cannot represent SSE transport" }
      http: { when: "$mcp.transport.type == 'http'", fields: { url: $mcp.transport.url } }
  bundle: { path: "{dir}/bundles/{name}/BUNDLE.yaml", encoding: yaml, content: definition }
```

## Session usage mapping

A profile may declare an optional `usage` section describing where the harness stores
session transcripts and which JSON paths hold per-call token counts, so
`ai-dev-tooling usage --harness <name>` can report context growth without any
harness-specific code. `sources` lists labelled `glob`s (`*` within a segment, `**` across
directories; symbolic links are not followed) relative to the profile's global scope
root. `call.match` selects one record per model call by dotted path equality,
`call.dedupeBy` merges records that repeat the same call (the last wins), and
`contextTokens` lists the paths summed into the context size sent on that call;
`cachedTokens` and `outputTokens` are optional. The optional `session` section feeds the
`--since` and `--project` filters and the per-session `firstAt`, `lastAt` and `project`
fields: `session.timestamp` is the dotted path of a timestamp (ISO 8601 string or epoch
milliseconds) read from every record, and the earliest and latest become `firstAt` and
`lastAt`; `session.project.path` is the dotted path of the project directory, read from the
first record that satisfies the optional `session.project.match` (needed when only a header
record carries it). Missing or unparseable values yield `null` and never fail the report.
Filter rule: `--since` drops a session only when it has a `lastAt` earlier than the cut-off;
`--project` drops a session only when it has a project directory that, after path
normalization, differs from the given directory (exact match, subdirectories do not match).
A session without the data, or a profile without `session`, is always kept. A harness whose transcript is not a
JSON-lines file omits the section and the command reports that it is not described.

## Installation scopes

Every profile declares the same two `scopes`: `project` and `global`. Each has a
`root` and `pathMappings`. Roots are `.` (the current directory), `~`, or a
home-relative path. A CLI `--target` overrides the root, retaining the chosen layout.
Mappings replace the longest matching output path prefix, and `.` means the root.
`pathMappings` stay explicit: they are not derived from `dir`. A rule "global root other than `~` maps `dir` to `.`" would fit
two of the three shipped profiles, but every profile also carries mappings no `dir` rule yields (a renamed file, a shared
skill directory), so a derived default would hide a coupling and save little.

## Profile validation

`tools --profile <file> --check` (schemaVersion 2 files, after `extends` and `import` are merged) reports each finding as
`<file>: <field path>: <what is wrong>; <fix>`. Errors fail the check: an unknown `sink` (lists defined and built-in sinks), a
kind with no `transforms` entry (lists kinds present and the entry to add), an unknown `$<kind>.NAME` binding in `fields`,
`defaults` or `append` (lists declared bindings), and an unknown `{variable}` in a path (lists the allowed ones). Notes go
under `info` and do not fail it: a variant that can never match because an earlier variant needs only a subset of its `when`
clauses (selection is first-match), a kind whose `fields` no output can carry, and the coverage fallbacks. The scan reads the
profile definition only; the parser's key whitelists are read from the harness contract (`harnessOutput`, `harnessTransform`
in `src/contracts/common.yaml`). Not checked yet: whether a `$kind.field` reference names a real contract field.
Unmatched output paths remain unchanged. Scope mappings apply after resource
mappings, to generated entrypoints, canonical copies, resource trees, extra outputs,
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



Shared payload normalization from ADR-0018 is superseded by ADR-0020; the registry now aggregates identities only.

Canonical tool identities are stable references; providers own argument/result schemas ([ADR-0020](adr/0020-canonical-identity-native-payloads.md)).

## extends, import and $remove

`extends: <profile id>` (schemaVersion 2 only; the parent must be schemaVersion 2) and `import: [<preset id>]` are resolved by `resolveExtensions` in `src/lib/extensions.ts`. Layers merge in order: parent profile, imported presets, then the profile itself. Maps merge by key, lists and scalars replace, and `null` is a plain value. `key: { $remove: true }` deletes a map key (a kind, variant, entry key or inherited field) from the layer below; removing something that is not there is an error, and no `$remove` survives the merge. Presets carry only `schemaVersion`, `name`, `import`, `sinks` and `transforms`, and cannot use `extends:`. Cycles are rejected. `parseProfile` in `src/lib/profile-loader.ts` calls `resolveExtensions` before it validates, so an inheriting profile loads end to end (`tests/profile-loader-extends.test.ts`).

## schemaVersion 1 deprecation

`schemaVersion: 1` profiles are deprecated and will be removed. They still load through `src/lib/legacy-profile-adapter.ts` (itself deprecated). `tools --check` (both `--profile <file>` and `--harness <name>`) prints `schemaVersion 1 is deprecated and will be removed; migrate to schemaVersion 2` as the first entry of the `info` array on stdout; the exit code stays 0. Install, update and status print nothing about it.

To migrate a profile:

1. Move `transforms.*` to the six-kind layout (one entry per kind under `transforms`).
2. Convert the top-level `bundle:` and `mcp:` sections to `transforms` entries.
3. Add `dir:` and named `sinks:`.
4. Drop `embedContract`, `aggregate`, `companions` and `onDemandPath`.
5. Run `tools --profile <file> --check` until it reports no problems and no deprecation line.

### Backlog

- Migrate the remaining schemaVersion 1 profile (`codex.yaml`) to v2, then delete `src/lib/legacy-profile-adapter.ts`, the v1 keys in `common.yaml` and the v1 test fixtures.
