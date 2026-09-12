# Plan: Split Vector Index into Project-Local and Global Stores

## Context

Currently the `maestro mcp index` command builds a single ChromaDB index at `<project>/.maestro/vectordb/` that contains BOTH project-local docs AND all bundled maestro-* package docs. This is wrong — a project's index should only contain documentation relevant to that project, not every maestro package installed on the system.

**Desired behavior:**
- `<project>/.maestro/vectordb/` — project-local docs only (README, AGENTS, docs/, docstrings from the scanned project)
- `~/.maestro/vectordb/` — bundled maestro package documentation (shared across all projects, installed globally with the CLI)

---

## Implementation Steps

### Step 1: Update `_vectordb.py` — Add `global_vectordb_path()` helper

File: `src/di-testing/project-mcp/src/maestro_project_mcp/_vectordb.py`

Add a new function alongside the existing `vectordb_path()`:

```python
def global_vectordb_path() -> Path:
    """Return the global vector index path at ~/.maestro/vectordb."""
    return Path.home() / ".maestro" / "vectordb"
```

The existing `vectordb_path(project_root)` stays as-is for project-local indexing.

### Step 2: Update `_vectordb.py` — Parameterize `build_index` to accept a target path

Currently `build_index` takes `project_root` and derives the path via `vectordb_path(project_root)`. It can stay that way — we'll just call it twice with different roots (project root for project docs, `Path.home()` for global). 

Actually cleaner: add a `store_path` parameter so the caller decides where to write:

```python
def build_index(
    store_path: Path,  # was project_root
    chunks: list[DocChunk],
    doc_entries: list[tuple[str, str]],
) -> int:
```

The caller will pass `vectordb_path(project_root)` or `global_vectordb_path()` directly.

### Step 3: Update `_vectordb.py` — Staleness and manifest for both stores

- `is_indexed(store_path)` — already takes a path, just needs callers to pass the right one
- `check_staleness(store_path, current_docs)` — same
- `read_manifest(store_path)` — same
- `semantic_search(store_path, query, n_results)` — same

Actually looking at the current code, these already take `project_root` and internally call `vectordb_path()`. We need to change them to accept the store path directly (or keep the indirection but support both).

**Cleanest approach:** Change internal functions to accept `store_path: Path` directly (the vectordb directory itself), and have callers resolve via `vectordb_path()` or `global_vectordb_path()`.

### Step 4: Update CLI `index` command — Split into two indexes

File: `src/di-testing/cli/src/maestro_cli/commands/mcp_cmd.py`

The `index` command currently builds one index with everything. Split into two phases:

```
maestro mcp index              → builds BOTH (project + global)
maestro mcp index --project    → project-local only
maestro mcp index --global     → global/bundled only
```

Default (no flag) builds both. Implementation:

1. **Project index** at `<project>/.maestro/vectordb/`:
   - Source: `scan_project(scan_dir)` results + docstring extraction
   - Stored via `build_index(vectordb_path(root), project_chunks, project_entries)`

2. **Global index** at `~/.maestro/vectordb/`:
   - Source: `_build_docs_index()` (all installed maestro-* package _docs/)
   - Stored via `build_index(global_vectordb_path(), bundled_chunks, bundled_entries)`

### Step 5: Update server `_semantic_search_bundled` — Search both indexes

File: `src/di-testing/project-mcp/src/maestro_project_mcp/server.py`

`_semantic_search_bundled` and `vector_search` should query BOTH indexes and merge results:

1. Query project index at `vectordb_path(project_root)` if it exists
2. Query global index at `global_vectordb_path()` if it exists
3. Merge and deduplicate results by source_path, keeping higher relevance

### Step 6: Update staleness checks

File: `src/di-testing/cli/src/maestro_cli/commands/mcp_cmd.py`

`_warn_if_stale` should check both stores independently:
- Project staleness: compare project docs against project index manifest
- Global staleness: compare bundled docs against global index manifest

`_gather_current_docs` splits into two functions:
- `_gather_project_docs(scan_dir)` — project scanner results only
- `_gather_bundled_docs()` — `_build_docs_index()` results only

### Step 7: Update `status` command

The `_print_vectordb_status()` function should report both indexes separately:
```
  Project Vector Index: built (45 chunks, 12 docs)
  Global Vector Index: built (320 chunks, 85 docs) [stale — 2 changed]
```

### Step 8: Add `~/.maestro/vectordb/` to .gitignore docs

Already have `.maestro/vectordb/` in gitignore. The global one at `~/.maestro/` isn't in any repo, so no action needed.

### Step 9: Update tests

File: `src/di-testing/project-mcp/tests/test_mcp_vectordb.py`

- Update `build_index` calls to pass store_path instead of project_root
- Add test for `global_vectordb_path()` returning `~/.maestro/vectordb`
- Update staleness tests for the new parameter signatures

File: `src/di-testing/cli/tests/test_mcp_cmd_index.py`
- Tests remain largely the same (mock chromadb check)

---

## Files Modified

| File | Change |
|------|--------|
| `src/di-testing/project-mcp/src/maestro_project_mcp/_vectordb.py` | Add `global_vectordb_path()`, refactor functions to accept `store_path` |
| `src/di-testing/project-mcp/src/maestro_project_mcp/server.py` | Query both indexes in `vector_search` and `_semantic_search_bundled` |
| `src/di-testing/cli/src/maestro_cli/commands/mcp_cmd.py` | Split `index` into project/global, split staleness checks |
| `src/di-testing/project-mcp/tests/test_mcp_vectordb.py` | Update for new signatures |

---

## Verification

```bash
uv run ruff check src/di-testing/project-mcp/ src/di-testing/cli/src/maestro_cli/commands/mcp_cmd.py
UV_INDEX="$(pwd)/index" uv run pytest src/di-testing/project-mcp/tests/ -v
UV_INDEX="$(pwd)/index" uv run pytest src/di-testing/cli/tests/test_mcp_cmd_index.py -v
```
