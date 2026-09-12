# Domain GitHub Actions Template & IaC Generation Support

## Context

Domain projects (`project_kind: domain`) are implemented and committed. However, `maestro init --project-kind domain` currently does NOT scaffold `.github/workflows/` or `pyproject.toml` — meaning CI/CD and IaC generation don't work for domain projects. The user confirmed these are necessary.

**Deploy model: Independent stacks per domain.** Each enabled child domain gets its own generate -> build -> deploy cycle. The parent workflow discovers child domains via `maestro domain list --output json` and fans out using a GitHub Actions matrix strategy.

**IaC generation gap:** `maestro infra generate` calls `require_backend_config()` (`infra_cmd.py:84`), which rejects non-backend projects. Since child backend domains are standalone backend projects, IaC generation already works when run from within a child domain directory. The workflow just needs to `cd` into each child.

**Child pyproject.toml gap:** Backend child domains currently lack `pyproject.toml`, so `uv sync` fails (no deps, no venv, no `maestro` CLI available). Child backend domains need a `pyproject.toml` for framework deps.

## Implementation Plan

### 1. Add `--output` flag to `maestro domain list`

**File:** `commands/domain_cmd.py`

Mirror the `app list` pattern from `app_cmd.py:194-252`:
- Add `output` param: `typer.Option("table", "--output", "-o", help="Output format: table, json, text.")`
- `json` -> `json.dumps(names)` where `names` is a list of enabled domain name strings
- `text` -> one name per line
- `table` -> existing Rich table (unchanged)

This is needed for the workflow template to discover domains at CI time.

### 2. Create domain workflow template

**New file:** `scaffolds/domain/.github/workflows/deploy.yml.tmpl`

Structure (mirrors `scaffolds/project/.github/workflows/deploy.yml.tmpl` pattern):
- **Job 1: `discover`** — checks out code, installs maestro-cli, runs `maestro domain list --output json` -> outputs `matrix`
- **Job 2: `deploy-domain`** — matrix over `fromJson(needs.discover.outputs.matrix)`, for each domain:
  - `cd domains/<domain>`
  - `uv sync --no-dev` (child's own pyproject.toml)
  - `maestro infra generate --env $ENV --image-tag $SHA`
  - `maestro infra validate`
  - For backend domains with apps: `maestro app list --output json` -> build/push each app
  - `maestro deploy run --env $ENV`

Placeholders: `{{PROJECT_NAME}}`, `{{CLOUD_PROVIDER}}`

### 3. Create domain `pyproject.toml` template

**New file:** `scaffolds/domain/pyproject.toml.tmpl`

Minimal — only needs maestro-cli deps for `maestro domain list` at the root level. Actual framework deps live in each child's pyproject.toml.

### 4. Update `_init_domain_project` to scaffold workflow + pyproject.toml

**File:** `commands/init_cmd.py`

Update `_init_domain_project()` to:
- Build substitution dict (same pattern as backend init: `PROJECT_NAME`, `PROJECT_NAME_SNAKE`, `CLOUD_PROVIDER`, `MAESTRO_UV_INDEX`, `MAESTRO_UV_SOURCES`)
- Accept `cloud` parameter (passed from `init()`)
- Create `.github/workflows/` from `scaffolds/domain/.github/workflows/deploy.yml.tmpl`
- Create `pyproject.toml` from `scaffolds/domain/pyproject.toml.tmpl`
- Use `_render()` + `_write_if_missing()` (existing helpers in the file)

Update `init()` call site to pass `cloud` to `_init_domain_project()`.

### 5. Add `pyproject.toml` to child backend domain scaffolding

**File:** `commands/domain_cmd.py`

**New file:** `scaffolds/domain/child-pyproject.toml.tmpl`

Update `_init_domain_child_project()`:
- For backend children, render `scaffolds/domain/child-pyproject.toml.tmpl` -> `pyproject.toml`
- Template includes framework deps (`app`, `core`, `service`, `pyyaml`) and workspace members (`services/*`, `apps/*`) — same deps as `scaffolds/project/pyproject.toml.tmpl` but without parent-level CI artifacts
- Pass index URL and sources blocks so child can resolve maestro packages
- Frontend children do NOT get a pyproject.toml (they use npm)

### 6. Update printed summaries

**File:** `commands/init_cmd.py`

Add lines to `_init_domain_project` summary for new artifacts:
- `.github/workflows/`    CI/CD pipeline (per-domain deploy)
- `pyproject.toml`        project dependencies

### 7. Tests

**Extend `tests/test_project_kind.py`:**
- `test_init_domain_writes_workflow` — verifies `.github/workflows/deploy.yml` exists after `init --project-kind domain`
- `test_init_domain_writes_pyproject` — verifies `pyproject.toml` exists after init
- `test_init_domain_workflow_has_domain_list` — verifies the workflow contains `maestro domain list`

**Extend `tests/test_domain_cmd.py`:**
- `test_domain_list_json_output` — `maestro domain list --output json` returns JSON array
- `test_domain_list_text_output` — one name per line
- `test_domain_list_json_empty` — empty project returns `[]`
- `test_domain_init_backend_has_pyproject` — child backend domain gets `pyproject.toml`
- `test_domain_init_frontend_no_pyproject` — child frontend domain does NOT get `pyproject.toml`

**Update `tests/test_domain_cmd.py`:**
- `test_domain_child_has_no_standalone_artifacts` — remove `pyproject.toml` from "must not exist" assertion (it now exists for backend children)

### 8. Update README.md

Update the domain project section to document:
- `maestro domain list --output json/text/table`
- Domain CI/CD workflow (independent stacks per domain)
- Child pyproject.toml for framework deps

## Key Files

| File | Action |
|---|---|
| `commands/domain_cmd.py` | Add `--output` to `domain_list`, add pyproject.toml to child backend scaffolding |
| `commands/init_cmd.py` | Update `_init_domain_project` to scaffold workflow + pyproject.toml |
| `scaffolds/domain/.github/workflows/deploy.yml.tmpl` | **NEW** — domain CI/CD workflow |
| `scaffolds/domain/pyproject.toml.tmpl` | **NEW** — domain parent pyproject.toml |
| `scaffolds/domain/child-pyproject.toml.tmpl` | **NEW** — child backend domain pyproject.toml |
| `tests/test_domain_cmd.py` | Extend with output format + pyproject.toml tests |
| `tests/test_project_kind.py` | Extend with workflow + pyproject.toml init tests |
| `README.md` | Update domain docs |

All paths relative to `src/di-testing/cli/src/maestro_cli/` unless noted.

## Verification

```bash
cd src/di-testing/cli

# Type check
UV_INDEX=... uv run mypy --strict src/maestro_cli/commands/domain_cmd.py src/maestro_cli/commands/init_cmd.py

# Run affected tests
UV_INDEX=... uv run pytest tests/test_domain_cmd.py tests/test_project_kind.py -v

# Run full suite
UV_INDEX=... uv run pytest tests/ -v
```

## Design Decisions

1. **Independent stacks per domain** — each child domain deploys independently (user-chosen)
2. **Matrix strategy from `domain list --output json`** — mirrors the `app list` pattern for CI discovery
3. **Separate `scaffolds/domain/` directory** — keeps domain templates isolated from `scaffolds/project/` (backend-only)
4. **Child backend domains get `pyproject.toml`** — required for `uv sync` and framework dep resolution in CI
5. **Frontend children skip `pyproject.toml`** — they use npm, no Python deps needed
