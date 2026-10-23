# Hooks capability plan

Status: Implemented (Phases 0-5 landed; ADR-0012, ADR-0013 and ADR-0015 Accepted; ADR-0014 Deferred: hooks stay command-only)

## Objective

Add a harness-agnostic `hook` capability to ai-dev-tooling: one canonical `HOOK.yaml`
package renders to each client's native hook mechanism through profile YAML only
(Claude Code and Codex: config registrations; OpenCode: a generated plugin file).
No harness-named branches in `src/`. The pilot was one event (`tool.before`, the
PreToolUse equivalent) on all three clients; all eleven events are now implemented where the clients support them.

## Index

| File | Content |
| --- | --- |
| `research/claude-code.md`, `research/codex.md`, `research/opencode.md`, `research/opencode-v2.md` | Input data (read-only, not edited). |
| `01-capability-matrix.md` | Canonical event vocabulary mapped per client, handler types, blocking/modify/context support, scopes, trust, limits, unsupported combinations. |
| `02-canonical-design.md` | `HOOK.yaml` shape, typed interface, contract, profile mapping, config-less client handling, portable handler protocol, closure, plugin rules, install/uninstall, security. Includes the reconciliation with `docs/hooks-design.md`. |
| `04-object-design.md` | Objects, interfaces, collaborations, SOLID audit, harness-agnostic guardrails, verified `src/` facts, non-goals. |
| `03-implementation-plan.md` | Dependency-ordered phases (pilot first), files per step, tests, docs, acceptance criteria, risks, open questions with recommended answers. |

## Key conclusions (details in the files)

1. `docs/hooks-design.md` is right on kind, closure, ownership and "unsupported fails planning", but two of its premises are contradicted by research (see 02, section 1): Codex does have native hooks; blocking and input rewriting are natively supported, so "observe-only" is too narrow. Its OpenCode v2 target is confirmed (`research/opencode-v2.md`), generated as a plain `export default {id, setup}` with no runtime plugin import.
2. Implementation is object-oriented (`04-object-design.md`): strategies, registries and a composition root keep `src/` free of any client name; a synthetic fourth profile and an automated name scan prove it.
3. Hooks are a seventh kind `hook`, not a plugin feature; plugins reference `hook:` components.
4. Claude Code and Codex share a near-identical JSON config shape; OpenCode needs a generated TS plugin that spawns the same portable runner.
5. Trust is client-owned (Codex hash review via `/hooks`); the installer never writes trust state.

## Evidence base

Claims cite research sections as `[cc §n]`, `[cx §n]`, `[oc §n]` (the numbered headings of each file; `cc` has named headings, cited by name) and repository files by path. Spot checks done while planning: `codex features list` shows `hooks stable true`; `npm view` shows `@opencode-ai/plugin` 1.19.3 and `@opencode/plugin` 2.1.0.
