# ADR-0021: Six kinds, portable bundles and no installer-owned hooks

- **Status:** Accepted
- **Date:** 2026-11-01
- **Authors:** Justin Fischman

---

## Context and Problem Statement

Hooks are the client-specific capability in this installer. Supporting them required a portable runner, an event/effect
vocabulary, per-client registration templates, a normalized envelope and a handler-decision API (ADR-0012, ADR-0013,
ADR-0014, ADR-0015, ADR-0017, ADR-0018, ADR-0020). That machinery makes the universal installer own native client
behavior that belongs to the consumer that wants the guardrail. The composition-only `plugin` kind also shares its name
with native client plugin packages it never produced. The plan is `plans/plugin-to-bundle-plan.md`.

## Decision

1. **Six kinds:** agent, skill, rule, command, mcp and bundle. The hook kind is removed; the composition-only `plugin`
   kind is renamed `bundle` (`bundles/<name>/BUNDLE.yaml`, `bundle:<id>`), not kept alongside it.
2. **Lightweight bundles.** A bundle is a non-empty list of component references (including nested bundles) plus ordinary
   dependencies. It carries no runtime code, assets folder or native plugin package. Closure deduplication and cycle
   semantics are unchanged.
3. **No installer hooks or runtime.** No `HOOK.yaml`, `hook:` selector, event/effect vocabulary, profile `hooks` block,
   runner installation, native registration, `hook.json`, envelope or handler-decision API remains, and no deprecated
   no-op kind or external-hook passthrough replaces them.
4. **Canonical tool identity is retained.** Canonical tool references, profile name and permission mappings, the tools
   CLI and generated catalog stay; only hook-only plumbing and claims about an envelope `tool.name` go. Generic
   native-name reverse resolution moves out of the removed runtime. No tool payload schemas return.
5. **Consumer-owned native integrations.** Client-specific hook code and configuration belong to the consumer, outside
   the installer. Skills and commands may explain supported setup but must not disguise automatic native hook
   installation inside a bundle, rule, script or MCP definition. Users keep creating their own native hooks; install,
   update, remove, connect and status neither interpret, adopt, replace nor delete them, and their presence or change is
   never drift, conflict or an invalid profile.
6. **Guide skill.** An ordinary skill (`use-evidence-kit`, in bundle `evidence-kit`) routes intents to components through
   normal dependencies. No generated guide, loader, inventory CLI or always-on "load every bundle" rule.
7. **Breaking, cleanup-first migration.** No plugin/bundle alias and no hook compatibility layer. Users run the last
   hook-enabled build to remove hook roots, plugin roots whose closure contains hooks, and agent/skill roots that depend on
   a hook, at every artifact, direct and connected destination, before upgrading. That build removes only provably owned
   groups, preserves user-added groups (including under the same event) and fails without writes on modified managed
   groups. The new installer rejects legacy plugin/hook packages, removed profile fields and legacy snapshot kinds before
   any write, with cleanup instructions, and never rewrites state by hand. See `docs/migration-hooks-removal.md`.

## Alternatives Considered

| Alternative | Evaluation |
|---|---|
| Keep hooks, rename only plugin to bundle | Retains the runner, envelope and per-client registration the installer should not own. |
| Deprecated no-op hook kind or hook passthrough | A compatibility subsystem with no behavior; hides removal and invites disguised native installation. |
| Permanent plugin/bundle alias | Two names for one concept and indefinite legacy parsing. |
| In-place automatic migration | Needs the deleted ownership machinery to stay; cleanup with the old build is simpler and verifiable. |

## Rationale

The installer stays harness-agnostic and small: it renders content and MCP configuration. Native hooks are client
behavior with client-specific payloads, and the consumer that needs one can implement and test exactly the mechanism it
supports.

## Consequences

### Positive

- Large deletion: `src/hooks/`, `src/runtime/`, `lib/harness-hooks.ts`, hook contracts, profile blocks and tests.
- Simpler render, profile and package checks; no runner in the package.

### Negative

- Breaking change; installed hooks must be cleaned with the old build first, and consumers must re-plan their own hooks.

### Neutral

- Supersedes the hook portions of ADR-0012, ADR-0013, ADR-0014, ADR-0015, ADR-0017, ADR-0018 and ADR-0020 (the hook
  envelope, event/effect and decision API). The canonical tool identity intent of ADR-0017, ADR-0018 and ADR-0020 and
  ADR-0019's testing boundary remain. ADR-0003's six-kind count is restored with `bundle` replacing `plugin`.
- Implementation is phased in `plans/plugin-to-bundle-plan.md`; until Phase 2 lands the code still ships the old kinds.
