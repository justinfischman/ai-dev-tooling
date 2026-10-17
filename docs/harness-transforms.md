# Declarative harness transforms

Canonical definitions describe agents, skills, rules, commands, MCPs and component
bundles. Native field names, native permission layouts and client-specific value
conversions belong in `src/harnesses/<name>.yaml`. The renderer interprets the same
expression language for every profile; it does not dispatch on a client name or
MCP dialect. Canonical definitions remain identical across harnesses.

Every profile follows `src/contracts/harness.yaml`. `describe harness` exposes the
contract, including recursive transform expressions. Add another package-owned
profile to introduce another harness; collections still cannot replace profiles.
A harness can map any target field name, nested object, list or value representable
by these primitives. New behavioral mechanisms or serialization formats may need
additional generic primitives; a mapping is not proof that a client implements a
feature.

## Example: OpenCode agent permissions

The optional agent `capabilities` field is a list of strings. OpenCode's profile
maps those strings into objects; there is no OpenCode permission type in the
canonical agent. A simplified profile fragment is:

```yaml
transforms:
  agent:
    fields:
      permissions:
        op: map
        from:
          op: get
          path: $agent.capabilities
        value:
          op: object
          fields:
            action:
              op: get
              path: $item
            resource:
              op: literal
              value: "*"
            effect:
              op: literal
              value: allow
```

When capabilities are absent, this mapping omits the native permissions field.
An explicitly empty list produces an empty list. Neither case invents a policy.

The actual OpenCode profile also maps client-operation aliases and normalizes
qualified MCP action names. For example, canonical `write` becomes native `edit`,
and `filesystem.read_text_file` becomes `filesystem_read_text_file`. Native
registrations use singular `resource`. OpenCode V2 applies ordered permission
entries, supports `allow`, `deny` and `ask`, and appends agent rules after shared
configuration. [OpenCode permissions](https://dev.opencode.ai/v2/docs/permissions/),
[MCP naming](https://dev.opencode.ai/v2/docs/mcp-servers/).

This profile deliberately emits capability grants with `resource: "*"`; it does
not create a deny-all baseline or turn prose task scopes into machine-enforced
restrictions. Existing global policies and native defaults still apply. Conditional
capability requirements remain instructions, not runtime predicates. Capabilities
for cross-agent messaging/waiting have no verified native permission binding;
the profile reports those as unmet binding requirements rather than inventing an
action. Unknown basic capabilities fail with an explicit mapping error.

Codex and Claude Code do not get this field. Their profiles may project the same
canonical capability data into whatever native structures they support.

## Expressions

Expressions are typed data, never JavaScript, shell snippets or evaluated strings.
Each uses an `op` tag and validated arguments:

| Operation | Arguments | Behavior |
| --- | --- | --- |
| `get` | `path`, optional `required` | Read an input; optionally fail when missing. |
| `literal` | `value` | Emit a constant JSON value. |
| `object` | `fields` | Construct an object with arbitrary nested target paths. |
| `array`, `concat` | `items` | Build a list or concatenate lists in order. |
| `map` | `from`, `value` | Transform each list element or map value. |
| `filter` | `from`, `where` | Keep matching list elements or map entries. |
| `lookup` | `value`, `cases`, optional `fallback` | Convert names using profile data. |
| `replace` | `value`, `pattern`, `replacement`, optional `flags` | Apply a regular-expression replacement. |
| `matches` | `value`, `pattern` | Test a string. |
| `if` | `test`, `then`, optional `else` | Evaluate only the selected branch. |
| `eq` | `left`, `right` | Compare JSON values. |
| `not`, `string` | `value` | Invert a Boolean or stringify a scalar. |
| `keys`, `values` | `value` | Extract map keys or values. |
| `default` | `value`, `fallback` | Replace an absent/null value. |
| `omitEmpty` | `value` | Omit an empty list/map. |
| `resolve` | `value` | Resolve reserved installer resource references. |
| `fail` | `message` | Reject an unsupported configuration. |
| `note` | `message`, `value` | Report a limitation while returning a value. |

Inputs include `$definition` (also available as `$agent`, `$skill`, etc. for the
current kind), `$body` (rewritten active instructions), `$skills` (dependency skill
names), and `$paths` (path activation selectors). Inside iteration, `$item` is the
current value and `$key` is its map key or list index as a string. Nested iteration
rebinds those two variables; the canonical roots remain accessible.

A missing optional source is omitted from objects/maps/lists. Array order is
preserved. Conditions require Booleans. Invalid source types, unknown operations,
unsafe property paths, conflicting target paths and excessive nesting fail instead
of running arbitrary code. Transform sources and outputs are JSON-compatible data.

For direct copies, `name: name` is shorthand for reading `$definition.name`.
Existing `{ source: invocation.automatic, transform: not }` is shorthand for the
corresponding `get` and `not` expressions. Constants always use `literal`.

## Native output and checks

`transforms.<kind>.fields` defines native fields. Supported file encodings are
Markdown frontmatter, TOML, JSON, YAML and instruction text. `defaults` supplies
constant starting fields; explicit mappings can replace them. `checks` contains
expressions that reject or report unsupported cases, such as path activation.
`companions` uses the same mappings to produce extra YAML files. Aggregate text
outputs use owned instruction blocks at the profile's declared path.

`mcp.fields` uses the same expressions to construct each server entry. Transport
selection, environment expansion, forwarded variables, headers and unsupported
transport checks are all profile data. `mcp.path`, `alternatePaths`, `format` and
`section` describe where to merge entries. Optional `previousSections` explicitly
permits migrating owned keys from a prior section; the merger preserves unrelated
entries and refuses ownership conflicts. It does not infer migrations from a
harness's name.
