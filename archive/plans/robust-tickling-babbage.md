# Plan: Docs Automation System

## Context

The MCP project-local scanning is complete — `maestro mcp setup` already discovers READMEs, AGENTS.md, CLAUDE.md, docstrings, and docs/ directories in any project. Now we need to close the loop: automate the *creation* of documentation infrastructure in any Python project so the MCP server has rich content to serve.

Three new commands extend the existing `maestro docs` group (which already has `build`, `bundle`, `serve`):

1. **`maestro docs init`** — Scaffold a working Sphinx setup + MCP config for any Python project
2. **`maestro docs audit`** — Report missing docstrings, generate stubs, enforce coverage gates
3. **`maestro docs coverage`** — Quick per-package coverage summary

---

## Architecture

New `docs/` subpackage (mirrors `mcp/` pattern):

```
src/di-testing/cli/src/maestro_cli/
  docs/
    __init__.py              # Re-exports: scaffold_project, audit_project, coverage_report
    scaffold.py              # docs init logic — template rendering + file writing
    audit.py                 # AST walker: all public symbols, with/without docstrings
    stub_generator.py        # Generate Google-style docstring skeletons from signatures
    coverage.py              # Aggregate coverage stats per-package/per-file
    templates/               # String templates for generated files
      __init__.py            # Template loader
      conf_py.py             # Sphinx conf.py template
      makefile.py            # Makefile template
      index_rst.py           # index.rst template
      generate_api_rst.py    # _scripts/generate_api_rst.py template
      bundle_docs.py         # _scripts/bundle_docs.py template
```

---

## Reusable Existing Code

| Module | What to reuse |
|--------|--------------|
| `mcp/project_scanner.py` | `scan_project()`, `_should_exclude_dir()`, `ScanResult` — discovers packages/units |
| `mcp/docstring_extractor.py` | `_find_python_files()` — enumerates .py files in a package |
| `_checks/_doc_check.py` | Skip-file patterns, override decorator detection, framework method exemptions |
| `commands/mcp_cmd.py` | `_build_mcp_config()`, `_write_claude_config()` — for `init` to auto-configure MCP |
| `docs/conf.py` (existing) | Template source for the opinionated Sphinx config |
| `docs/Makefile` (existing) | Template source for Makefile targets |

---

## Data Models (`audit.py`)

```python
@dataclass(frozen=True, slots=True)
class ParamInfo:
    name: str
    annotation: str | None
    has_default: bool

@dataclass(frozen=True, slots=True)
class SymbolInfo:
    file_path: Path
    lineno: int
    qualified_name: str
    kind: Literal["module", "class", "function", "method"]
    has_docstring: bool
    params: list[ParamInfo]       # for stub generation
    return_annotation: str | None

@dataclass(frozen=True, slots=True)
class FileCoverage:
    relative_path: str
    total: int
    documented: int

@dataclass(frozen=True, slots=True)
class AuditResult:
    total_symbols: int
    documented_symbols: int
    coverage_pct: float
    missing: list[SymbolInfo]
    per_file: list[FileCoverage]
```

---

## Implementation Phases

### Phase 1: Audit Engine (`docs/audit.py`)

**File:** `src/di-testing/cli/src/maestro_cli/docs/audit.py`

- Walk project using `scan_project()` to discover units
- For each unit, find .py files via `_find_python_files()` pattern
- AST-walk every file, recording ALL public symbols (not just documented ones)
- Apply existing skip logic from `_doc_check.py`: skip private, skip `@override`, skip framework lifecycle methods
- Additionally capture function signatures (params + annotations + return type) for stub generation
- Return `AuditResult`

### Phase 2: Stub Generator (`docs/stub_generator.py`)

**File:** `src/di-testing/cli/src/maestro_cli/docs/stub_generator.py`

- `generate_stub(symbol: SymbolInfo) -> str` — produces Google-style docstring skeleton
- `apply_stubs(file_path: Path, symbols: list[SymbolInfo]) -> str` — returns modified source with stubs inserted
- Handles indentation by using `symbol.lineno` + AST col_offset
- Works bottom-up within a file (insert from last line first to preserve line numbers)

### Phase 3: Coverage Summary (`docs/coverage.py`)

**File:** `src/di-testing/cli/src/maestro_cli/docs/coverage.py`

- Wraps `audit_project()` to produce summary tables
- Groups by package (using unit boundaries from scanner)
- Formats as Rich table or JSON

### Phase 4: Scaffold System (`docs/scaffold.py` + templates)

**File:** `src/di-testing/cli/src/maestro_cli/docs/scaffold.py`

Algorithm:
1. Call `scan_project(project_root)` to discover structure
2. Detect Python packages: dirs with `pyproject.toml` + `src/` layout or `__init__.py`
3. Read project metadata from root `pyproject.toml` (name, version, author)
4. Build `PACKAGES` dict mapping import names to source paths
5. Render each template with discovered data
6. Write `docs/conf.py`, `docs/Makefile`, `docs/index.rst`, `docs/_scripts/*.py`
7. Run `maestro mcp setup` programmatically

Templates are Python modules that take kwargs and return rendered strings (no Jinja2 dependency).

Idempotency: generated files get `# [maestro-generated]` header marker. Re-runs only overwrite files with that marker unless `--force`.

### Phase 5: CLI Wiring (`docs_cmd.py`)

Extend existing `docs_cmd.py` with three new `@app.command()` functions:

```
maestro docs init [--project-root PATH] [--force]
maestro docs audit [--project-root PATH] [--format table|json|github] [--check] [--threshold 80] [--generate-stubs] [--fix]
maestro docs coverage [--project-root PATH] [--format table|json]
```

### Phase 6: Tests

| Test file | Coverage |
|-----------|----------|
| `tests/test_docs_audit.py` | AST extraction of all symbol kinds, skip logic, coverage calculation |
| `tests/test_docs_stub_generator.py` | Stub generation for functions/classes/methods, indentation, --fix application |
| `tests/test_docs_scaffold.py` | Template rendering, idempotent writes, project discovery |
| `tests/test_docs_coverage.py` | Summary aggregation, per-package grouping |

---

## CLI UX

```bash
# In any Python project:
maestro docs init                    # Scaffolds docs/ + configures MCP
maestro docs audit                   # Table of missing docstrings
maestro docs audit --check           # CI gate: exit 1 if < 80% coverage
maestro docs audit --fix             # Auto-insert docstring stubs
maestro docs coverage                # Per-package coverage table
maestro docs build                   # (existing) Build Sphinx HTML/text
maestro docs bundle                  # (existing) Distribute to _docs/
maestro docs serve                   # (existing) Localhost preview
maestro mcp setup                    # (existing) Configure MCP server
```

End-to-end for a new project:
```bash
pip install maestro-cli[mcp]
cd my-project
maestro docs init          # Creates docs/, configures .mcp.json
maestro docs audit --fix   # Generates docstring stubs across all public symbols
maestro docs build         # Builds HTML + text
maestro docs bundle        # Distributes text to _docs/ per package
# MCP server now serves all project docs automatically
```

---

## Verification

1. **Unit tests:** `UV_INDEX="$(pwd)/index" uv run --package maestro-cli pytest src/di-testing/cli/tests/test_docs_*.py -v`
2. **Integration — init in tmp project:** Create a test project with 2 packages, run `maestro docs init`, verify generated files match structure
3. **Integration — audit:** Run `maestro docs audit --format json` on this repo, verify it finds symbols and reports coverage
4. **Integration — fix:** Run `maestro docs audit --fix` on a test file, verify stubs are correctly inserted
5. **CI gate:** Run `maestro docs audit --check --threshold 50` (should pass), then `--threshold 100` (should fail)
6. **MCP round-trip:** After `init` + `build` + `bundle`, run `maestro mcp run --scan-dir .` and verify project docs are searchable
