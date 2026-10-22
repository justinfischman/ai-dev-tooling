# Claude Code Hooks Setup Research (Oct 2026)

## Hook Event Names

Claude Code defines 30+ hook events across the session lifecycle:

**Per-Session**: `SessionStart`, `Setup`, `SessionEnd`
**Per-Turn**: `UserPromptSubmit`, `UserPromptExpansion`, `Stop`, `StopFailure`
**Tool Execution**: `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `PostToolBatch`, `PermissionRequest`, `PermissionDenied`
**Async/Notification**: `Notification`, `ConfigChange`, `InstructionsLoaded`, `CwdChanged`, `DirectoryAdded`, `FileChanged`, `MessageDisplay`
**Structural**: `SubagentStart`, `SubagentStop`, `TaskCreated`, `TaskCompleted`, `WorktreeCreate`, `WorktreeRemove`, `TeammateIdle`
**Context Management**: `PreCompact`, `PostCompact`, `PreModelSwitch`, `PostModelSwitch`
**MCP/Elicitation**: `Elicitation`, `ElicitationResult`

Sources: https://code.claude.com/docs/en/hooks-guide.md#what-you-can-automate, https://code.claude.com/docs/en/hooks.md (complete reference)

## Configuration File Locations & Scopes

| Location | Scope | Shareable | Precedence |
|---|---|---|---|
| `~/.claude/settings.json` | All projects (user) | No (local machine) | User |
| `.claude/settings.json` | Single project | Yes (commit to repo) | Project |
| `.claude/settings.local.json` | Single project | No (gitignored) | Local |
| Managed policy settings | Organization-wide | Yes (admin-controlled) | Managed/Policy |
| Plugin `hooks/hooks.json` | When plugin enabled | Yes (bundled) | Plugin |
| Skill/Subagent YAML frontmatter | Rest of session / subagent | Yes (in file) | Skill/Agent |

**Key inference**: Settings merge (don't replace)—all scopes apply together.

Sources: https://code.claude.com/docs/en/hooks-guide.md#configure-hook-location, https://code.claude.com/docs/en/hooks.md#hook-locations

## Configuration Schema

### Hook Structure

```json
{
  "hooks": {
    "EventName": [
      {
        "matcher": "tool_name|pattern",
        "hooks": [
          {
            "type": "command|http|mcp_tool|prompt|agent",
            "command": "...",          // command type only
            "args": [],                // Optional, switches to exec form
            "shell": "bash|powershell",// Optional
            "async": false,            // Background (stdout/stderr discarded)
            "asyncRewake": false,      // Background + alert on exit 2
            "onFailure": "continue|block",
            "timeout": 600,            // Seconds (defaults vary by type)
            "statusMessage": "...",    // Spinner text
            "if": "Bash(git *)"        // Permission rule filter (tool events only)
          }
        ]
      }
    ],
    "disableAllHooks": false
  }
}
```

Sources: https://code.claude.com/docs/en/hooks-guide.md#set-up-your-first-hook, https://code.claude.com/docs/en/hooks.md#hook-types

## Hook Types

1. **Command** (`type: "command"`): Shell script execution; communicates via stdin JSON, stdout/stderr, exit codes.
2. **HTTP** (`type: "http"`): POST event JSON to URL; response body is hook output.
3. **MCP Tool** (`type: "mcp_tool"`): Call MCP server tool; input uses path substitution (e.g., `${tool_input.file_path}`).
4. **Prompt** (`type: "prompt"`): Single-turn LLM evaluation; returns `{"ok": true|false, "reason": "..."}`.
5. **Agent** (`type: "agent"`): Multi-turn subagent; experimental, longer timeout (60s).

Sources: https://code.claude.com/docs/en/hooks-guide.md#how-hooks-work, https://code.claude.com/docs/en/hooks.md#hook-types

## Input Payload (JSON via stdin)

Common fields on all events:
- `session_id`: Unique session identifier
- `prompt_id`: UUID for current prompt
- `cwd`: Working directory when event fired
- `scratchpad_dir`: Session-specific temp directory
- `permission_mode`: Current mode (default|plan|acceptEdits|auto|dontAsk|bypassPermissions)
- `hook_event_name`: Event that triggered hook
- `agent_id`, `agent_type`: Subagent context (if in subagent)

Tool events add:
- `tool_name`: Name of tool being used
- `tool_input`: Tool arguments (e.g., `{command: "npm test"}` for Bash)
- `tool_use_id`: Unique tool call identifier

User prompt events add:
- `user_input`: Prompt text
- `command_name`: Skill/command name (UserPromptExpansion only)

Session events add:
- `source`: startup|resume|clear|compact|fork
- `model`: Current model ID

Sources: https://code.claude.com/docs/en/hooks-guide.md#hook-input, https://code.claude.com/docs/en/hooks.md#common-input-fields

## Output/Exit-Code Contract

### Exit Codes

- **Exit 0**: Success; if stdout is valid JSON, it applies; otherwise treated as plain text for context injection (events like `UserPromptSubmit` and `SessionStart`).
- **Exit 2**: Blocking action; stderr shown as feedback to Claude (or user, event-dependent); some events (e.g., `ConfigChange`) don't show message.
- **Other codes (1, 3+)**: Non-blocking error (action proceeds) unless hook has `onFailure: "block"`.
- **Timeout**: Depends on event; can block on `PreToolUse`/`PreModelSwitch` if `onFailure: "block"`.

### JSON Output Schema

Common fields (all hooks):
- `continue: false` - Stop processing (halts turn)
- `stopReason: "..."` - Message when continue is false
- `systemMessage: "..."` - Context text for Claude
- `terminalSequence: "..."` - OSC 8 (hyperlink), 0/1/2 (title), 9/99/777 (notifications)

Nested in `hookSpecificOutput`:
- `permissionDecision`: "allow"|"deny"|"ask"|"defer" (tool events)
- `permissionDecisionReason`: Why denied/allowed
- `additionalContext`: Inject text into Claude's context (`UserPromptSubmit`)
- `updatedInput`: Rewrite tool arguments (PreToolUse)
- `updatedToolOutput`: Modify output (PostToolUse)
- `decision: "block"` - Top-level block (Stop events)
- `retry: true` - Tell model to retry denied tool (PermissionDenied)
- `worktreePath: "..."` - Specify worktree path (WorktreeCreate)
- `watchPaths: [...]` - Files to watch (FileChanged, CwdChanged)
- `reloadSkills: true` - Reload skill files (ConfigChange)
- `sessionTitle: "..."` - Update session title

Sources: https://code.claude.com/docs/en/hooks-guide.md#read-input-and-return-output, https://code.claude.com/docs/en/hooks.md#exit-code-output, https://code.claude.com/docs/en/hooks.md#structured-json-output

## Matcher Patterns

Matchers filter which hook groups run for an event:

| Event Type | Matches Against | Example |
|---|---|---|
| Tool events (PreToolUse, PostToolUse, etc.) | Tool name | `Bash`, `Edit\|Write`, `mcp__memory__.*` |
| SessionStart, SessionEnd | Session source or exit reason | `startup`, `resume`, `clear`, `compact` |
| Notification | Notification type | `permission_prompt`, `auth_success`, `elicitation_dialog`, `quota_auto_resume_fired` |
| ConfigChange | Config source | `user_settings`, `project_settings`, `skills` |
| FileChanged | Literal filenames (no regex) | `.envrc\|.env` |
| PreModelSwitch, PostModelSwitch | Model name (regex) | `claude-opus-5`, `.*opus.*` |
| SubagentStart, SubagentStop | Agent type | `general-purpose`, `Explore`, custom names |

**Syntax**: Empty/omitted = match all; plain names or `\|` = exact/alternation; other chars = JavaScript regex.

**MCP tools**: Use pattern `mcp__<server>__<tool>` or `mcp__plugin_<plugin>_<server>__<tool>`.

**if field** (tool events only): Permission rule filter—runs hook only if Bash command/file path matches pattern (e.g., `if: "Bash(git *)"`).

Sources: https://code.claude.com/docs/en/hooks-guide.md#filter-hooks-with-matchers, https://code.claude.com/docs/en/hooks.md#matcher-patterns

## Environment Variables

Exported to hook processes:
- `CLAUDE_PROJECT_DIR` - Project root
- `CLAUDE_PLUGIN_ROOT` - Plugin installation directory
- `CLAUDE_PLUGIN_DATA` - Persistent plugin data directory
- `CLAUDE_EFFORT` - Effort level ("low", "medium", "high", "xhigh", "max")
- `CLAUDE_CODE_REMOTE` - "true" in cloud sessions
- `CLAUDE_CODE_BRIDGE_SESSION_ID` - Remote Control session ID (if active)

**HTTP hook headers**: Environment variables can be interpolated using `$VAR_NAME` or `${VAR_NAME}` syntax; must list allowed vars in `allowedEnvVars` array.

**Plugin hooks**: Can use `${CLAUDE_PLUGIN_OPTION_*}` for user config (shell form) or `${user_config.*}` (exec form).

Sources: https://code.claude.com/docs/en/hooks.md#environment-variables, https://code.claude.com/docs/en/hooks.md#plugin-hook-distribution

## Timeouts

Default timeouts by hook type:
- **command, http, mcp_tool**: 600 seconds (10 minutes)
- **prompt**: 30 seconds
- **agent**: 60 seconds

Special reductions:
- `UserPromptSubmit`, `PreModelSwitch`, `PostModelSwitch`: 30 seconds
- `MessageDisplay`: 10 seconds
- `SessionEnd` hooks: 1.5-second shared budget (raised to 60s if individual hook sets longer timeout)

**Behavior**: On blocking events (PreToolUse, PreModelSwitch), timeout cancels hook; action blocked if `onFailure: "block"`. On non-blocking events, timeout doesn't block action unless `onFailure: "block"`. Async hooks don't enforce timeout.

Inference: Prompt/agent hooks can run in parallel (max 12 at once) but still share model rate limits.

Sources: https://code.claude.com/docs/en/hooks-guide.md#limitations-and-troubleshooting, https://code.claude.com/docs/en/hooks.md#timeout-defaults

## Plugin Hook Distribution

Plugins ship hooks in `hooks/hooks.json` (same JSON schema as settings):

```json
{
  "description": "Optional",
  "hooks": {
    "EventName": [
      {
        "matcher": "tool_name",
        "hooks": [
          {
            "type": "command",
            "command": "${CLAUDE_PLUGIN_ROOT}/scripts/format.sh"
          }
        ]
      }
    ]
  }
}
```

Path placeholders:
- `${CLAUDE_PLUGIN_ROOT}` - Plugin installation directory
- `${CLAUDE_PLUGIN_DATA}` - Persistent data (survives updates)
- `${CLAUDE_PLUGIN_OPTION_*}` - User config (shell form)
- `${user_config.*}` - User config (exec form)

**Hooks in skills & subagents**: Defined in YAML frontmatter; skill hooks register when skill invoked and run for rest of session; subagent hooks run only while subagent active. Both support `once: true` to auto-remove after success.

Sources: https://code.claude.com/docs/en/hooks-guide.md#what-you-can-automate (plugins section), https://code.claude.com/docs/en/hooks.md#plugin-hook-distribution, https://code.claude.com/docs/en/hooks.md#skill--subagent-hooks

## Special Features

**Async execution** (`async: true`): Hook runs in background, doesn't block action; stdout/stderr discarded; timeout not enforced.

**Async with rewake** (`asyncRewake: true`): Hook runs in background; if exits code 2, Claude is awakened with stderr (or stdout if stderr empty) as system reminder.

**MCP tool hooks**: Can call any configured MCP server tool; input supports path substitution (e.g., `"file_path": "${tool_input.file_path}"`).

**Exec vs. shell form**: Default is shell form (runs `sh -c "command"`); `args: []` switches to exec form (spawns directly without shell—avoids quoting issues).

**Blocking on failure** (`onFailure: "block"`): If hook fails/times out, action is blocked instead of proceeding.

**Debug logging**: Run `claude --debug` or `/debug` mid-session; debug log shows hook exit codes, stdout, stderr, JSON parse failures.

Sources: https://code.claude.com/docs/en/hooks.md#async-hook-execution, https://code.claude.com/docs/en/hooks-guide.md#troubleshooting

## Key Decision Rules

1. **Settings precedence**: All scopes (user, project, local, managed, plugin, skill, subagent) apply together—they merge, not replace.
2. **Matcher specificity**: Empty matcher fires on all occurrences; specific matchers filter at group level; `if` field filters within a matcher.
3. **Exit code behavior**: Exit 0 means "no objection" (not approval); exit 2 means "block this action"; other codes are non-blocking errors.
4. **Permission rule filter**: The `if` field uses same syntax as permission rules (e.g., `Bash(git *)`, `Edit(*.ts)`) and only works on tool events.
5. **Timeout trade-offs**: Longer timeouts on non-blocking events don't slow down turns (action proceeds); on blocking events they do block until resolved/timeout.
6. **Plugin vs. skill hooks**: Plugins' `hooks/hooks.json` always active when plugin enabled; skill hooks activate when skill invoked; subagent hooks only during subagent execution.

Sources: https://code.claude.com/docs/en/hooks-guide.md, https://code.claude.com/docs/en/hooks.md (comprehensive reference)
