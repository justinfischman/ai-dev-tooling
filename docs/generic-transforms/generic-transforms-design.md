# Generic render transforms: design

**STATUS: IMPLEMENTED, NOT OPEN (2026-12-02).** The design shipped on branch worktree-generic-render-transforms (see docs/generic-transforms-handoff.md STATUS). Known corrections live in docs/harness-transforms.md, not here.

Scope: claude-code and opencode; codex.yaml is out of scope and keeps working through the old-schema adapter. Execution plan: docs/generic-transforms-plan.md.

Purpose (user context): the tool removes guesswork when installing and using tools across harnesses from the same shared configs. Everything is generic: agent, skill, rule, command, mcp and bundle are each declared the same way, with a specification of where the item is placed and how it is rendered. Profiles must be easy to create and recreate.

## 1. Per-kind code today
- src/lib/render.ts:17-31 entryTarget/resourceTarget branch on mcp, bundle, rule on-demand
- render.ts:50 entrypoint exclusion mcp/bundle; :97 effectiveTools only for agents; :118-128 bundle/mcp early exits; :134 rule "Applies to"; :145-146 activation check and on-demand aggregate exemption; :163-172 companions, final mcp config push
- src/models/harness.ts:38 consumesAgentTools regex; :47 TOOLS binding; :71-76 forScope enumerates onDemandPath/companions/mcp.path/bundle.resourcePath by name
- src/lib/harness.ts:14 contentKinds; :36 whitelist of kind-specific keys; :81 advisory scan of transforms+mcp+bundle; :122-131 separate bundle/mcp parsing
- src/types.ts:7-10 ContentKind; :36-81 FileTransform.{aggregate,embedContract,onDemandPath,companions,supportedActivations}, HarnessDefinition.{bundle,mcp}
- src/lib/capabilities.ts:41 grantsOf only for skill and rule

## 2. Objects
- Contract (existing): fields, nativeFields.
- HarnessProfile (existing Harness): scopes, tools, canonicalPath, usage, `transforms` map kind -> TransformEntry; chooses entry (then first matching variant); forScope.
- TransformEntry (new): kind base plus ordered `variants` ({when, overrides}), `resources` {path, mappings}, `bindings`, `note`, ordered `outputs`; matches(item), emit(item).
- Output (new): PathTemplate, sink, encoding, content, fields, defaults, append, contract, related, entrypoint, sink options.
- PathTemplate (value object): expand(vars), mapped(scopeMappings) -> new template. forScope maps every template; no enumeration.
- Binding provider (named, generic, registered in src, selected only by profile): e.g. TOOLS -> effectiveTools; also emits unmapped-tool notes.
- Sink interface accept(record)/finish(projection): FileSink (occupied set, collisions, .ai-dev-tooling overlap), AggregateSink (sections per path -> managed block), MergeSink (keyed entries per file+section -> projection.configs with format, section, alternatePaths, previousSections).
- PathRegistry (extracted from render.ts:46-81): logical source path -> installed path; link rewriting.
- Renderer: no kind knowledge. Loop: canonical copy, resources, entry.emit, sinks.finish. A kind with no profile entry => error `<id>: profile has no transform entry for <kind>` (suggesting an entry); an unhandled value within a kind follows section 12.1 (concrete base: fallback note; abstract base: error).

## 3. Schema
`transforms` has one entry per kind: the entry is the base definition (path, sink, encoding, content, fields, outputs). Under it an optional `variants:` ordered map keyed by a required name (`<name>: {when, ...overrides}`) is merged field-by-field over the base; `when` uses the existing boolean engine with `$<kind>` bound; the first matching variant wins and states only what differs; no match means the base applies. All outputs of the resulting definition are emitted (replaces companions). Profile-wide values such as the harness folder are the top-level variable `dir:` (for example `dir: .opencode`), used as `{dir}` and resolved by the same resolver as `{name}`, `{kind}`, `{id}` and `$<kind>.<field>`; it is unrelated to `scopes.<scope>.root` (the install root per scope, src/harnesses/opencode.yaml:5-9). Top-level `bundle` and `mcp` blocks are removed in the v2 schema. A rendered output always holds the full filled-in content (fields mapped, body present); `contract: omit` only controls whether the raw canonical YAML is also embedded. The full key table and TypeScript shapes are in docs/generic-transforms-plan.md section 4a.
Entry keys (on the kind entry; variants override them field by field): `variants`, `resources` {path, mappings}, `bindings`, `note`, `outputs`, plus the single-output shorthand (output keys directly on the entry). `coverage` is not a profile key; it is an annotation in the kind contract (decision 29).
Output keys: path, alternatePaths (merge), sink file|aggregate|merge or a name from `sinks:` (default file), encoding (inferred from extension; aggregate outputs infer `text`, src/lib/harness.ts:27-30, so the aggregate examples below omit `encoding`), content body|definition|none, fields, defaults (existing directives), append [{when,text}] (text is a string using the existing scalar `{$ref}` interpolation, or a `$join` directive object, decided in plan 4a), contract embed|omit, related (Required-instructions link list), entrypoint (replaces ['mcp','bundle'] exclusion), index (capsule index file, decision 27), merge options section/key/format/previousSections/actions, aggregate option heading.

### opencode in full
```yaml
transforms:
  skill:
    resources: { path: .opencode/skills/{name} }
    outputs:
      - path: .opencode/skills/{name}/SKILL.md
        entrypoint: true
        fields:
          name: $skill.name
          description: $skill.description
          metadata.opencode/autoinvoke: $skill.invocation.automatic && $skill.invocation.alwaysInPrompt
  command:
    resources: { path: .opencode/command-resources/{name} }
    outputs:
      - path: .opencode/commands/{name}.md
        entrypoint: true
        fields: { description: $command.description, agent: $command.agent, model: $command.model }
  agent:
    resources: { path: .opencode/agent-resources/{name} }
    bindings: { TOOLS: { provider: effectiveTools } }
    outputs:
      - path: .opencode/agents/{name}.md
        entrypoint: true
        defaults: { mode: subagent }
        fields:
          description: $agent.description
          model: $agent.model
          permissions:
            $from: $agent.TOOLS[].native.permission[]
            $use: { action: $this, resource: "*", effect: allow }
  rule:
    resources: { path: "{dir}/rules/{name}" }
    outputs:
      - path: "AGENTS.md"
        sink: aggregate
        heading: "## {name}"
        entrypoint: true
        append:
          - when: $rule.activation.mode == 'paths'
            text: { $join: $rule.activation.paths, with: ", ", prefix: "Applies to: " }
    variants:
      on-demand:
        when: $rule.activation.mode == 'on-demand'
        outputs:
          # index: AGENTS.md is enabled later together with `!= 'always'` (decision 27); not in the byte-identical refactor
          - { path: "{dir}/rule-capsules/{name}/RULE.md", sink: file, entrypoint: true, fields: {} }
  mcp:
    resources: { path: .opencode/mcp-resources/{name} }
    sink: opencodeConfig   # named sink: path opencode.json, alternatePaths, merge options (decision 3)
    content: none
    variants:
      stdio:
        when: $mcp.transport.type == 'stdio'
        fields:
          type: local
          disabled: $mcp.disabledByDefault
          command: [$mcp.transport.command, $mcp.transport.args[]]
          environment: $mcp.transport.env
      http:
        when: $mcp.transport.type == 'http'
        fields:
          type: remote
          disabled: $mcp.disabledByDefault
          url: $mcp.transport.url
          headers: $mcp.transport.headers
  bundle:
    note: "{id}: installed as a portable dependency bundle; native plugin packages are not generated."
    resources: { path: .opencode/bundles/{name} }
    outputs:
      - { path: .opencode/bundles/{name}/BUNDLE.yaml, encoding: yaml, content: definition, related: false }
canonicalPath: .opencode/definitions/{kind}/{name}.yaml
```
claude-code: same shape (its mcp base is abstract with stdio, http and sse variants, so an unhandled transport errors; state verified against the profile in Phase 4). skill/command/agent fields move unchanged (agent keeps `tools: {$from: $agent.TOOLS[].native.allow[], $unique: true}`); rule: on-demand entry -> .claude/rule-capsules/{name}/RULE.md fields {}, default entry -> .claude/rules/{name}.md with `paths: $rule.activation.paths`, no append; mcp: three entries (stdio/http/sse) to .mcp.json, section mcpServers, actions env "${<arg>}"; bundle -> .claude/bundles/{name}/BUNDLE.yaml.

## 4. claude-code byte-identity (hard gate; opencode is reviewed, decision 32)
Gate scope: claude-code files, plus install/connect stdout, notes and error strings, must be zero-diff. Opencode is still diffed against the baseline, but a difference is reviewed and justified, not a failing gate. Bytes come from unchanged deriveFields, encoders, link rewrite, RuleSection aggregation, config-merge entries and final file sort; only call sites move. PathTemplate.mapped reproduces the longest-prefix rule (models/harness.ts:62-69) for every template (keeps .mcp.json -> .claude.json globally). Corner cases: on-demand capsule fields {} equals today's omitted `paths`; contract default omit equals shipped embedContract:false; related-links use entrypoint outputs (capsule path for on-demand, AGENTS.md for aggregate, none for mcp/bundle); "Applies to" becomes profile choice via `append` (opencode) vs native paths field (claude-code); advisoryFields scans only entry `fields` (not when/append); the advisory note keeps its text, with the suffix " and instructions" only when a transform for that kind exists today (render.ts:101), which becomes "the kind has a body-content output"; mcp and bundle notes keep today's wording ("preserved in the canonical contract; this profile ..." for kinds without a transform, render.ts:101; bundle: "installed as a portable dependency bundle; native plugin packages are not generated.", render.ts:119); merge ordering by item id, single configs push; same collision error strings.

## 5. Special cases
on-demand rules: `on-demand` variant with own path; always/paths opencode rules: aggregate base, paths via append; a value no variant handles follows 12.1 (concrete base: fallback note; abstract base: error), there is no separate "unsupported" state; capsule index: generated list (name, description, capsule path) built as an aggregate-sink section (decisions 1, 27), built in the refactor but not enabled in opencode until the later `!= 'always'` step; the dependency link list (related + entrypoint) stays separate; mcp: merge sink; bundle: ordinary entry with content: definition; agent tools: bindings.TOOLS, any kind may declare.

## 6. Migration, pilot, verification
Migration phases, baseline commands, verification and rollback are written once in docs/generic-transforms-plan.md; this design doc does not repeat them. The migration must keep claude-code output byte-identical and diff opencode against the baseline with reviewed differences (decision 32); gates compare files and install/connect stdout, notes and error strings.

Migration state (decisions 28, 34 and plan section 5): the renderer reads only one internal typed model. A profile is read by one of two loaders that both produce it: new-shape entries directly, old-shape entries through the adapter. New-shaped entries are allowed per entry inside `schemaVersion: 1` files during migration (detection is per entry); top-level `dir:`, `sinks:`, `extends:` and `import:` are valid only in `schemaVersion: 2`, so the pilot uses literal paths until a profile bumps to v2. Rule per `transforms.<kind>` entry: old-shaped iff it has any old-only key (`aggregate`, `embedContract`, `onDemandPath`, `companions`, `supportedActivations`, `resourcePath`, `resourceMappings`) or, in a `schemaVersion: 1` file, none of the new-only keys (`outputs`, `variants`, `sink`, `resources`, `bindings`, `content`, `contract`, `index`, `note`, `append`); an entry with both kinds of key is an error. Top-level `mcp:`/`bundle:` blocks are lowered into `transforms.mcp`/`transforms.bundle` unless that entry already exists (then an error). `schemaVersion: 2` files accept new shapes only; old-only keys and top-level `mcp:`/`bundle:` are errors that name the replacement. Old `embedContract` default true lowers to `contract: embed`.

## 7. Compatibility costs
transforms becomes a map keyed by kind (all six kinds, one entry each) and bundle/mcp blocks vanish from the v2 schema (`schemaVersion: 2`; profiles are package-owned; the synthetic fixture gets a v2 sibling first, the old one stays until only the adapter needs it); `contract: omit` becomes the default (flips embedContract default); codex.yaml (old schema incl. supportedActivations) keeps working through the retained adapter, which blocks removing the old fields from the types until codex migrates.

## 8. Risks
Needs a `$join` directive (decided; absent today, src/config-types.ts:5-17); when on absent fields must evaluate false; merge ordering/previousSections is the likeliest byte-diff source (check opencode.json, .mcp.json first); unmapped-tool note order; variant order is significant (first match wins; warn on a variant that can never match); advisory scan change; a silent fallback to the concrete base could hide a wrong rendering, hence the visible note (decision 22).

## 9. Decisions (user, recorded)
1. Capsule index: yes. A generated list (name, one-line description, capsule path) is a section template on an aggregate sink (for example the AGENTS.md sink gets an `index` section built from on-demand rule entries). Replaces the "no separate index" note in section 5. Timing: see decision 27 (built now, enabled in opencode later).
2. The old-schema adapter stays for now because codex.yaml still uses it. Section 6 item 6 no longer deletes it; item 2 keeps it; codex stays out of scope and unverified.
3. Repeated sink options use a named top-level `sinks:` map, not YAML anchors. An output says `sink: opencodeConfig`; the map holds format, section, key, previousSections, actions, alternatePaths. Section 10 proposes more shared settings.
4. `contract: omit` is the default; `embed` is opt-in per output.
5. A generic `effectiveTools` binding provider registered in src/ is accepted; the profile selects it by name (`bindings: { TOOLS: { provider: effectiveTools } }`).

6. Defaults layer replaced by base plus variants: each kind entry is the base, `variants:` (ordered, first match wins) override field-by-field; `{dir}` is a plain variable (10.1).
7. Precedence: variant, then kind base, then contract default. A rendered output always has full content; `contract: omit` only controls embedding the raw canonical YAML.
8. Contracts never supply a harness location; location comes from the profile. In this refactor profiles state `encoding` (else inferred from the extension) and `content` (default `body`) explicitly; a contract-supplied neutral render shape is BACKLOG (section 14). A kind with no profile entry fails with a message naming the kind and a suggested entry (10.2).
9. `extends:` is in scope; importable presets use `import` (decision 16). `tools --init-profile` is wanted but later (10.5).
10. Capsule index format A, declared by any output with `index: <aggregate file>` (10.2a).

11. During the migration the opencode rule variant uses `when: $rule.activation.mode == 'on-demand'` (output equal to today's). Switching to `!= 'always'` with the index is the deliberate, reviewed plan phase of decision 32 (this decision no longer implies a byte-identity gate for opencode).
12. `extends:` merges a child entry field by field over the parent entry.
13. Single-output shorthand (`path`/`fields` directly on the entry) is accepted.
14. A variant's `outputs` replace the base `outputs` list.
15. All six kinds live under `transforms:` with one entry shape; metadata stays top-level; no `mcp:`/`bundle:` blocks or reserved keys in the target schema; codex still uses the old layout via the adapter.

16. Preset sharing directive is `import` (not `$use`, which is the per-element projection at src/config-types.ts:6,13).
17. Coverage (section 12) is derived by default from enum fields and `oneOf` branches of the kind contract. Where it lives and how a field opts out or gives values: decision 29 (supersedes the earlier `coverage:` list). `values:` may only reference data the tool already has (other fields of the contract, or a shared enum under `$defs` in common.yaml). No `$registry`; a dynamic source can be added later if needed.
18. Removal in `extends:` uses `$remove: true`, consumed by the extends merge (deriveFields never sees it); a `$remove` with nothing to remove is a validation error. `null` is never a removal marker; it stays a plain literal and keeps its meaning for mcp.actions (src/contracts/harness.yaml:142-146). `$remove` works on a whole kind (`bundle: { $remove: true }` under `transforms:`), a variant, an entry key, and an inherited native field inside `fields`. Removing a kind makes it unsupported: installing such an item fails naming the kind and the profile. Coverage is re-checked after the merge.
19. `variants` is an ordered map keyed by a required name; first match wins; a child merges a same-named variant field by field and appends new names after the parent's; names must not look like integers.

20. Preset `import:` resolution: by id among registered extensions (decision 30; supersedes the earlier relative-path lookup); presets may import presets (cycles rejected at validation); presets may not use `extends:` (whole profiles only). Constraint: nothing extra for new users or developers; `import:` is optional, and shipped profiles and presets need no registration step.
21. Abstract bases are automatic, with no marker: a kind entry with no `path` and no `fields` of its own is abstract, and the coverage check does not count it as covering values that no variant handles (for example mcp `sse` in the opencode example). No `abstract:` or `$abstract:` key.

22. A concrete base (has `path` or `fields`) is the DEFAULT for any value no variant handles, so a new enum value never breaks an existing profile. The fallback is non-fatal but visible: render adds a note naming the item and the value (the existing portability note mechanism: `projection.notes`, src/lib/render.ts:101,119,154-155; a `note` key on the entry), and `tools --check` lists fallbacks as information.
23. An abstract base (no `path` and no `fields`) is strict: values no variant handles are errors. Use abstract only where no sensible default exists (mcp `transport.type`: a stdio command cannot be rendered as an http url).
24. The hand-written `supportedActivations` check (src/lib/render.ts:145) is removed; unhandled values follow the concrete/abstract rules of section 12.1; strictness is the profile author's choice.
25. Scheduling: the opencode switch to `!= 'always'` with the index happens in plan Phase 8 on this branch, after the migration phases (not in the earlier refactor phases, decision 32); the base-component contract refactor and `tools --init-profile` are BACKLOG (section 14).
26. The other session's uncommitted partial work in the main checkout (branch feature/opencode-paths-on-demand: an `onDemandActivations` list in common.yaml, harness.ts, render.ts) is superseded by this design; it must not be merged. Not verified here: that branch was not inspected.

27. Capsule index timing: the mechanism (`index:` output key, generated `## on-demand-rules` section) is built and tested with the synthetic fixture during the migration, and opencode's profile does not declare `index:` until the dedicated plan phase of decision 32.
28. Rollback: one WIP commit per phase on branch worktree-generic-render-transforms, local, never pushed (user approved). Commits end with the attribution line given by the harness at commit time. WIP commits are removed from the final history only if the user asks. Migration-state rule: section 6.
29. Coverage lives in the kind contract as an annotation on the field: a property named `coverage` (no `$` prefix; it is not a directive) inside the field's schema. Default: derived for every enum field and `oneOf` discriminator; a field may opt out (`coverage: false`) or give values inline (`coverage: { values: [...] }` or a reference to a shared `$defs` enum). Contracts stay harness-neutral (it names values, never locations). Pilot check: the contract schema sites (the kind contract, and the transform schema in src/contracts/common.yaml:328-349) must accept the extra property; if they do not, fix the schema or loader, never drop the contract property (src/lib/contracts.ts:95-108 is item-data validation, not the schema loader). The `$defs` ref form is illustrative until the pilot confirms the loader.
30. Registered extensions: `extends:` and `import:` resolve only registered extensions, by id. Profiles and presets shipped in the package auto-register (src/harnesses/*.yaml and presets next to them). A profile passed with `--profile <file>` registers itself and its sibling presets (the `presets/` folder next to the file). Anything else registers explicitly by path through the options `--register-profile <file>`, `--register-preset <file>` and `--register-kind <file>` (repeatable; names decided by the user; added to src/cli.ts and docs/cli.md in the plan's additive extension phase); presets next to a registered profile register automatically. An unknown id fails with an error that names the id and how to register it. Extending an old-schema profile (codex, `schemaVersion: 1`) is not allowed in v1. Merge: maps merge by key, lists replace, `$remove` only on map keys. The same rule applies to kinds: `transforms` accepts only registered kinds (the six built-in contracts; a custom kind contract registers by path).
32. Byte-identity: claude-code stays a zero-diff hard gate (files plus install/connect stdout, notes and error strings). Opencode is no longer required to be byte-identical (the user removed all tools from their opencode install); its baseline is still diffed and each difference is reviewed and justified. Opencode output paths must stay FUNCTIONAL: `AGENTS.md` and `opencode.json` are literal install-root paths, not under `{dir}` (opencode reads AGENTS.md at the root), and `pathMappings` are applied after `{dir}` expansion (global maps `.opencode` to `.`, opencode.yaml:8-9). Because the gate is relaxed, the original goal is its own plan phase after the migration: enable the capsule index and `when: $rule.activation.mode != 'always'` in opencode.yaml, measure AGENTS.md size before/after on `--bundled --all`, and record the reviewed diff. This is a deliberate, reviewed change, not a refactor side effect.
33. Codex stays out of scope but working: the old-schema adapter lowers codex `supportedActivations` into an ABSTRACT rule base plus one variant per listed mode (`when: $rule.activation.mode == '<mode>'`), so an unlisted mode (`paths`) fails through the coverage check with the existing text "Profile cannot preserve path-scoped rules" (render.ts:145 message kept as the coverage error text for lowered entries). codex.yaml is not rewritten. Gate: a smoke check only (loads; still fails on path-scoped rules); no baseline diff.
34. Entry shape rules: shorthand output keys on a variant lower to a single-output list and merge field by field over the base's single output (valid only when the base has exactly one output); if either side uses explicit `outputs`, the variant's `outputs` replace the base's. Sink options are flat keys (`format`, `section`, `key`, `alternatePaths`, `previousSections`, `actions`), also in a sink output. Concrete = the entry's own `path` or `fields` (an entry or variant output that only references a sink with a `path` is not concrete).
35. Body assembly and defaults (byte identity): body, then `append` text each preceded by `\n\n` (today's "Applies to" line, render.ts:134-135; conditional only on its `when`), then the contract embed when `contract: embed` (render.ts:139), then the related links (render.ts:140-146). Defaults: `content: body`, `sink: file`, `contract: omit`, `entrypoint: false`, `related: true` for outputs that are entrypoints and false otherwise (bundle and mcp outputs are not entrypoints, matching render.ts:50), `heading` none.
36. Backlog items are listed in section 14, each tagged BACKLOG; nothing deferred is dropped.

31. `dir:` replaces the earlier proposed `root:`. A top-level profile variable `dir:` used as `{dir}`; `scopes.<scope>.root` is unrelated (opencode.yaml:5-9). Idea, UNVERIFIED: derive each scope's global `pathMappings` from `dir` (opencode global maps `.opencode` to `.`, opencode.yaml:8-9; claude-code maps `.mcp.json` to `.claude.json`) so one edit of `dir` suffices. It may not be derivable for every mapping; the plan investigates it in the forScope phase and keeps explicit pathMappings if not.

Example of decision 3 (opencode mcp, replaces the two repeated blocks in section 3):
```yaml
sinks:
  opencodeConfig: { sink: merge, path: opencode.json, alternatePaths: [opencode.jsonc], format: json, section: mcp.servers, previousSections: [mcp], key: "{name}", actions: { env: "{env:<arg>}" } }
```
Each mcp entry then has `outputs: [{ sink: opencodeConfig, content: none, fields: {...} }]`.

## 10. Goal: easy-to-create harness profiles
Purpose: remove guesswork from installing and using tools with any harness through shared configs. agent, skill, rule, command, mcp and bundle are all generic: each has a specification of where it is placed and how it is rendered, declared the same way.

### 10.1 Base plus variants (no defaults layer)
The profile's entry for each kind (rule, mcp, skill, agent, command, bundle) is the base definition. `variants:` is an ordered map keyed by a required name, `<name>: {when, ...overrides}` (names must not look like integers); each is merged field-by-field over the base, first match wins, and a variant states only what differs. Precedence: variant, then kind base, then contract default. "Output" is the word for one rendered file (or one slice of a shared file); it is not a precedence level. A rendered output always contains the full filled-in content (fields mapped, body present); `contract: omit` (default) only controls whether the raw canonical YAML is also embedded.
- Profile-wide values: `dir` is a top-level variable (`dir: .opencode`), used as `{dir}` and resolved by the same resolver as `{name}`, `{kind}`, `{id}`, `$<kind>.<field>` (decision 31). It is not a layer; changing the harness folder is one edit (plus pathMappings, see decision 31).
- Reuse: `extends: <profile id>` lets a profile extend a registered profile (entries and `sinks:` are inherited; maps merge by key, lists replace, decisions 12 and 30); importable preset files share entries (section 13). A variant's `outputs` replace the base `outputs` list (decision 14).
- Only profile metadata (name, dir, scopes, usage, extends, import) is top-level. All six kinds, mcp and bundle included, are entries under `transforms:` with the same shape; the old top-level `mcp:` and `bundle:` blocks are not part of the target schema and no key is reserved for them. The retained old-schema adapter (decision 2) still reads the old layout for codex.
- Repeated settings go in the named `sinks:` map (decision 3).
Opencode rule, base plus variant (illustrative, not run; opencode keeps literal install-root paths, decision 32):
```yaml
transforms:
  rule:
    path: "AGENTS.md"
    sink: aggregate
    variants:
      on-demand:
        when: $rule.activation.mode == 'on-demand'
        path: "{dir}/rule-capsules/{name}/RULE.md"
        sink: file
        # index: AGENTS.md   <- enabled later with `!= 'always'` (decision 27)
```
Today opencode puts `paths` rules into AGENTS.md with an "Applies to" line (opencode.yaml:88-95 lists always, on-demand, paths), so the migration uses `== 'on-demand'` and no `index:` (output equal to today's). Switching to `!= 'always'` and enabling `index:` is the deliberate, reviewed plan phase of decision 32 (decisions 11, 27). The examples in 10.3 and 13 below that say `!= 'always'` or `index:` show that later shape.

### 10.2 Contract defaults (neutral render shape only; decided, decision 8)
Contracts never supply a harness location; the location always comes from the profile's `path` and `{dir}`, and in this refactor profiles state `encoding` and `content` themselves (decision 8; a contract-supplied neutral render shape is BACKLOG, section 14). Contracts stay harness-neutral (no native field names, no folders). A kind with no profile entry fails with a message naming the kind and a suggested entry, for example `acme.yaml: no transform entry for kind "command". Add under transforms: command: { path: "{dir}/commands/{name}.md" }`.

### 10.2a Capsule index (format A)
Any output may declare `index: <aggregate file>`; the mechanism is not rule-specific. Built in the refactor, enabled in opencode later (decision 27). The aggregate file gets a section `## on-demand-rules`, placed LAST in the aggregated block (after all rule sections), with the intro line `Load a rule below when its description matches the task:`, then one line per indexed output in item-id order: `- <name> — <description>[ (applies to: <globs>)] → <path>`, where the description is cut at about 100 characters on a word boundary with a trailing `…` when cut. Estimated ~150 B per line, ~3 KB for 19 rules (unmeasured).

### 10.3 Minimal example profile (new harness, all six kinds)
```yaml
schemaVersion: 2
name: acme
dir: .acme
sinks: { cfg: { sink: merge, path: acme.json, format: json, section: servers, key: "{name}", actions: { env: "${<arg>}" } } }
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
    fields: { description: $agent.description, tools: { $from: $agent.TOOLS[].native.allow[] } }
  rule:
    path: "{dir}/AGENTS.md"
    sink: aggregate
    variants:
      capsule: { when: "$rule.activation.mode != 'always'", path: "{dir}/rule-capsules/{name}/RULE.md", sink: file, index: AGENTS.md }
  mcp:                       # abstract base: no path, no fields, so an unhandled transport is an error (12.1)
    sink: cfg
    content: none
    variants:
      stdio: { when: "$mcp.transport.type == 'stdio'", fields: { command: $mcp.transport.command, args: $mcp.transport.args } }
      http: { when: "$mcp.transport.type == 'http'", fields: { url: $mcp.transport.url } }
  bundle: { path: "{dir}/bundles/{name}/BUNDLE.yaml", encoding: yaml, content: definition }
```
The 10.3 profile is illustrative, not run: its `!= 'always'` variant with `index:` is the later shape (decisions 11, 27), and the plan's integration phase must load it with the real loader and correct this text to what the loader accepts. Single-output entries put `path`, `fields` etc. directly on the entry (sugar for one entry in `outputs`). In this refactor a profile states locations, field mappings, merge options and, where the default (`content: body`, encoding inferred from the extension) is wrong, `content`/`encoding`. Target (BACKLOG): only locations, fields and merge options. Not yet run against a loader.

### 10.4 Validation messages
`tools --profile <file> --check` (the flag already exists: src/cli.ts:24,150; loader src/lib/harness.ts:155; today it checks tool names, the messages below are proposed) validates a profile file without installing. Each error names the profile file, the field path, what is wrong and how to fix it, for example:
- `acme.yaml: transforms.mcp.sink: unknown sink "cfgg"; defined sinks: cfg. Fix the name or add it under sinks:`
- `acme.yaml: no transform entry for kind "command" (kinds present: skill, agent, rule, mcp, bundle). Add under transforms: command: { path: "{dir}/commands/{name}.md" }`
- `acme.yaml: transforms.agent.fields.tools: unknown binding "$agent.TOOLSS"; known: TOOLS`
- `acme.yaml: transforms.command.path: unknown variable {nme}; allowed: {dir} {kind} {name} {id}` (`{id}` is the item id, the value render.ts:119 prints today; as a template variable it is new)
- `acme.yaml: extends: unknown profile "opencod"; registered: claude-code, opencode. Register a file with --register-profile <path>`
Also warn on variants that can never match (an earlier variant with no `when` or a superset condition) and on a kind with fields that no output can carry.

### 10.5 Scaffold command (BACKLOG; wanted, later; not first pass)
`tools --init-profile <id> [--from <profile>]` would write a starter file like 10.3 with comments. Not designed; scheduled after the first pass.

## 11. Open questions
Implementation checks for the pilot (not user questions): (1) coverage derivation must handle `const` per `oneOf` branch and mixed `const`/`enum` (rule `activation.mode`, mcp `transport.type`); (2) the contract schema sites (kind contracts, and the transform schema in src/contracts/common.yaml:328-349) must accept the `coverage` annotation (decision 29); src/lib/contracts.ts:95-108 is item-data validation, not the schema loader; (3) whether global pathMappings can be derived from `dir` (decision 31, UNVERIFIED); (4) the `$join` directive does not exist in src (config-types.ts:5-17 lists from, use, map, key, else, unique, default, required, when, assert, into) and must be added generically; (5) whether contract changes require regenerating generated artifacts (`npm run check` runs generate-tools --check and generate-tool-names --check; UNVERIFIED that contracts feed them).

No user questions remain open. All earlier open questions are resolved in section 9, decisions 1-36.

## 12. What a profile must define
### 12.1 Base and variants: concrete and abstract (canonical wording; the plan points here)
**Base and variants.** Every kind in a profile has a base, which says how that kind is rendered by default. Variants are named exceptions; each has a `when:` condition and states only what differs from the base.
**Concrete base (default, never breaks).** A base with its own `path` or `fields` handles every item. If an item has a value no variant mentions (a new activation mode, a new transport), it uses the base. Nothing fails. The render adds a note naming the item and the value, and `tools --check` lists these fallbacks as information.
**Abstract base (strict).** A base with no `path` and no `fields` has no default, so only variants render. An item whose value matches no variant is an error naming the kind and the value and suggesting the variant to add. Use only where a wrong default would write something broken (an unknown mcp transport producing a bad config).
**Which to choose.** Write a concrete base unless a guessed default would be unsafe. Making a base abstract is the author's choice for strictness.

### 12.2 Coverage (decided, decisions 17 and 29)
Grounded in the real contracts. rule.yaml `activation` is a `oneOf` with `mode` values `always`, `on-demand`, `paths` (the last also requires `paths`); mcp.yaml `transport` is a `oneOf` with `type` values `stdio`, and `http`/`sse` (an enum in one branch). Both already declare their native-mappable optional fields in `nativeFields` (rule: `activation.paths`).
Rule (decisions 17, 29): coverage is derived by default from the enum fields and `oneOf` branches of the kind contract (rule `activation.mode`, mcp `transport.type`). It is declared in the kind contract, as a `coverage` annotation on the field (no `$` prefix, not a directive): absent means derived; `coverage: false` opts the field out; `coverage: { values: [...] }` or a `$defs` enum reference gives the values inline. `values` may only reference data the tool already has (fields of the contract or a shared enum under `$defs` in common.yaml). Illustrative, not run, inside src/contracts/rule.yaml: `activation: { properties: { mode: { coverage: { values: [always, on-demand, paths] } } } }`. Contract and loader changes are a plan task (plan Phase 2, pilot). The generic validator checks that every value is handled by the base entry or a variant (a `when` that tests the field, or a base that does not branch on it), re-checks after the `extends:` merge, and otherwise acts by base type as in 12.1 (decisions 22-23). Illustrative abstract-base error: `opencode.yaml: kind "mcp": transport.type "sse" matches no variant and the base is abstract. Add under variants: sse: { when: "$mcp.transport.type == 'sse'", fields: ... }`.
Today's hand-written check is `supportedActivations` (src/types.ts:46; declared in opencode.yaml:88-95 and codex.yaml:88-94, which lists only always and on-demand) with the render-time error "Profile cannot preserve path-scoped rules" (src/lib/render.ts:145). It is removed in favor of the rules in 12.1 (decision 24); mismatches surface in `tools --profile <file> --check`. The derivation detail is an implementation check for the pilot.

## 13. Extending
### 13.1 Kind contracts (what is shared today)
Today each of src/contracts/{skill,agent,command,rule,mcp,bundle}.yaml repeats its own `definition` block with `schemaVersion`, `kind` (a `const`), `name`, `description`, `version`, `dependencies`, `annotations` and, where used, `instructions`; there is no base contract. What is shared is only the `$defs` in src/contracts/common.yaml (`text`, `slug`, `id`, `strings`, `dependencies`, `stringMap`, `grants`, `capabilities`, `jsonSchema`, ...) referenced with `$ref`, plus the same `layout` shape. A base component contract (the repeated header fields defined once, each kind extending it) is a separate follow-up, to be scheduled after the user's discussion of contract shape; it is not part of this change.
### 13.2 Profiles (illustrative, not run)
```yaml
schemaVersion: 2
name: my-opencode
extends: opencode          # resolves by id among registered profiles (opencode ships in the package; decision 30)
dir: .my-opencode
transforms:
  rule:
    variants:
      paths: { when: "$rule.activation.mode == 'paths'", path: "{dir}/rule-capsules/{name}/RULE.md", sink: file, index: AGENTS.md }
  bundle: { $remove: true }
```
The child merges field by field over opencode's rule entry (decision 12): everything else is inherited, a new variant name (`paths`) is appended after the parent's variants, and a same-named variant would merge field by field. The `bundle` entry is removed with `$remove` (decision 18). Sharing entries across unrelated profiles uses preset files pulled in with `import: <preset id>` (decisions 16, 30; registered ids only); `$use` is not used because it already means a per-element projection (src/config-types.ts:6,13).

## 14. Backlog (deferred, do not lose)
- BACKLOG: contract neutral render shape. Each kind contract would supply content (body|definition|none), encoding and the field set, so a new profile states only locations, fields and merge options (reword of decision 8). Needs a contract schema addition and a loader that reads it; today profiles state them.
- BACKLOG: base-component contract refactor (13.1): define the repeated header (`schemaVersion`, `kind`, `name`, `description`, `version`, `dependencies`, `annotations`) once; schedule after the user's discussion of contract shape.
- BACKLOG: `tools --init-profile <id> [--from <profile>]` scaffold (10.5).
- BACKLOG: migrate codex.yaml to schemaVersion 2 (out of scope; then extending it becomes possible and the codex lowering of decision 33 can go).
- BACKLOG: a dynamic source for coverage `values` (no `$registry` now, decision 17).
- BACKLOG: derive global `pathMappings` from `dir` if the Phase 5 investigation (decision 31) shows it is possible but not worth doing in this change.
