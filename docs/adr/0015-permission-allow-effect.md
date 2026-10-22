# ADR-0015: Canonical allow effect on permission.request

- **Status:** Accepted
- **Date:** 2026-10-22
- **Authors:** Justin Fischman

---

## Context and Problem Statement

[ADR-0013](0013-permission-and-subagent-events.md) added `permission.request` with `observe` and `deny` only and deferred an `allow` effect because
auto-approving a permission is security-relevant. A hook that answers a permission prompt on the user's behalf removes the human from the loop,
so it needs explicit consent, a bounded blast radius and predictable precedence against deny hooks.

## Decision

- `allow` is a canonical effect, legal **only** on `permission.request`. The event catalog rejects it elsewhere; a profile may offer it only where it is confirmed.
- A hook must list `allow` in `effects`. It is never implied by `observe` or by defaults. The generated `hook.json` carries the declared `effects`;
  the runner turns a bare `decision: allow` from a `permission.request` hook that did not declare `allow` into a handler error. `onError` then applies:
  `deny` (fail closed) becomes a native deny; `allow` (fail open) produces **no output**, which leaves the client's normal permission prompt in place. A fail-open error never approves.
- `decision: allow` next to `updatedInput` on `tool.before` keeps its existing meaning (rewrite) and is not affected.
- A deny always beats an allow. Native precedence is not uniform, so it is enforced by planning: a profile event declares `denyPrecedence: true` only if the client (or our generated code)
  guarantees it. Planning fails when a selection holds an allow hook and another deny hook on `permission.request` for a client without it.
- The plan output lists every hook that can auto-approve (`hook:<name>: can auto-approve permission requests (effect allow); review its handler before connecting`).
- Mapping per client, only where live-confirmed:

| Client | allow | Evidence (2026-10-22) |
|---|---|---|
| Claude Code | `hookSpecificOutput.decision.behavior: allow` | With an `ask` rule on `Bash(echo *)` in `claude -p`: no hooks blocks the call, an allow hook lets it run, a deny hook alone denies it. **Allow and deny hooks together let the call run**: deny does not beat allow natively, so `denyPrecedence` is not declared and the combination fails planning. |
| Codex | unsupported (fails planning) | `PermissionRequest` was never raised by `codex exec`, so no output shape could be confirmed. |
| OpenCode | `event.effect = "allow"` in `permission.hook("evaluate")` | With `permission: {"*": "ask"}`: no hooks rejects the call, the allow hook lets it run. The generated snippet never overwrites a deny, so `denyPrecedence: true`; allow + deny together denied. |

## Threat considerations

- **Silent approval.** An allow hook can approve any request its selector matches, including destructive shell commands. Mitigations: explicit declaration, the plan listing, and the `selector` (Claude Code and Codex honour tool selectors; OpenCode matches `all` only, so an OpenCode allow hook sees every permission action).
- **Fail-open.** A crash, timeout or invalid output must never approve; it yields no output or a deny (see above). Tested in `tests/hook-allow.test.ts` and `tests/hook-runner.test.ts`.
- **Deny bypass.** Parallel hooks must not let an allow override a deny. Enforced at planning for Claude Code; in generated OpenCode code by never overwriting a deny.
- **Hooks the installer does not manage.** A user's own hook in `settings.json` or another plugin can still allow or deny; planning cannot see it, and a native allow from it may win over a managed deny on Claude Code.
- **Untrusted handlers.** The handler is an arbitrary command from the installed collection; `allow` raises the cost of installing an untrusted one. Review the handler before `connect`.
- **Workspace trust.** Codex project hooks stay inert until trusted; Claude Code runs project settings hooks per its own trust prompt. This ADR adds no bypass.

## Consequences

`tests/hook-allow.test.ts` covers declared and undeclared allow on Claude Code, the Codex failing plan, the allow/deny planning conflict and the OpenCode no-overwrite rule;
`tests/hook-runner.test.ts` covers the runner rules. Fixtures record the live evidence (`claude-code.permission-subagent.json`, `codex.permission-subagent.json`).
Not confirmed: Codex allow (unsupported), Claude Code allow with a tool selector other than the `all` selector used in the live check.
