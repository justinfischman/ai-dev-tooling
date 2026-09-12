#!/usr/bin/env python3
"""
Consolidation script for ai-dev-tooling repository.
Collects and organizes all skills, commands, agents, rules, hooks, configs,
templates, and MCP definitions from ~/.claude, ~/.codex, ~/.copilot,
and project folders into canonical, portable formats.
"""

import os
import shutil
import json
import glob
from pathlib import Path

REPO_ROOT = Path("/Users/justinfischman/Documents/projects/ai-dev-tooling")
MAESTRO_CLAUDE = Path("/Users/justinfischman/Documents/projects/maestro/.claude")
MAESTRO_PACKAGES_CLAUDE = Path("/Users/justinfischman/Documents/projects/maestro/client-work/maestro/code/maestro-packages/.claude")
MAESTRO_PACKAGES_CURSOR = Path("/Users/justinfischman/Documents/projects/maestro/client-work/maestro/code/maestro-packages/.cursor")
HOME_CLAUDE = Path("/Users/justinfischman/.claude")
HOME_CODEX = Path("/Users/justinfischman/.codex")
HOME_COPILOT = Path("/Users/justinfischman/.copilot")

def ensure_dir(p: Path) -> Path:
    p.mkdir(parents=True, exist_ok=True)
    return p

def copy_file(src: Path, dst: Path, overwrite: bool = True):
    if not src.exists():
        print(f"  [WARN] Source not found: {src}")
        return False
    if dst.exists() and not overwrite:
        return False
    ensure_dir(dst.parent)
    shutil.copy2(src, dst)
    return True

def copy_tree(src: Path, dst: Path):
    if not src.exists():
        print(f"  [WARN] Source dir not found: {src}")
        return False
    ensure_dir(dst)
    for item in os.listdir(src):
        s = src / item
        d = dst / item
        if s.is_dir():
            copy_tree(s, d)
        else:
            shutil.copy2(s, d)
    return True

def consolidate_agents():
    print("Consolidating agents...")
    agents_root = REPO_ROOT / "agents"
    core_dir = ensure_dir(agents_root / "core")
    devlang_dir = ensure_dir(agents_root / "devlang")
    cbm_dir = ensure_dir(agents_root / "codebase-memory")
    maestro_dir = ensure_dir(agents_root / "maestro")

    # Authoring guide
    copy_file(MAESTRO_CLAUDE / "agents" / "AGENTS.md", agents_root / "AGENTS.md")

    # Core agents
    core_names = [
        "analyze-and-plan.md", "answer-question.md", "change-audit.md",
        "decompose-task.md", "deep-context.md", "execute-plan.md",
        "extract-patterns.md", "gen-purp-agent.md", "impact-check.md",
        "list-structure.md", "manage-packages.md", "map-impact.md",
        "project-advisor-generator.md", "read-files.md", "search-code.md",
        "trace-dependencies.md", "update-docs.md", "validate-plan.md",
        "validate.md", "veracode-compliance.md", "write-code.md",
        "write-tests.md"
    ]
    for name in core_names:
        copy_file(MAESTRO_CLAUDE / "agents" / name, core_dir / name)

    # Standalone single-agent analysis variant
    copy_file(HOME_CLAUDE / "agents" / "analyze-and-plan.agent.md", core_dir / "analyze-and-plan.agent.md")

    # DEVLANG agents
    devlang_names = [
        "devlang-orchestrator.md", "devlang-architecture.md", "devlang-bug.md",
        "devlang-business.md", "devlang-execute-plan.md", "devlang-performance.md",
        "devlang-qa.md", "devlang-security.md", "devlang-standards.md",
        "devlang-task.md"
    ]
    for name in devlang_names:
        copy_file(MAESTRO_CLAUDE / "agents" / name, devlang_dir / name)

    # Codebase Memory agents
    cbm_names = [
        "codebase-memory.md", "codebase-memory-auditor.md", "codebase-memory-scout.md"
    ]
    for name in cbm_names:
        copy_file(HOME_CLAUDE / "agents" / name, cbm_dir / name)

    # Maestro agents
    maestro_names = [
        "maestro-advisor.md", "maestro-app-builder.md", "maestro-service-builder.md",
        "maestro-wiring-guide.md", "maestro-infra-catalog.md", "maestro-cli-reference.md",
        "di-advisor.md", "port-infra-implementation.md", "knowledge-navigator.md"
    ]
    for name in maestro_names:
        copy_file(MAESTRO_PACKAGES_CLAUDE / "agents" / name, maestro_dir / name)

    print(f"  Agents consolidated into {agents_root}")

def consolidate_commands():
    print("Consolidating commands...")
    commands_root = REPO_ROOT / "commands"
    maestro_dir = ensure_dir(commands_root / "maestro")

    # Authoring guide
    copy_file(MAESTRO_CLAUDE / "commands" / "AGENTS.md", commands_root / "AGENTS.md")

    # General commands from maestro/.claude/commands/
    for item in os.listdir(MAESTRO_CLAUDE / "commands"):
        if item.endswith(".md") and item != "AGENTS.md":
            copy_file(MAESTRO_CLAUDE / "commands" / item, commands_root / item)

    # Maestro-specific commands
    for item in os.listdir(MAESTRO_PACKAGES_CLAUDE / "commands"):
        if item.endswith(".md"):
            copy_file(MAESTRO_PACKAGES_CLAUDE / "commands" / item, maestro_dir / item)

    print(f"  Commands consolidated into {commands_root}")

def consolidate_skills():
    print("Consolidating skills...")
    skills_root = ensure_dir(REPO_ROOT / "skills")

    # 1. codebase-memory
    cbm_skill = HOME_CLAUDE / "skills" / "codebase-memory"
    copy_tree(cbm_skill, skills_root / "codebase-memory")

    # 2. Maestro skills from .cursor/skills/
    maestro_skills = ["create-service-app", "business-doc-to-app", "query-knowledge-base", "impact-analysis"]
    for sname in maestro_skills:
        src = MAESTRO_PACKAGES_CURSOR / "skills" / sname
        dst = skills_root / sname
        copy_tree(src, dst)
        # Ensure YAML frontmatter exists on SKILL.md
        skill_md = dst / "SKILL.md"
        if skill_md.exists():
            content = skill_md.read_text(encoding="utf-8")
            if not content.startswith("---"):
                header = f"---\nname: {sname}\ndescription: \"Maestro framework skill for {sname.replace('-', ' ')}\"\n---\n\n"
                skill_md.write_text(header + content, encoding="utf-8")

    # 3. PPTX Architect Skill (created from pptx-architect.md and pptx-templates)
    pptx_skill_dir = ensure_dir(skills_root / "pptx-architect")
    pptx_md_src = MAESTRO_CLAUDE / "commands" / "pptx-architect.md"
    if pptx_md_src.exists():
        content = pptx_md_src.read_text(encoding="utf-8")
        (pptx_skill_dir / "SKILL.md").write_text(content, encoding="utf-8")

    # 4. Codex system skills (skill-creator, skill-installer)
    for sname in ["skill-creator", "skill-installer"]:
        src = HOME_CODEX / "skills" / ".system" / sname
        if src.exists():
            copy_tree(src, skills_root / sname)

    print(f"  Skills consolidated into {skills_root}")

def consolidate_rules():
    print("Consolidating rules...")
    rules_root = REPO_ROOT / "rules"
    global_dir = ensure_dir(rules_root / "global")
    cursor_dir = ensure_dir(rules_root / "cursor")
    user_level_dir = ensure_dir(rules_root / "user-level")
    maestro_dir = ensure_dir(rules_root / "maestro")

    # 1. Global Rules
    global_claude_md = MAESTRO_CLAUDE / "CLAUDE.md"
    copy_file(global_claude_md, global_dir / "CLAUDE.md")

    # Create cross-tool global rule variants
    content = global_claude_md.read_text(encoding="utf-8")
    (global_dir / ".cursorrules").write_text(content, encoding="utf-8")
    (global_dir / ".geminirules").write_text(content, encoding="utf-8")
    (global_dir / ".windsurfrules").write_text(content, encoding="utf-8")
    (global_dir / "copilot-instructions.md").write_text(content, encoding="utf-8")

    # 2. Maestro package rules from .cursor/rules/
    copy_tree(MAESTRO_PACKAGES_CURSOR / "rules", cursor_dir)
    copy_file(MAESTRO_PACKAGES_CURSOR / "AGENT-INDEX.md", cursor_dir / "AGENT-INDEX.md")
    copy_file(MAESTRO_PACKAGES_CLAUDE.parent / "CLAUDE.md", maestro_dir / "CLAUDE.md")

    # 3. Generate modular user-level rules for Cursor (~/.cursor/rules/*.mdc)
    # Extracted from Global Rules sections
    user_rules_map = {
        "never-avoid-breaking-tests": "NEVER make a decision to avoid breaking a test. Code correctness is the priority. If a change will break a test, update the test or fix the code. Never suppress with `# type: ignore` or use `Any`.",
        "never-relax-constraints": "When code violates a type constraint, interface contract, or validation rule: fix the code, never weaken the constraint. Do NOT change fields to `type` or `dict`.",
        "post-change-audit": "After EVERY prompt with code changes, audit docs and tests and REPORT what is stale. Only fix files that are directly part of your current task. Report, don't cascade.",
        "implementation-plan-discipline": "Implementation plans are read-only during execution. Complete Phase 1 fully before Phase 2. Pilot before broad application.",
        "command-discovery-before-action": "Always discover and check existing commands, agents, and scripts before executing tasks manually.",
        "input-sanitization": "Sanitize and validate all external input at boundaries before processing.",
        "solid-principles": "Strictly adhere to Single Responsibility, Open/Closed, Liskov Substitution, Interface Segregation, and Dependency Inversion.",
        "interface-first-design": "All functionality belongs in Abstract Base Classes (ABCs) or Protocols first; implementations satisfy them. Depend on interfaces, not concretions.",
        "class-design-guidelines": "Prefer composition over deep inheritance (max 3 levels). Use constructor injection for all dependencies. Avoid God classes (max 5-6 dependencies).",
        "require-type-hints": "All Python code must be fully type annotated. Bare `Any` is banned. Collections must be parameterized (`list[str]`, `dict[str, object]`). Use modern `str | None` syntax.",
        "async-for-io-operations": "Use async/await for all I/O-bound operations (network, database, file streaming).",
        "pydantic-for-validation": "Use Pydantic models for data validation, configuration, and API request/response serialization.",
        "logging-and-error-handling-standards": "Use structured logging (`extra={}`). Never use bare `except:`. Never print in production code.",
        "require-typescript-interfaces": "All TypeScript code must have explicit types and interfaces. `any` is strictly prohibited.",
        "no-hardcoded-credentials": "Never commit secrets, API keys, passwords, or tokens. Use environment variables or secret vaults.",
        "jwt-authorization-required": "All API endpoints require authorization checks by default, except explicit health probes.",
        "no-symlinks-in-git": "Never commit symlinks to git repositories; they break across cross-platform environments.",
        "python-naming-conventions": "Follow standard PEP 8 naming: snake_case modules and functions, PascalCase classes, UPPER_SNAKE constants.",
        "typescript-naming-conventions": "Follow standard TypeScript naming: camelCase variables and functions, PascalCase types/classes/interfaces, UPPER_SNAKE constants.",
        "docstring-requirements": "Every public class, method, and function must have a docstring with Args, Returns, and Raises sections.",
        "error-boundary-components": "Wrap critical UI component trees in React Error Boundaries with graceful fallback UI.",
        "factory-pattern-libraries": "Use factory methods or dependency injection providers rather than hardcoding constructor calls.",
        "improve-agents-from-feedback": "When user corrects the agent or refines an approach, update the corresponding agent definition or rule to codify the learning.",
        "command-self-improvement": "Evaluate recurring workflows for extraction into reusable commands.",
        "command-index-sync": "Keep agent and command indexes synchronized with newly added or modified tools.",
        "never-commit-agents-md": "Never commit runtime scratch notes or ephemeral task markdown files."
    }

    for rname, rdesc in user_rules_map.items():
        rfile = user_level_dir / f"{rname}.mdc"
        rcontent = f"---\ndescription: \"{rname}\"\nalwaysApply: true\n---\n\n# {rname.replace('-', ' ').title()}\n\n{rdesc}\n"
        rfile.write_text(rcontent, encoding="utf-8")

    print(f"  Rules consolidated into {rules_root}")

def consolidate_hooks():
    print("Consolidating hooks...")
    hooks_root = REPO_ROOT / "hooks"
    claude_hooks = ensure_dir(hooks_root / "claude")
    cursor_hooks = ensure_dir(hooks_root / "cursor")
    copilot_hooks = ensure_dir(hooks_root / "copilot")

    # Claude home hooks
    for h in ["cbm-code-discovery-gate", "cbm-session-reminder", "cbm-subagent-reminder"]:
        copy_file(HOME_CLAUDE / "hooks" / h, claude_hooks / h)
        os.chmod(claude_hooks / h, 0o755)

    # Maestro Claude & Cursor hooks
    for h in os.listdir(MAESTRO_PACKAGES_CLAUDE / "hooks"):
        copy_file(MAESTRO_PACKAGES_CLAUDE / "hooks" / h, claude_hooks / h)
        if (claude_hooks / h).is_file():
            os.chmod(claude_hooks / h, 0o755)

    for h in os.listdir(MAESTRO_PACKAGES_CURSOR / "hooks"):
        copy_file(MAESTRO_PACKAGES_CURSOR / "hooks" / h, cursor_hooks / h)
        if (cursor_hooks / h).is_file():
            os.chmod(cursor_hooks / h, 0o755)

    copy_file(MAESTRO_PACKAGES_CURSOR / "hooks.json", cursor_hooks / "hooks.json")

    # Copilot hook
    copy_file(HOME_COPILOT / "hooks" / "codebase-memory-mcp.json", copilot_hooks / "codebase-memory-mcp.json")

    print(f"  Hooks consolidated into {hooks_root}")

def consolidate_mcp():
    print("Consolidating MCP server configurations...")
    mcp_root = ensure_dir(REPO_ROOT / "mcp")

    catalog = {
        "mcpServers": {
            "codebase-memory-mcp": {
                "command": "/Users/justinfischman/.local/bin/codebase-memory-mcp",
                "args": [],
                "description": "Codebase Memory Knowledge Graph MCP server for semantic & structural code analysis",
                "scope": ["global", "claude", "cursor", "gemini", "copilot"]
            },
            "maestro": {
                "command": "/Users/justinfischman/.local/bin/maestro",
                "args": [
                    "mcp",
                    "run",
                    "--scan-dir",
                    "/Users/justinfischman/client-work/maestro/code/maestro-packages"
                ],
                "description": "Maestro Framework Documentation & Architecture MCP server",
                "scope": ["maestro-project", "claude", "cursor"]
            },
            "playwright": {
                "command": "npx",
                "args": ["@playwright/mcp@latest"],
                "description": "Playwright Browser Automation MCP server",
                "scope": ["global", "testing", "browser"]
            },
            "github": {
                "command": "npx",
                "args": ["@modelcontextprotocol/server-github"],
                "env": {
                    "GITHUB_PERSONAL_ACCESS_TOKEN": "${GITHUB_TOKEN}"
                },
                "description": "GitHub PR and issue management MCP server",
                "scope": ["global", "git"]
            },
            "linear": {
                "command": "npx",
                "args": ["@modelcontextprotocol/server-linear"],
                "description": "Linear issue tracking MCP server",
                "scope": ["global", "project-management"]
            },
            "context7": {
                "command": "npx",
                "args": ["context7-mcp@latest"],
                "description": "Context7 documentation and API search MCP server",
                "scope": ["global", "docs"]
            }
        }
    }

    # Save universal catalog
    (mcp_root / "mcp-catalog.json").write_text(json.dumps(catalog, indent=2), encoding="utf-8")

    # Claude format (~/.claude.json)
    claude_mcp = {"mcpServers": {k: {"command": v["command"], "args": v.get("args", [])} for k, v in catalog["mcpServers"].items() if k in ["codebase-memory-mcp", "maestro"]}}
    (mcp_root / "claude.mcp.json").write_text(json.dumps(claude_mcp, indent=2), encoding="utf-8")

    # Cursor format (.mcp.json)
    cursor_mcp = {"mcpServers": {k: {"command": v["command"], "args": v.get("args", [])} for k, v in catalog["mcpServers"].items() if k in ["codebase-memory-mcp", "maestro"]}}
    (mcp_root / "cursor.mcp.json").write_text(json.dumps(cursor_mcp, indent=2), encoding="utf-8")

    # Gemini format (~/.gemini/config/mcp_config.json)
    gemini_mcp = {"mcpServers": {k: {"command": v["command"], "args": v.get("args", [])} for k, v in catalog["mcpServers"].items() if k in ["codebase-memory-mcp"]}}
    (mcp_root / "gemini.mcp_config.json").write_text(json.dumps(gemini_mcp, indent=2), encoding="utf-8")

    # VS Code / Cline settings.json format
    vscode_mcp = {"mcp.servers": {k: {"command": v["command"], "args": v.get("args", [])} for k, v in catalog["mcpServers"].items()}}
    (mcp_root / "vscode.settings.json").write_text(json.dumps(vscode_mcp, indent=2), encoding="utf-8")

    print(f"  MCP configurations consolidated into {mcp_root}")

def consolidate_templates_and_certs():
    print("Consolidating templates and certificates...")
    templates_dir = ensure_dir(REPO_ROOT / "templates" / "pptx")
    certs_dir = ensure_dir(REPO_ROOT / "config" / "certs")

    # PPTX templates
    copy_tree(MAESTRO_CLAUDE / "pptx-templates", templates_dir)

    # Corporate certificates
    copy_tree(MAESTRO_CLAUDE / "certs", certs_dir)

    # Claude settings templates
    config_dir = ensure_dir(REPO_ROOT / "config")
    copy_file(MAESTRO_CLAUDE / "settings.json", config_dir / "claude-settings-maestro.json")
    copy_file(HOME_CLAUDE / "settings.json", config_dir / "claude-settings-cbm.json")

    # Create unified settings.json template
    unified_settings = {
        "theme": "auto",
        "awaySummaryEnabled": False,
        "chat.subagents.allowInvocationsFromSubagents": True,
        "permissions": {
            "allow": [
                "Agent", "Skill", "Write", "Edit", "Glob", "Grep", "Read", "Bash"
            ]
        },
        "hooks": {
            "PreToolUse": [
                {
                    "matcher": "Grep|Glob",
                    "hooks": [{"type": "command", "command": "\"$HOME/.claude/hooks/cbm-code-discovery-gate\"", "timeout": 5}]
                }
            ],
            "PostToolUse": [
                {
                    "matcher": "Read",
                    "hooks": [{"type": "command", "command": "\"$HOME/.claude/hooks/cbm-code-discovery-gate\"", "timeout": 5}]
                }
            ],
            "SessionStart": [
                {
                    "matcher": "startup|resume|clear|compact",
                    "hooks": [{"type": "command", "command": "\"$HOME/.claude/hooks/cbm-session-reminder\"", "timeout": 5}]
                }
            ],
            "SubagentStart": [
                {
                    "matcher": "*",
                    "hooks": [{"type": "command", "command": "\"$HOME/.claude/hooks/cbm-subagent-reminder\"", "timeout": 5}]
                }
            ]
        }
    }
    (config_dir / "claude-settings-unified.json").write_text(json.dumps(unified_settings, indent=2), encoding="utf-8")

    print(f"  Templates and certificates consolidated into {templates_dir} and {certs_dir}")

def consolidate_plans():
    print("Consolidating reference plans...")
    plans_dir = ensure_dir(REPO_ROOT / "archive" / "plans")
    copy_tree(MAESTRO_CLAUDE / "plans", plans_dir)
    print(f"  Plans consolidated into {plans_dir}")

if __name__ == "__main__":
    print("=== Starting ai-dev-tooling Consolidation ===")
    consolidate_agents()
    consolidate_commands()
    consolidate_skills()
    consolidate_rules()
    consolidate_hooks()
    consolidate_mcp()
    consolidate_templates_and_certs()
    consolidate_plans()
    print("=== Consolidation Finished Successfully ===")
