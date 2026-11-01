# src/runtime

The portable hook runner. It runs in the user's client session, outside the installer, and is the only command a client
registers for a hook. Design: `plans/hooks/02-canonical-design.md` section 6 and `04-object-design.md` section 2.7.

Flow: native payload (stdin) -> `InputMapper` -> canonical `Envelope` on the handler's stdin -> handler -> `DecisionParser`
-> `ErrorPolicy` for failures -> `OutputMapper` -> native stdout, stderr and exit code.

| File | Responsibility |
|---|---|
| `types.ts`, `json.ts` | Value types (`RunnerConfig`, `Envelope`, `Decision`, `ProcessSpec`, `ProcessResult`) and JSON helpers; the runtime defines its own types. |
| `runner-config.ts` | Validates config schemaVersion 2, identity names, event input paths, handler limits and effect output templates; old configs require reinstall. |
| `input-mapper.ts` | Derives canonical identity and copies mapped native JSON input/result/error into envelope schemaVersion 3; retains optional call/wrapper metadata, full native event and bounded/truncated handling. Unknown identities retain payloads. |
| `process-host.ts` | `ProcessHost` (the test seam) and `SpawnProcessHost`: argument vector, no shell, timeout kill, stdout bound 64 KiB and stderr bound 8 KiB. |
| `decision-parser.ts` | Exit 0 with empty stdout = no objection; exit 0 with `{schemaVersion:1, decision?, reason?, updatedInput?, updatedOutput?, additionalContext?, continueTurn?, systemMessage?}`; `continueTurn: true` needs a non-empty `reason`; exit 2 = deny with stderr; anything else (timeout, spawn failure, malformed or oversize output) is an error. |
| `error-policy.ts` | `ErrorPolicy`: `FailOpen` (`onError: allow`, diagnostic on stderr) and `FailClosed` (`onError: deny`, becomes a deny). |
| `output-mapper.ts` | Decision to native result. `output.deny`, `output['rewrite-input']`, `output['rewrite-output']`, `output['add-context']`, `output['continue-turn']` and `output.allow` are `{exitCode?, stdout?, stderr?}` templates using `$reason`, `$updatedInput`, `$updatedOutput` and `$additionalContext` (whole value keeps its type) and `{reason}` (text). No deny rule: exit 2 with the reason on stderr. A decision field no template carries is dropped with a stderr diagnostic. |
| `hook-runner.ts` | Maps the event, invokes the handler, applies error/allow policy, and transports the decision through native output templates. `updatedOutput` is a complete native result without automatic rebuilding. |
| `package.json` | `{"type":"module"}`; copied beside the compiled files so a copied runner directory loads as ES modules on every supported Node. |

The handler runs in the project directory (the runner's cwd, or `HOOK_PROJECT_ROOT`) or the package directory (the parent of
the runner directory) and receives `HOOK_ID` and `HOOK_PROJECT_ROOT`. The runner never evals input and logs nothing but diagnostics.

## Rules for this directory

- Import only sibling files (explicit `./x.js` specifiers) and `node:` builtins; no `../lib`, `../hooks`, `../models`, `../types.ts`.
- No client names; native shapes arrive only as data in `hook.json`.
- `RunnerInstaller` (`src/hooks/projection`) copies `*.js` and `package.json` from `dist/src/runtime/` into `<resourceRoot>/runner/` and writes `runner/hook.json`.
