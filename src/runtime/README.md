# src/runtime

The portable hook runner. It runs in the user's client session, outside the installer, and is the only command a client
registers for a hook. Design: `plans/hooks/02-canonical-design.md` section 6 and `04-object-design.md` section 2.7.

Flow: native payload (stdin) -> `InputMapper` -> canonical `Envelope` on the handler's stdin -> handler -> `DecisionParser`
-> `ErrorPolicy` for failures -> `OutputMapper` -> native stdout, stderr and exit code.

| File | Responsibility |
|---|---|
| `types.ts`, `json.ts` | Value types (`RunnerConfig`, `Envelope`, `Decision`, `ProcessSpec`, `ProcessResult`) and JSON helpers; the runtime defines its own types. |
| `runner-config.ts` | `parseRunnerConfig`: validates `hook.json` (hook id, event, profile name as inert data, handler, the declared `effects` (a bare `allow` from a `permission.request` hook that did not declare it is a handler error), `input` and `output` mappings, input bound). |
| `input-mapper.ts` | `InputMapper`: `input` maps envelope fields (`sessionId`, `cwd`, `prompt`, `source`, `continuation`, `agentType`, `agent`, `reason`, `tool.callId`, `tool.wrapper`, `tool.nativeName`, `tool.input`, `tool.result`, `tool.error`) to dotted native paths; `tool.name` is derived, not mapped: the catalog id (or `mcp.<server>.<operation>`) of `tool.nativeName` from the `tools` table in `hook.json`, absent for an unknown tool. `tool.input` and `tool.result` are canonical objects (absent for an opaque tool or when a required field is missing), `tool.error` is the error text, and the client's own values stay in `tool.native.{input,result,error}` for one version (the bundled `block-dotenv-reads` guard scans both). The untouched payload rides as `native`. The envelope `schemaVersion` is 2. `tool.callId`, `tool.wrapper` and `agent` are harness-neutral optional fields: present only when the profile maps them, absent when the client cannot supply them. `tool` is typed as `EnvelopeTool` (all fields optional). Over `maxInputBytes` (default 1 MiB) the copy is dropped, then bulky tool fields, and `truncated: true` is set. |
| `tool-io.ts` | `ToolTranslator`: with the `tools.io` data of `hook.json`, turns a client's native tool input and result into the canonical fields of `src/contracts/tools.yaml` (`shell`: `command`; `output`, `stderr?`, `exitCode?`; `read`: `path`) and rebuilds the native result from a hook's canonical `updatedOutput` (a copy of the original with each field written at every listed path that exists). For `mcp.<server>.<operation>` it applies the `tools.mcpIo` mapping to the fields `tools.mcpTools` declares for that operation. A tool without a mapping is opaque: only `tool.native` carries its values. |
| `process-host.ts` | `ProcessHost` (the test seam) and `SpawnProcessHost`: argument vector, no shell, timeout kill, stdout bound 64 KiB and stderr bound 8 KiB. |
| `decision-parser.ts` | Exit 0 with empty stdout = no objection; exit 0 with `{schemaVersion:1, decision?, reason?, updatedInput?, updatedOutput?, additionalContext?, continueTurn?, systemMessage?}`; `continueTurn: true` needs a non-empty `reason`; exit 2 = deny with stderr; anything else (timeout, spawn failure, malformed or oversize output) is an error. |
| `error-policy.ts` | `ErrorPolicy`: `FailOpen` (`onError: allow`, diagnostic on stderr) and `FailClosed` (`onError: deny`, becomes a deny). |
| `output-mapper.ts` | Decision to native result. `output.deny`, `output['rewrite-input']`, `output['rewrite-output']`, `output['add-context']`, `output['continue-turn']` and `output.allow` are `{exitCode?, stdout?, stderr?}` templates using `$reason`, `$updatedInput`, `$updatedOutput` and `$additionalContext` (whole value keeps its type) and `{reason}` (text). No deny rule: exit 2 with the reason on stderr. A decision field no template carries is dropped with a stderr diagnostic. |
| `hook-runner.ts`, `compose.ts`, `run.ts` | The fixed pipeline, its composition root, and the entry point (`hook.json` next to `run.js`; unreadable config exits 1, a non-blocking error for every known client). |
| `package.json` | `{"type":"module"}`; copied beside the compiled files so a copied runner directory loads as ES modules on every supported Node. |

The handler runs in the project directory (the runner's cwd, or `HOOK_PROJECT_ROOT`) or the package directory (the parent of
the runner directory) and receives `HOOK_ID` and `HOOK_PROJECT_ROOT`. The runner never evals input and logs nothing but diagnostics.

## Rules for this directory

- Import only sibling files (explicit `./x.js` specifiers) and `node:` builtins; no `../lib`, `../hooks`, `../models`, `../types.ts`.
- No client names; native shapes arrive only as data in `hook.json`.
- `RunnerInstaller` (`src/hooks/projection`) copies `*.js` and `package.json` from `dist/src/runtime/` into `<resourceRoot>/runner/` and writes `runner/hook.json`.


Generic MCP argument mapping supports `tools.mcp.io.inputRoot: ["$"]` (or paths to wrapped argument objects). The runner reads only each operation's declared fields, with explicit `input` field mappings taking precedence. A required unmapped or absent field makes the side opaque; rewrite planning requires all required result fields to be mapped.

Tool io paths may select one array with `blocks[*].value` (equivalently `blocks.*.value`): string leaves join with a newline. Rewriting replaces the first matching block's string and removes subsequent matching string blocks, preserving nonmatching content, the first block's other fields and outer metadata. A joined rewrite requires an original matching block; it cannot synthesize an unknown native block format. Redundant mapped paths are kept consistent.

`json.ts` validates profile-driven `resultOmit` object paths and removes stale native result properties only after an actual canonical rewrite; original payloads are cloned and unrelated data stays intact.
