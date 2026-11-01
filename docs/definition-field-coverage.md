# Bundled field coverage and cross-harness preservation

Tools are referenced only as `$tools.<id>` or `$tools.mcp.<server>.<operation>` ([ADR-0017](adr/0017-canonical-tool-references-and-shapes.md), names per client in [tool-names.md](tool-names.md)); definitions use canonical references; consumer boundary adapters may interpret native payloads (ADR-0020).

This audit covers every current canonical package: 17 agents, 75 skills, 34 rules,
11 MCPs, one command, and one plugin (counts and the hook and profile rows re-checked against the tree on 2026-10-22), plus the bundled hook `block-dotenv-reads` (not part of the field audit), plus the owned Devlang UI sidecar
and the bundled actor/skill/rule generation examples. It describes the observed
collection, not every conceivable external native plugin or harness extension.

## Promoted structures

The earlier model preserved several operational contracts only in `annotations`.
They were not fully typed or included in active native instructions. They are now
explicit canonical fields with matching TypeScript and YAML validation:

| Observed source structure | Canonical field | Observed coverage |
| --- | --- | --- |
| Agent `tool_requirements.required` | `capabilities[]` group without `when` | All 17 agents; 81 required selectors |
| Agent `tool_requirements.conditional[].tools` | `capabilities[]` group with `when` | 58 conditional groups |
| Conditional `when` and `limits` | Same named fields in each capability group | All 58 groups |
| Agent input/output descriptions | `inputs`, `outputs` | All 17 agents |
| Agent resource descriptions | `resourceRequirements` | All 17 agents |
| Agent read/write/execute/delegate scopes | `permissions.read/write/execute/delegate` | All 17 agents |
| Skill `metadata.opencode/autoinvoke` | `invocation.automatic && invocation.alwaysInPrompt` (missing flag is false) | All skills |
| Skill UI display name, description and prompt | `interface.displayName/shortDescription/defaultPrompt` | Devlang |
| Rule client-scoped on-demand/path flags | `activation.mode` and `activation.paths` | All 34 rules; duplicate flags removed |
| MCP discovery scope | `scope` | Five MCPs |
| Nested workflow input and result shapes | Recursive `JsonSchema` / `inputSchema` | All 75 skill schemas |
| Command argument entries | `arguments[].name/description/required` | The bundled command |
| Plugin component references | `components[]` | The bundled plugin |
| Hook `events[].name/outcome`, `selector`, `effects` (seven values), `handler.type/command/args/cwd/timeoutSeconds/onError`, `onUnsupported` | `HOOK.yaml` | `block-dotenv-reads`; every event and effect cell by `tests/hook-*.test.ts` |

Every required or conditional agent selector must also be declared in its
`capabilities` list. Nested requirements and permission strings are validated.
Known behavioral fields in annotations are rejected. The bundled collection no
longer needs annotations to represent any of its observed fields.

Recursive schema types cover object properties, named definitions, required keys,
array items, composition, references, enums, constraints, conditions, and annotation
keywords, including nested result/evidence records. Invalid types, negative sizes,
malformed patterns, and wrongly shaped nested entries fail validation. This validates
the input-schema document; the installer does not execute a skill's input validation
against arbitrary user task data.

The Devlang UI sidecar was folded into its canonical skill definition. Codex's
`agents/openai.yaml` is now generated. Native companion files are no longer authored
as a second version of the skill. The bundled authoring examples now generate
AGENT.yaml, SKILL.yaml, and RULE.yaml with these same canonical structures.

## One shared harness definition

`HarnessDefinition` in `src/types.ts` is the shape of every profile. The single
schema `src/contracts/harness.yaml` validates Codex, Claude Code, and OpenCode.
Profiles differ only in values: native paths, field mappings, readable object references and item templates, defaults,
companion files, and which fields have no native enforcement.

Each profile declares the same sections:

- `schemaVersion`, `name`, and `canonicalPath`.
- `transforms.skill/rule/agent/command`, using the same transform schema.
- `plugin` and `mcp`, using shared section schemas.
- `hooks`: `mode`, `resourcePath`, `notes`, `config` (with `otherSources`) or `file`, and per event `native`, `effects`, `outcomes`, `effectOutcomes`, `selector`, `matcherJoin`, `denyPrecedence`, `input`, `output`, `snippet`.

Mappings can select canonical nested fields, construct lists and objects, select reusable
conversions, and emit constants. See [harness transforms](harness-transforms.md). Codex skill companions and Claude Code frontmatter derive from
`invocation.automatic`; the OpenCode profile lists a skill only when it is also `alwaysInPrompt`, so
installed skills stay out of OpenCode's context by default. Inspect this shared
schema with `ai-dev-tooling describe harness`; inspect populated profiles with
`ai-dev-tooling harnesses`.

## Preservation versus native enforcement

The source definition is harness-independent. Every rendered package includes a
byte-identical derivative YAML copy under its profile's `canonicalPath`. Tests
compare the parsed definitions and bytes across all three harnesses and verify that
rendering never mutates the source.

Skills, agents, rules, and commands also include the structured canonical contract
in their active native instructions. Inputs, outputs, resource requirements,
conditional limits, permission scopes, nested schemas, and command arguments remain
visible to the executing actor. Native mappings supplement this portable contract. Hooks carry no `nativeFields`: the portable runner enforces `timeoutSeconds`, `onError` and `cwd` on every client (regression tests: `tests/hook-*.test.ts`).

Descriptive permissions are not native permission grants. MCP `scope` values are
discovery categories, not an installation scope or access policy. Fields that lack
native enforcement are derived from each contract's `nativeFields` and produce explicit
notes when present. Unsupported transport or path-rule transformations still fail
rather than silently broaden behavior. The identical canonical definition does not
imply identical capabilities in every host runtime.

The verified native invocation mappings follow the official
[Codex skill metadata/policy](https://learn.chatgpt.com/docs/build-skills),
[Claude Code invocation controls](https://code.claude.com/docs/en/skills), and
[OpenCode skill metadata](https://opencode.ai/docs/skills/).

## Regression evidence

`tests/definition-preservation.test.ts` covers the inventory above, rich nested
fixtures, shared profile validation, native invocation/UI mappings, annotation
rejection, recursive input schemas, and every bundled definition's outcome against
every harness. Unsupported outcomes must match a known explicit incompatibility.
Package tests verify that these schemas ship and remain inspectable outside the
checkout. Updated installation state uses schema 4 (per harness; schema 3 is migrated); use a fresh artifact root for
older snapshots rather than implicitly adopting their incomplete contracts.
