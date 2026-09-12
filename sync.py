#!/usr/bin/env python3
"""
ai-dev-tooling Universal Synchronization Engine & CLI

Manages, converts, and synchronizes AI developer tooling assets across:
- Claude Code (~/.claude)
- Cursor (~/.cursor, .cursor)
- Google Antigravity / Gemini CLI (~/.gemini)
- GitHub Copilot (~/.copilot, .github)
- OpenAI Codex (~/.codex)
- Windsurf, Cline, Roo Code, etc.
"""

import argparse
import json
import os
import shutil
import sys
from pathlib import Path
from typing import Dict, List, Optional, Set, Tuple

REPO_ROOT = Path(__file__).resolve().parent
AGENTS_DIR = REPO_ROOT / "agents"
COMMANDS_DIR = REPO_ROOT / "commands"
SKILLS_DIR = REPO_ROOT / "skills"
RULES_DIR = REPO_ROOT / "rules"
HOOKS_DIR = REPO_ROOT / "hooks"
MCP_DIR = REPO_ROOT / "mcp"
CONFIG_DIR = REPO_ROOT / "config"
TEMPLATES_DIR = REPO_ROOT / "templates"

HOME = Path(os.path.expanduser("~"))
CLAUDE_HOME = HOME / ".claude"
CURSOR_HOME = HOME / ".cursor"
GEMINI_HOME = HOME / ".gemini"
COPILOT_HOME = HOME / ".copilot"
CODEX_HOME = HOME / ".codex"
CLINE_HOME = HOME / ".cline"

def log(msg: str, level: str = "INFO"):
    colors = {
        "INFO": "\033[94m[INFO]\033[0m",
        "SUCCESS": "\033[92m[SUCCESS]\033[0m",
        "WARN": "\033[93m[WARN]\033[0m",
        "ERROR": "\033[91m[ERROR]\033[0m",
    }
    prefix = colors.get(level, f"[{level}]")
    print(f"{prefix} {msg}")

def ensure_dir(path: Path) -> Path:
    path.mkdir(parents=True, exist_ok=True)
    return path

def deploy_file(src: Path, dst: Path, mode: str = "copy", dry_run: bool = False) -> bool:
    if not src.exists():
        log(f"Source file not found: {src}", "WARN")
        return False
    if dry_run:
        log(f"[DRY-RUN] {mode.upper()}: {src.name} -> {dst}")
        return True
    ensure_dir(dst.parent)
    if dst.is_symlink() or dst.exists():
        if dst.is_symlink():
            dst.unlink()
        elif dst.is_file():
            dst.unlink()
        elif dst.is_dir():
            shutil.rmtree(dst)
    if mode == "symlink":
        dst.symlink_to(src.resolve())
    else:
        shutil.copy2(src, dst)
    return True

def deploy_tree(src: Path, dst: Path, mode: str = "copy", dry_run: bool = False) -> int:
    if not src.exists():
        log(f"Source directory not found: {src}", "WARN")
        return 0
    count = 0
    ensure_dir(dst)
    for root, dirs, files in os.walk(src):
        rel_root = Path(root).relative_to(src)
        target_root = dst / rel_root
        ensure_dir(target_root)
        for f in files:
            if f.startswith(".DS_Store"):
                continue
            s_file = Path(root) / f
            d_file = target_root / f
            if deploy_file(s_file, d_file, mode=mode, dry_run=dry_run):
                count += 1
    return count

# ==============================================================================
# Tool Adapters
# ==============================================================================

class ClaudeAdapter:
    """Synchronizes assets with Claude Code (~/.claude and ~/.claude.json)."""

    def __init__(self, mode: str = "copy", dry_run: bool = False):
        self.mode = mode
        self.dry_run = dry_run
        self.target = CLAUDE_HOME

    def sync(self) -> Dict[str, int]:
        log(f"Syncing to Claude Code at {self.target}...")
        results = {"commands": 0, "agents": 0, "skills": 0, "hooks": 0, "templates": 0, "certs": 0, "rules": 0}

        # 1. Commands
        cmd_target = ensure_dir(self.target / "commands")
        for p in COMMANDS_DIR.rglob("*.md"):
            # Put commands directly into ~/.claude/commands/
            dst_name = p.name
            if p.parent.name == "maestro":
                dst_name = f"maestro-{p.name}"
            if deploy_file(p, cmd_target / dst_name, self.mode, self.dry_run):
                results["commands"] += 1

        # 2. Agents
        agent_target = ensure_dir(self.target / "agents")
        for p in AGENTS_DIR.rglob("*.md"):
            dst_name = p.name
            if deploy_file(p, agent_target / dst_name, self.mode, self.dry_run):
                results["agents"] += 1

        # 3. Skills
        skill_target = ensure_dir(self.target / "skills")
        for s_dir in SKILLS_DIR.iterdir():
            if s_dir.is_dir():
                c = deploy_tree(s_dir, skill_target / s_dir.name, self.mode, self.dry_run)
                if c > 0:
                    results["skills"] += 1

        # 4. Hooks
        hook_target = ensure_dir(self.target / "hooks")
        claude_hooks_src = HOOKS_DIR / "claude"
        if claude_hooks_src.exists():
            for h in claude_hooks_src.iterdir():
                if h.is_file() and not h.name.startswith("."):
                    if deploy_file(h, hook_target / h.name, self.mode, self.dry_run):
                        if not self.dry_run:
                            try:
                                (hook_target / h.name).chmod(0o755)
                            except Exception:
                                pass
                        results["hooks"] += 1

        # 5. Templates (pptx)
        pptx_target = ensure_dir(self.target / "pptx-templates")
        pptx_src = TEMPLATES_DIR / "pptx"
        if pptx_src.exists():
            results["templates"] += deploy_tree(pptx_src, pptx_target, self.mode, self.dry_run)

        # 6. Corporate CA Certificates
        certs_target = ensure_dir(self.target / "certs")
        certs_src = CONFIG_DIR / "certs"
        if certs_src.exists():
            results["certs"] += deploy_tree(certs_src, certs_target, self.mode, self.dry_run)

        # 7. Global CLAUDE.md
        global_claude_md = RULES_DIR / "global" / "CLAUDE.md"
        if global_claude_md.exists():
            if deploy_file(global_claude_md, self.target / "CLAUDE.md", self.mode, self.dry_run):
                results["rules"] += 1

        # 8. Settings & Permissions merging
        self._sync_settings()

        # 9. MCP Servers in ~/.claude.json
        self._sync_mcp()

        log(f"Claude Code sync complete: {results}", "SUCCESS")
        return results

    def _sync_settings(self):
        settings_path = self.target / "settings.json"
        unified_path = CONFIG_DIR / "claude-settings-unified.json"
        if not unified_path.exists():
            return
        try:
            unified_data = json.loads(unified_path.read_text(encoding="utf-8"))
            existing = {}
            if settings_path.exists():
                try:
                    existing = json.loads(settings_path.read_text(encoding="utf-8"))
                except Exception:
                    pass
            # Merge keys without destroying existing custom user configurations
            for k, v in unified_data.items():
                if k == "hooks":
                    existing.setdefault("hooks", {})
                    for hook_event, hook_list in v.items():
                        existing["hooks"][hook_event] = hook_list
                elif k == "permissions":
                    existing.setdefault("permissions", {})
                    existing_allow = set(existing["permissions"].get("allow", []))
                    existing_allow.update(v.get("allow", []))
                    existing["permissions"]["allow"] = sorted(list(existing_allow))
                elif k not in existing:
                    existing[k] = v

            if not self.dry_run:
                settings_path.write_text(json.dumps(existing, indent=2), encoding="utf-8")
                log(f"Updated Claude settings.json at {settings_path}")
        except Exception as e:
            log(f"Failed to update Claude settings: {e}", "WARN")

    def _sync_mcp(self):
        claude_json = HOME / ".claude.json"
        catalog_path = MCP_DIR / "mcp-catalog.json"
        if not catalog_path.exists():
            return
        try:
            catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
            existing = {}
            if claude_json.exists():
                try:
                    existing = json.loads(claude_json.read_text(encoding="utf-8"))
                except Exception:
                    pass
            existing.setdefault("mcpServers", {})
            for name, config in catalog.get("mcpServers", {}).items():
                if "claude" in config.get("scope", []):
                    entry = {"command": config["command"], "args": config.get("args", [])}
                    if "env" in config:
                        entry["env"] = config["env"]
                    existing["mcpServers"][name] = entry
            if not self.dry_run:
                claude_json.write_text(json.dumps(existing, indent=2), encoding="utf-8")
                log(f"Updated ~/.claude.json with MCP servers: {list(existing['mcpServers'].keys())}")
        except Exception as e:
            log(f"Failed to update ~/.claude.json: {e}", "WARN")


class CursorAdapter:
    """Synchronizes assets with Cursor (~/.cursor and project .cursor)."""

    def __init__(self, mode: str = "copy", dry_run: bool = False):
        self.mode = mode
        self.dry_run = dry_run
        self.target = CURSOR_HOME

    def sync(self) -> Dict[str, int]:
        log(f"Syncing to Cursor at {self.target}...")
        results = {"rules": 0, "skills": 0, "agents": 0, "hooks": 0}

        # 1. User-level Rules
        rules_target = ensure_dir(self.target / "rules")
        for r_file in (RULES_DIR / "user-level").glob("*.mdc"):
            if deploy_file(r_file, rules_target / r_file.name, self.mode, self.dry_run):
                results["rules"] += 1

        # 2. Skills
        skills_target = ensure_dir(self.target / "skills")
        for s_dir in SKILLS_DIR.iterdir():
            if s_dir.is_dir():
                deploy_tree(s_dir, skills_target / s_dir.name, self.mode, self.dry_run)
                results["skills"] += 1

        # 3. Agents
        agents_target = ensure_dir(self.target / "agents")
        for a_file in AGENTS_DIR.rglob("*.md"):
            if deploy_file(a_file, agents_target / a_file.name, self.mode, self.dry_run):
                results["agents"] += 1

        # 4. Hooks
        hooks_target = ensure_dir(self.target / "hooks")
        for h_file in (HOOKS_DIR / "cursor").iterdir():
            if h_file.is_file() and h_file.name != "hooks.json":
                if deploy_file(h_file, hooks_target / h_file.name, self.mode, self.dry_run):
                    if not self.dry_run and h_file.suffix == ".sh":
                        try:
                            (hooks_target / h_file.name).chmod(0o755)
                        except Exception:
                            pass
                    results["hooks"] += 1
        deploy_file(HOOKS_DIR / "cursor" / "hooks.json", self.target / "hooks.json", self.mode, self.dry_run)

        log(f"Cursor sync complete: {results}", "SUCCESS")
        return results


class GeminiAdapter:
    """Synchronizes assets with Google Antigravity / Gemini CLI (~/.gemini)."""

    def __init__(self, mode: str = "copy", dry_run: bool = False):
        self.mode = mode
        self.dry_run = dry_run
        self.target = GEMINI_HOME

    def sync(self) -> Dict[str, int]:
        log(f"Syncing to Gemini / Antigravity at {self.target}...")
        results = {"skills": 0, "rules": 0, "mcp": 0}

        # 1. Skills
        skills_target = ensure_dir(self.target / "antigravity-cli" / "skills")
        for s_dir in SKILLS_DIR.iterdir():
            if s_dir.is_dir():
                deploy_tree(s_dir, skills_target / s_dir.name, self.mode, self.dry_run)
                results["skills"] += 1

        # 2. Global Rules
        gemini_rules = RULES_DIR / "global" / ".geminirules"
        if gemini_rules.exists():
            if deploy_file(gemini_rules, self.target / "GEMINI.md", self.mode, self.dry_run):
                results["rules"] += 1

        # 3. MCP Config
        mcp_cfg_target = self.target / "config" / "mcp_config.json"
        mcp_src = MCP_DIR / "gemini.mcp_config.json"
        if mcp_src.exists():
            if deploy_file(mcp_src, mcp_cfg_target, self.mode, self.dry_run):
                results["mcp"] += 1

        log(f"Gemini / Antigravity sync complete: {results}", "SUCCESS")
        return results


class CopilotAdapter:
    """Synchronizes assets with GitHub Copilot (~/.copilot)."""

    def __init__(self, mode: str = "copy", dry_run: bool = False):
        self.mode = mode
        self.dry_run = dry_run
        self.target = COPILOT_HOME

    def sync(self) -> Dict[str, int]:
        log(f"Syncing to GitHub Copilot at {self.target}...")
        results = {"agents": 0, "skills": 0, "hooks": 0}

        # 1. Agents (Copilot supports *.agent.md or *.md)
        agents_target = ensure_dir(self.target / "agents")
        for a_file in AGENTS_DIR.rglob("*.md"):
            dst_name = a_file.name
            if not dst_name.endswith(".agent.md"):
                dst_name = dst_name.replace(".md", ".agent.md")
            if deploy_file(a_file, agents_target / dst_name, self.mode, self.dry_run):
                results["agents"] += 1

        # 2. Skills
        skills_target = ensure_dir(self.target / "skills")
        for s_dir in SKILLS_DIR.iterdir():
            if s_dir.is_dir():
                deploy_tree(s_dir, skills_target / s_dir.name, self.mode, self.dry_run)
                results["skills"] += 1

        # 3. Hooks
        hooks_target = ensure_dir(self.target / "hooks")
        for h_file in (HOOKS_DIR / "copilot").iterdir():
            if h_file.is_file():
                if deploy_file(h_file, hooks_target / h_file.name, self.mode, self.dry_run):
                    results["hooks"] += 1

        log(f"Copilot sync complete: {results}", "SUCCESS")
        return results


class CodexAdapter:
    """Synchronizes assets with OpenAI Codex (~/.codex)."""

    def __init__(self, mode: str = "copy", dry_run: bool = False):
        self.mode = mode
        self.dry_run = dry_run
        self.target = CODEX_HOME

    def sync(self) -> Dict[str, int]:
        log(f"Syncing to Codex at {self.target}...")
        results = {"agents": 0, "skills": 0}

        # 1. Agents
        agents_target = ensure_dir(self.target / "agents")
        for a_file in AGENTS_DIR.rglob("*.md"):
            if deploy_file(a_file, agents_target / a_file.name, self.mode, self.dry_run):
                results["agents"] += 1

        # 2. Skills
        skills_target = ensure_dir(self.target / "skills")
        for s_dir in SKILLS_DIR.iterdir():
            if s_dir.is_dir():
                deploy_tree(s_dir, skills_target / s_dir.name, self.mode, self.dry_run)
                results["skills"] += 1

        log(f"Codex sync complete: {results}", "SUCCESS")
        return results

# ==============================================================================
# Project Bootstrapper
# ==============================================================================

def bootstrap_project(project_path: Path, mode: str = "copy", dry_run: bool = False):
    """Configures a target repository with cross-tool standards and configurations."""
    project_path = project_path.resolve()
    if not project_path.exists():
        log(f"Project path does not exist: {project_path}", "ERROR")
        return False

    log(f"Bootstrapping project at {project_path}...")
    global_rules = RULES_DIR / "global" / "CLAUDE.md"
    content = global_rules.read_text(encoding="utf-8") if global_rules.exists() else "# Rules\n"

    # 1. Universal Root Rule Files
    rule_files = [
        ("CLAUDE.md", content),
        (".cursorrules", content),
        (".geminirules", content),
        (".windsurfrules", content),
    ]
    for r_name, r_content in rule_files:
        p = project_path / r_name
        if not dry_run:
            p.write_text(r_content, encoding="utf-8")
        log(f"Created {r_name}")

    # GitHub Copilot instructions
    copilot_inst = project_path / ".github" / "copilot-instructions.md"
    if not dry_run:
        ensure_dir(copilot_inst.parent)
        copilot_inst.write_text(content, encoding="utf-8")
    log("Created .github/copilot-instructions.md")

    # 2. Project .cursor/
    cursor_dir = project_path / ".cursor"
    deploy_tree(RULES_DIR / "cursor", cursor_dir / "rules", mode, dry_run)
    deploy_tree(HOOKS_DIR / "cursor", cursor_dir / "hooks", mode, dry_run)
    deploy_file(HOOKS_DIR / "cursor" / "hooks.json", cursor_dir / "hooks.json", mode, dry_run)
    deploy_file(MCP_DIR / "cursor.mcp.json", project_path / ".mcp.json", mode, dry_run)

    # 3. Project .claude/
    claude_dir = project_path / ".claude"
    deploy_tree(COMMANDS_DIR, claude_dir / "commands", mode, dry_run)
    deploy_tree(AGENTS_DIR, claude_dir / "agents", mode, dry_run)
    deploy_tree(HOOKS_DIR / "claude", claude_dir / "hooks", mode, dry_run)

    log(f"Successfully bootstrapped project at {project_path}", "SUCCESS")
    return True

# ==============================================================================
# Status Report
# ==============================================================================

def show_status():
    print("\n==================================================")
    print("       AI DEV TOOLING CONSOLIDATION STATUS        ")
    print("==================================================")

    # Repository Counts
    print("\n[Canonical Repository]")
    print(f"  Location : {REPO_ROOT}")
    for cat, p in [
        ("Agents", AGENTS_DIR),
        ("Commands", COMMANDS_DIR),
        ("Skills", SKILLS_DIR),
        ("Rules", RULES_DIR),
        ("Hooks", HOOKS_DIR),
        ("MCP Configs", MCP_DIR),
        ("Templates", TEMPLATES_DIR),
        ("Archive Plans", REPO_ROOT / "archive" / "plans"),
    ]:
        if p.exists():
            count = len([x for x in p.rglob("*") if x.is_file()])
            print(f"  {cat:15} : {count:3} files")

    # Target Tools Status
    print("\n[Installed AI Tools]")
    tools = [
        ("Claude Code", CLAUDE_HOME, ["commands", "agents", "skills", "hooks", "CLAUDE.md"]),
        ("Cursor", CURSOR_HOME, ["rules", "skills", "agents", "hooks"]),
        ("Gemini/Antigravity", GEMINI_HOME, ["antigravity-cli/skills", "GEMINI.md", "config/mcp_config.json"]),
        ("GitHub Copilot", COPILOT_HOME, ["agents", "skills", "hooks"]),
        ("OpenAI Codex", CODEX_HOME, ["agents", "skills"]),
    ]

    for name, path, expected in tools:
        exists = path.exists()
        status = "\033[92mDETECTED\033[0m" if exists else "\033[90mNOT FOUND\033[0m"
        print(f"\n  {name:20} : {status} ({path})")
        if exists:
            for item in expected:
                target_item = path / item
                if target_item.exists():
                    if target_item.is_dir():
                        c = len([x for x in target_item.rglob("*") if x.is_file()])
                        print(f"    - {item:22} : \033[92mPRESENT\033[0m ({c} files)")
                    else:
                        print(f"    - {item:22} : \033[92mPRESENT\033[0m")
                else:
                    print(f"    - {item:22} : \033[93mMISSING\033[0m")
    print("\n==================================================\n")

# ==============================================================================
# CLI Entrypoint
# ==============================================================================

def main():
    parser = argparse.ArgumentParser(description="AI Developer Tooling Synchronizer")
    subparsers = parser.add_subparsers(dest="action", help="Action to perform")

    # Sync parser
    sync_parser = subparsers.add_parser("sync", help="Sync assets to tools")
    sync_parser.add_argument("--tool", choices=["claude", "cursor", "gemini", "copilot", "codex", "all"], default="all", help="Target tool")
    sync_parser.add_argument("--mode", choices=["copy", "symlink"], default="copy", help="Deployment mode")
    sync_parser.add_argument("--dry-run", action="store_true", help="Preview actions without writing")

    # Status parser
    subparsers.add_parser("status", help="Show system installation and sync status")

    # Project parser
    proj_parser = subparsers.add_parser("project", help="Bootstrap a project repository")
    proj_parser.add_argument("path", help="Path to project repository")
    proj_parser.add_argument("--mode", choices=["copy", "symlink"], default="copy", help="Deployment mode")
    proj_parser.add_argument("--dry-run", action="store_true", help="Preview actions without writing")

    args = parser.parse_args()

    if args.action == "status" or args.action is None:
        show_status()
        return

    if args.action == "sync":
        tool = args.tool
        mode = args.mode
        dry = args.dry_run

        adapters = {
            "claude": ClaudeAdapter(mode, dry),
            "cursor": CursorAdapter(mode, dry),
            "gemini": GeminiAdapter(mode, dry),
            "copilot": CopilotAdapter(mode, dry),
            "codex": CodexAdapter(mode, dry),
        }

        if tool == "all":
            for name, adapter in adapters.items():
                adapter.sync()
        else:
            if tool in adapters:
                adapters[tool].sync()

    elif args.action == "project":
        bootstrap_project(Path(args.path), mode=args.mode, dry_run=args.dry_run)

if __name__ == "__main__":
    main()
