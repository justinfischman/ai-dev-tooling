## Phase 1: Structure and Metadata

**Run the independent evidence operations concurrently when supported:**

1. **Read-only source exploration** for directory layout:
   - Scan the target path at depth 3, excluding node_modules, __pycache__, .git, dist, build
   - Return file tree, counts by extension, subdirectory sizes

2. **Read-only source exploration** for metadata:
   - Read `{target}/AGENTS.md`, `{target}/README.md`, `{parent}/AGENTS.md`, `{target}/__init__.py` or `{target}/index.ts`, `{target}/pyproject.toml` or `{target}/package.json`
   - Goal: "extract the module's purpose, public exports, and external dependencies — skip implementation details"

From these outputs, derive:
- **Purpose**: what the module/package does, which architecture layer it occupies
- **Public API surface**: exported symbols and their signatures
- **External dependencies**: third-party packages it uses

---

