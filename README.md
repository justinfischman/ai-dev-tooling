# AI Developer Tooling (`ai-dev-tooling`)

A centralized, portable, and tool-agnostic repository for autonomous AI developer agents, slash commands, skills, engineering rules, safety hooks, MCP server configurations, and presentation architectures.

Consolidated and restored following a laptop migration, this repository serves as the **single source of truth** across all AI coding assistants:
- **Claude Code** (`~/.claude`, `CLAUDE.md`, `.claude.json`)
- **Cursor** (`~/.cursor`, `.cursor/rules/*.mdc`, `.cursorrules`, `.mcp.json`)
- **Google Antigravity & Gemini CLI** (`~/.gemini`, `GEMINI.md`, `mcp_config.json`)
- **GitHub Copilot** (`~/.copilot`, `.github/copilot-instructions.md`)
- **OpenAI Codex** (`~/.codex`)
- **Windsurf, Cline, Roo Code, Aider** (`.windsurfrules`, `.clinerules`)

---

## Quick Start

### Check System Status
Inspect what tools are detected on this machine and what assets are deployed:
```bash
./sync.sh status
# or
make status
```

### Synchronize Across All Installed Tools
Deploy canonical skills, agents, commands, rules, hooks, and MCP servers to all detected tools:
```bash
./sync.sh sync --all
# or
make sync-all
```

### Sync to a Specific Tool
```bash
./sync.sh sync --tool claude     # Restores commands, agents, skills, hooks, CLAUDE.md to ~/.claude
./sync.sh sync --tool cursor     # Deploys user-level rules, skills, agents to ~/.cursor
./sync.sh sync --tool gemini     # Deploys skills, rules, and MCP to ~/.gemini
./sync.sh sync --tool copilot    # Deploys agents, skills, and hooks to ~/.copilot
./sync.sh sync --tool codex      # Deploys agents and skills to ~/.codex
```

### Bootstrap a Target Project Repository
Sets up any project with root instruction files (`CLAUDE.md`, `.cursorrules`, `.geminirules`, `.windsurfrules`, `.github/copilot-instructions.md`), `.cursor/rules/`, `.claude/commands/`, `.claude/agents/`, hooks, and `.mcp.json`:
```bash
./sync.sh project /path/to/project
# or
make project PATH=/path/to/project
```

---

## Repository Architecture

```
ai-dev-tooling/
├── sync.py                     # Universal multi-tool sync engine & CLI
├── sync.sh                     # Fast shell runner for sync.py
├── Makefile                    # Convenience shortcuts
├── agents/                     # 46 Autonomous Subagent Definitions
│   ├── AGENTS.md               # Agent authoring guide & exact capitalization reference
│   ├── core/                   # 23 Core engineering agents (analyze, plan, write, test, validate)
│   ├── devlang/                # 10 DEVLANG orchestrated agents (orchestrator, bug, qa, security, etc.)
│   ├── codebase-memory/        # 3 Codebase Memory MCP agents (auditor, scout, coordinator)
│   └── maestro/                # 9 Maestro framework specialists (advisor, builder, wiring, infra)
├── commands/                   # 37 Universal Slash Commands & Workflows
│   ├── AGENTS.md               # Command authoring guide & sequencing rules
│   ├── go.md                   # Universal intent classifier & router (/go)
│   ├── orchestrate-change.md   # Multi-agent change coordinator (/orchestrate-change)
│   ├── devlang-quick.md        # Natural language to DEVLANG XML pipeline (/devlang-quick)
│   ├── refactor.md             # Coordinated multi-stage refactoring (/refactor)
│   ├── code-review.md          # Multi-faceted code quality audit (/code-review)
│   ├── pptx-architect.md       # Presentation spatial & design architect (/pptx-architect)
│   ├── safe-*.md               # 11 Safe modification commands (delete, rename, add, import, etc.)
│   ├── standards/              # Reference commands (naming, docstrings, error boundaries, testing)
│   └── maestro/                # 4 Maestro-specific commands (create app, query notes, impact)
├── skills/                     # 8 Universal Agent Skills (adhering to Agent Skills standard)
│   ├── codebase-memory/        # Knowledge graph structural queries & call-chain tracing
│   ├── create-service-app/     # End-to-end service & app scaffolding workflow
│   ├── business-doc-to-app/    # PRD/business doc decomposition into services & apps
│   ├── query-knowledge-base/   # Architectural knowledge base navigation
│   ├── impact-analysis/        # Code change blast-radius & consumer impact analysis
│   ├── pptx-architect/         # Slide design intelligence & PowerPoint layout catalog
│   ├── skill-creator/          # Automated skill creation & validation utility
│   └── skill-installer/        # Skill installer from remote GitHub repositories
├── rules/                      # 57 Rules & System Instructions
│   ├── global/                 # Universal discipline rules (CLAUDE.md, .cursorrules, .geminirules, etc.)
│   ├── cursor/                 # 21 Scoped Cursor rules (.mdc) + AGENT-INDEX.md + vt.bundle.js
│   ├── user-level/             # 26 Modular user-level rules for Cursor (~/.cursor/rules/*.mdc)
│   └── maestro/                # Maestro repository standards & strict type quality gates
├── hooks/                      # 21 Quality, Safety & Lifecycle Hooks
│   ├── claude/                 # Claude Code hooks (discovery gates, session reminders, file guards)
│   ├── cursor/                 # Cursor hooks (hooks.json, format-on-edit, audit loggers, git guard)
│   └── copilot/                # Copilot hook configurations
├── mcp/                        # MCP Configuration Hub
│   ├── mcp-catalog.json        # Comprehensive catalog of all MCP servers
│   ├── claude.mcp.json         # Claude Code format (~/.claude.json)
│   ├── cursor.mcp.json         # Cursor format (.mcp.json)
│   ├── gemini.mcp_config.json  # Gemini / Antigravity format (mcp_config.json)
│   └── vscode.settings.json    # VS Code / Cline settings.json format
├── config/                     # Environment Configurations & SSL Certificates
│   ├── claude-settings-*.json  # Settings templates for Claude Code
│   └── certs/                  # Corporate CA bundles (corporate-ca-bundle.pem, merged-ca-bundle.pem)
├── templates/                  # Presentation & Design Templates
│   └── pptx/                   # PwC_ppt_template.potx, Slide Template.pptx, GenAI_RFP_Template_Slides.pptx
└── archive/                    # Historical Design & Architecture Plans
    └── plans/                  # 33 Phased implementation plans from past development work
```

---

## Cross-Tool Portability Matrix

| Tool | Rules / Instructions | Commands / Workflows | Specialized Agents | Skills (`SKILL.md`) | MCP Servers | Hooks |
|---|---|---|---|---|---|---|
| **Claude Code** | `~/.claude/CLAUDE.md` & project `CLAUDE.md` | `~/.claude/commands/*.md` | `~/.claude/agents/*.md` | `~/.claude/skills/*/SKILL.md` | `~/.claude.json` (`mcpServers`) | `~/.claude/hooks/` + `settings.json` |
| **Cursor** | `~/.cursor/rules/*.mdc` & `.cursorrules` | `.cursor/rules/` & skills | `~/.cursor/agents/*.md` | `~/.cursor/skills/*/SKILL.md` | `.mcp.json` | `.cursor/hooks/` + `hooks.json` |
| **Antigravity / Gemini** | `~/.gemini/GEMINI.md` & `.geminirules` | Prompts / Skills | Subagent definitions | `~/.gemini/antigravity-cli/skills/` | `~/.gemini/config/mcp_config.json` | Tool gates |
| **GitHub Copilot** | `.github/copilot-instructions.md` | Slash commands / prompts | `~/.copilot/agents/*.agent.md` | `~/.copilot/skills/*/SKILL.md` | VS Code extension settings | `~/.copilot/hooks/` |
| **OpenAI Codex** | AGENTS.md / System prompt | Workflows / scripts | `~/.codex/agents/*.toml` | `~/.codex/skills/*/SKILL.md` | Config JSON | Shell wrappers |
| **Windsurf / Cline** | `.windsurfrules` / `.clinerules` | Workflows / prompts | System prompts | Custom skills | `.cline/mcp_settings.json` | Lifecycle scripts |

---

## Detailed Asset Inventory

### 1. Agents (46 Files)
- **Core Engineering (`agents/core/`):**
  - `analyze-and-plan.md` — Master planning orchestrator: coordinates deep codebase understanding, impact checking, and task decomposition.
  - `analyze-and-plan.agent.md` — Focused single-agent variant for pre-implementation analysis.
  - `execute-plan.md` — Phased implementation coordinator: groups steps into parallel tiers.
  - `answer-question.md` — Deep architectural Q&A specialist.
  - `gen-purp-agent.md` — General-purpose autonomous worker.
  - `validate.md` — Post-implementation verification specialist (mypy strict, ruff, pytest).
  - `validate-plan.md` — Implementation plan completeness & ordering validator.
  - `change-audit.md` — Post-change documentation & test ripple-effect auditor.
  - `decompose-task.md` — Breaks validated approaches into ordered atomic implementation steps.
  - `deep-context.md` — Recursive import tracer and upward/downward dependency mapper.
  - `impact-check.md` — Blast-radius analyst returning RED/YELLOW/GREEN risk ratings.
  - `map-impact.md` — Call-graph impact mapper.
  - `search-code.md` — High-efficiency symbol and import locator.
  - `read-files.md` — Goal-driven batched file reader.
  - `list-structure.md` — Fast directory layout scanner.
  - `trace-dependencies.md` — Dependency chain tracer across modules.
  - `extract-patterns.md` — Pattern extractor from analogous codebase components.
  - `write-code.md` — Strict code authoring specialist (SOLID, type hints, error handling).
  - `write-tests.md` — Test generation specialist (TDD, edge cases, regression coverage).
  - `update-docs.md` — Documentation synchronizer.
  - `manage-packages.md` — Package manifest & lockfile manager (uv, poetry, pip).
  - `project-advisor-generator.md` — Automatically inspects projects and synthesizes tailored advisors and rules.
  - `veracode-compliance.md` — Security & static analysis compliance auditor.
- **DEVLANG System (`agents/devlang/`):**
  - `devlang-orchestrator.md` — Master state-machine orchestrator driving intake, gather, plan, tier execution, and verification phases.
  - `devlang-task.md` — Task dispatcher.
  - `devlang-bug.md` — Bug reproduction & root-cause analyst.
  - `devlang-architecture.md` — System architecture reviewer.
  - `devlang-business.md` — Business requirements & PRD parser.
  - `devlang-standards.md` — Engineering standards & conventions reviewer.
  - `devlang-qa.md` — QA validation & edge-case specialist.
  - `devlang-security.md` — Security & authorization validator.
  - `devlang-performance.md` — Performance & profiling analyst.
  - `devlang-execute-plan.md` — Tiered execution engine.
- **Codebase Memory (`agents/codebase-memory/`):**
  - `codebase-memory.md` — Knowledge graph coordinator.
  - `codebase-memory-scout.md` — Fast Tier-1 symbol scout.
  - `codebase-memory-auditor.md` — Tier-3 full verification auditor.
- **Maestro Specialists (`agents/maestro/`):**
  - `maestro-advisor.md` — Top-level framework advisor.
  - `maestro-app-builder.md` — Application scaffolder (main.py, handlers, config.yaml).
  - `maestro-service-builder.md` — Service & repository scaffolder (Postgres, DynamoDB, Memory).
  - `maestro-wiring-guide.md` — Dependency injection wiring and config resolution.
  - `maestro-infra-catalog.md` — Reference catalog of 16 cloud-agnostic infra packages.
  - `maestro-cli-reference.md` — Complete CLI command and flag reference.
  - `di-advisor.md` — Dependency injector provider and container internals.
  - `port-infra-implementation.md` — Infrastructure backend porting specialist.
  - `knowledge-navigator.md` — Knowledge note walker and wikilink navigator.

### 2. Commands (37 Files)
- **Universal Router:** `go.md` (`/go`) — Universal classifier and request router.
- **Orchestration:** `orchestrate-change.md` (`/orchestrate-change`), `devlang-quick.md` (`/devlang-quick`), `refactor.md` (`/refactor`).
- **Review & Inspection:** `code-review.md` (`/code-review`), `review-python-file.md`, `review-react-component.md`.
- **Safe Operations (11 Commands):** `safe-delete-code.md`, `safe-rename-symbol.md`, `safe-add-dependency.md`, `safe-update-dependency.md`, `safe-add-import.md`, `safe-change-function-signature.md`, `safe-copy-paste-code.md`, `safe-extract-function.md`, `safe-modify-api-endpoint.md`, `safe-modify-dict-key.md`, `safe-move-file.md`.
- **Engineering Standards:** `testing-standards.md`, `python-naming-conventions.md`, `typescript-naming-conventions.md`, `dependency-management.md`, `docstring-requirements.md`, `error-boundary-components.md`, `factory-pattern-libraries.md`, `software-engineering-patterns.md`.
- **Utilities & Design:** `conversation-handoff.md`, `deep-explore-and-group.md`, `git-commit-detailed.md`, `walk-project-notes.md`, `improve-agents.md`, `pptx-architect.md`.
- **Maestro Commands:** `create-service-app.md`, `business-doc-to-app.md`, `impact-analysis.md`, `query-knowledge-base.md`.

### 3. Skills (8 Standard Skills)
- `codebase-memory` — Knowledge graph queries (Cypher, path tracing, inbound/outbound calls, dead code detection).
- `create-service-app` — Guided service & app scaffolding with database repository and HTTP handlers.
- `business-doc-to-app` — PRD to architecture extraction and service composition.
- `query-knowledge-base` — Architectural knowledge base and decision query tool.
- `impact-analysis` — Structured blast-radius mapping for proposed changes.
- `pptx-architect` — Deep spatial, narrative, and aesthetic slide design intelligence.
- `skill-creator` — Creation and validation utility for new Agent Skills.
- `skill-installer` — Automated skill installer from GitHub.

### 4. Rules (57 Files)
- **Global Rules (`rules/global/CLAUDE.md`):**
  - Never Avoid Breaking Tests (correctness over test preservation).
  - Never Relax Constraints (never weaken types to `Any` or `dict`).
  - Post-Change Audit (report-only, no auto-fix cascade).
  - Implementation Plan Discipline (read-only execution).
  - SOLID Principles & Object-Oriented Reasoning.
  - Strict Python & TypeScript standards.
  - Zero hardcoded credentials & Git security rules.
- **Cursor Modular Rules (`rules/cursor/*.mdc`):** 21 scoped rules including `single-source-of-truth`, `test-driven-development`, `strict-type-precision`, `require-structured-logging`, `maestro-cli-only`, and `virtualtabs`.
- **User-Level Cursor Rules (`rules/user-level/*.mdc`):** 26 individual rules matching global principles for `~/.cursor/rules/`.

### 5. Hooks (21 Files)
- `sensitive-file-guard.sh` — Blocks accidental writes to `.env`, credentials, or secret directories.
- `git-guard.sh` — Guards git operations, preventing force pushes and unreviewed changes.
- `audit-logger.sh` & `final-audit.sh` — Logs tool execution and audits stale docs/tests upon completion.
- `format-on-edit.sh` — Automatically runs Ruff/Prettier on edited files.
- `edit-compliance-check.sh` & `rule-compliance-check.sh` — Validates edited files against banned patterns (`# type: ignore`, bare `Any`, unparameterized collections).
- `session-context.sh` — Injects git branch, recent commits, and active knowledge notes into session startup context.
- `cbm-code-discovery-gate`, `cbm-session-reminder`, `cbm-subagent-reminder` — Seamless Codebase Memory graph context adapters.

### 6. MCP Servers
- `codebase-memory-mcp` — Graph database semantic code analysis (`/Users/justinfischman/.local/bin/codebase-memory-mcp`).
- `maestro` — Framework documentation & architecture server.
- `playwright` — Automated browser testing and rendering.
- `github`, `linear`, `context7` — Issue tracking, PR reviews, and live library documentation.

### 7. Templates & Certificates
- **PowerPoint Architect:**
  - `PwC_ppt_template.potx` — Primary corporate design authority (99 slides, 75 layouts).
  - `Slide Template.pptx` — Minimal/generic layout base (25 slides, 14 layouts).
  - `GenAI_RFP_Template_Slides.pptx` — AI/tech RFP slide deck (27 slides, 43 layouts).
  - `CATALOG.md` & `COMMON_UPDATES.md` — Spatial rules, color palettes, typography, and fix heuristics.
- **Corporate SSL Certificates:**
  - `corporate-ca-bundle.pem` & `merged-ca-bundle.pem` for enterprise network proxies.

---

## Routine Maintenance

To update or add new rules, agents, or commands:
1. Make your edits inside `ai-dev-tooling/`.
2. Commit your changes:
   ```bash
   git add .
   git commit -m "feat: add new agent/command/rule"
   git push origin main
   ```
3. Run `./sync.sh sync --all` to propagate updates across all tools on your laptop.
