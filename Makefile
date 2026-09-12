.PHONY: help status sync-all sync-claude sync-cursor sync-gemini sync-copilot sync-codex dry-run

help:
	@echo "AI Developer Tooling Management"
	@echo ""
	@echo "Usage:"
	@echo "  make status         Show installation and sync status across all tools"
	@echo "  make sync-all       Deploy and sync assets to all detected tools"
	@echo "  make sync-claude    Sync to Claude Code (~/.claude)"
	@echo "  make sync-cursor    Sync to Cursor (~/.cursor)"
	@echo "  make sync-gemini    Sync to Gemini / Antigravity (~/.gemini)"
	@echo "  make sync-copilot   Sync to GitHub Copilot (~/.copilot)"
	@echo "  make sync-codex     Sync to OpenAI Codex (~/.codex)"
	@echo "  make dry-run        Preview all sync actions without writing files"
	@echo "  make project PATH=  Bootstrap a target repository with cross-tool configs"
	@echo ""

status:
	@./sync.sh status

sync-all:
	@./sync.sh sync --all

sync-claude:
	@./sync.sh sync --tool claude

sync-cursor:
	@./sync.sh sync --tool cursor

sync-gemini:
	@./sync.sh sync --tool gemini

sync-copilot:
	@./sync.sh sync --tool copilot

sync-codex:
	@./sync.sh sync --tool codex

dry-run:
	@./sync.sh sync --all --dry-run

project:
	@if [ -z "$(PATH)" ]; then echo "Error: Specify PATH=<path_to_project>"; exit 1; fi
	@./sync.sh project "$(PATH)"
