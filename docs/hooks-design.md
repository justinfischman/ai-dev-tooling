# Proposed hook definition

Status: design proposal. `hook` is now an accepted definition kind (it loads, validates,
scaffolds and joins dependency closures; see [definitions.md](definitions.md)), but no
profile renders it yet. The shapes below are the original proposal; where they differ,
the implemented contract in `src/contracts/hook.yaml` wins.

A hook should be a first-class canonical package, with the same identity,
versioning, dependency closure, source snapshots and ownership as agents and skills.
A plugin can include `hook:<name>` as a component. Generated native plugin code is
an adapter artifact, not another canonical definition.

## Native mechanisms

Claude Code stores project registrations in `.claude/settings.json`, grouped by
event, matcher and handler. It supports command, HTTP, MCP-tool, prompt and agent
handlers. Commands receive JSON; decisions and failure behavior depend on the
event. Exec-form commands support an argument vector. These differences require
explicit action/event compatibility checks. [Claude Code hooks reference](https://code.claude.com/docs/en/hooks).

OpenCode V2 implements hooks through `@opencode/plugin` and `Plugin.define`.
Generated adapters belong under `.opencode/plugins/`. Its
`ctx.tool.hook("execute.before", ...)` receives tool input, while
`execute.after` distinguishes completed and failed execution. Permission evaluation
has its own callback and mutable decision. V1 plugin hook objects are not V2
implementations. [OpenCode V2 plugin API](https://dev.opencode.ai/v2/docs/build/plugins/).

The following is our proposed portable contract, rather than either client's
configuration schema.

## Package and data structure

```text
hooks/
└─ record-tool-result/
   ├─ HOOK.yaml             # required
   ├─ scripts/              # optional owned handlers
   │  └─ record-result.ts
   ├─ references/           # optional documentation
   └─ templates/            # optional owned data
```

Proposed TypeScript types reuse `DefinitionBase`, `EntityId` and portable resource
path validation. Each action and selector is a discriminated union; unknown keys
are rejected. A corresponding `src/contracts/hook.yaml` would define both the
manifest schema and the package layout, matching the other definition contracts.

```ts
type HookEvent =
  | { name: 'tool.before' }
  | { name: 'tool.after'; outcome: 'success' | 'failure' | 'any' };

type HookSelector =
  | { kind: 'all' }
  | { kind: 'operations'; names: string[] };

interface ExecuteHookAction {
  kind: 'execute';
  command: string;
  args: string[];
  env?: Record<string, string>;
  cwd: 'project' | 'package';
  timeoutMs: number;
}

interface HookDefinition extends DefinitionBase<'hook'> {
  events: HookEvent[];
  selector: HookSelector;
  action: ExecuteHookAction;
  behavior: {
    mode: 'observe';
    onFailure: 'report' | 'ignore';
  };
}
```

`operations` would use an explicit, versioned operation vocabulary resolved by
harness profiles to native names. It cannot reuse arbitrary agent capability
strings as if they were verified native bindings. An unknown operation fails
planning. The initial implementation can support only `kind: all` until those
bindings have fixtures. No native regex or shell expression is inferred.

```yaml
schemaVersion: 1
kind: hook
name: record-tool-result
description: Record completed tool calls for a local audit log.
version: 1.0.0
events:
  - name: tool.after
    outcome: success
selector:
  kind: all
action:
  kind: execute
  command: node
  args:
    - "${HOOK_PACKAGE_ROOT}/scripts/record-result.js"
  cwd: project
  timeoutMs: 5000
behavior:
  mode: observe
  onFailure: report
```

The reserved package token resolves to an owned resource directory. Existing
TypeScript helper compilation should produce portable JavaScript alongside the
handler; package validation must require the referenced runtime artifact. Environment
references stay symbolic until client runtime. Arbitrary source code is never
executed during create, validation, planning or installation.

## Translation and runtime protocol

| Canonical event | Claude Code registration | OpenCode V2 registration |
| --- | --- | --- |
| `tool.before` | `PreToolUse` | `ctx.tool.hook("execute.before", ...)` |
| `tool.after`, success | `PostToolUse` | `execute.after`, completed status |
| `tool.after`, failure | `PostToolUseFailure` | `execute.after`, error status |
| `tool.after`, any | Both post events | `execute.after`, either status |

Each adapter normalizes native input into a versioned JSON envelope on handler
stdin: `schemaVersion`, `hookId`, canonical `event`, `harness`, `sessionId`,
`projectRoot`, and a `tool` object with native name, input and optional result or
error. Preserve native details under a separate `native` property; missing client
fields remain absent. Bound input/output sizes and redact no fields silently.

The runner executes the argument vector without a shell, inherits the client
environment with explicit overrides, resolves cwd, enforces timeout, and bounds
output. In observe mode it captures handler output as diagnostics and never passes
it through as a native decision. Handler failure cannot cancel the original action;
`report` records diagnostics, while `ignore` discards them. Reporting must not
silently become model-context injection. Adapters need a tested local diagnostic
sink and must not leak event payloads into general logs.

## Boundaries and implementation order

Do not equate a stop decision with an idle notification, or a tool callback with
a permission check. Add blocking and permission-decision variants only after their
allow/ask/deny, timeout, error and retry behavior is specified and tested on both
clients. Likewise, HTTP, MCP, prompt and agent actions need separate typed variants
and a supported-event matrix; do not hide native options in `annotations` or a
free-form payload. Unsupported combinations must fail planning, never become inert
files or weaker observe handlers. Codex support needs its own documentation audit;
this proposal does not claim a compatible hook mechanism there.

Implementation would proceed as follows:

1. Add hook types, YAML schema/layout, loader, selectors, scaffold and CLI kind;
   add `hook:` dependency IDs and plugin components. Preserve existing kinds.
2. Extend the one shared harness schema with typed hook capability declarations,
   event bindings, resource paths and minimum tested client/API versions. Profiles
   with no hook support explicitly reject hook selection.
3. Implement the normalized runner and adapters. Validate the generated OpenCode
   module against the targeted SDK, not against the V1 plugin interface.
4. Extend ownership to individual hook-array registrations. Preserve unrelated
   matchers/handlers; detect duplicates and drift by owned stable IDs and values.
   Removing one definition removes only its registrations and owned files.
5. Add a bundled observation example and lifecycle tests for create, validate,
   dependency closure, render, connect, update, drift, rollback and remove. Test
   handler behavior with fixture payloads and generated adapters in isolation.

`install` still produces an isolated artifact. `connect --target` is the explicit
operation that places registrations and auto-discovered plugin modules in a
project. Neither operation starts a client or executes a handler. A later client
session may run connected hooks. Documentation and previews must make that activation
point visible.
