# Veracode Scan Pipeline — Implementation Plan

## Context

The rco-base repository has a monolithic Veracode workflow hardcoded to 4 components (backend, frontend, admin-backend, admin-frontend). This codebase is a Python-only uv workspace with 45 apps and 111 services, using the Maestro framework for build/deploy orchestration. The goal is a **reusable, generic** Veracode scanning workflow that works across any Maestro project without per-project YAML editing — add an app via `maestro app add`, it's automatically in the next scan.

The user explicitly noted: do NOT use "check" terminology (it's a domain term for compliance checks in this codebase). Use "scan" instead.

## Approach: Two-File Pattern

### File 1: `.github/workflows/_reusable-veracode-scan.yml`

A **generic reusable workflow** any project can call. Handles all Veracode mechanics:

**Inputs:**
- `sources` — JSON array of source directories to package (e.g. `["services","apps"]`)
- `app_name` — Veracode application profile name
- `scan_type` — `policy` or `sandbox` (default: policy)
- `python_version` — optional (default: `3.12`)
- `node_version` — optional (empty = skip Node setup)
- `setup_commands` — shell commands to run before packaging (dependency resolution, Maestro bootstrap, etc.)
- `runner` — runner label (default: `ubuntu-latest`)
- `timeout_minutes` — Veracode scan timeout (default: `60`)

**Secrets:**
- `veracode_api_id` — Veracode API ID
- `veracode_api_key` — Veracode API Key

**Steps:**
1. Checkout
2. Set up Python (if `python_version` provided)
3. Set up Node (if `node_version` provided)
4. Install Java 17 (Veracode CLI requires it)
5. Install Veracode CLI
6. Run `setup_commands` (caller's dependency resolution — uv sync, npm ci, pip install, Maestro bootstrap, etc.)
7. Create artifacts directory
8. Loop over `sources` array — run `veracode package --source <dir> --output veracode-artifacts --trust` for each
9. List artifacts (diagnostic)
10. Upload & scan via `veracode/veracode-uploadandscan-action@master`

**Why this is generic:** No language-specific logic baked in. The caller passes whatever setup it needs. Works for Python/uv, Python/pip, Node/npm, mixed — anything `veracode package` can auto-detect.

---

### File 2: `.github/workflows/veracode-scan.yml`

A **project-specific caller** for this codebase. Thin wrapper that:

**Triggers:**
- `workflow_dispatch` with manual toggle inputs (run scan yes/no, which source groups)
- `push` to configurable branches (commented out by default, like rco-base pattern)

**Jobs:**

**Single job: `veracode-scan`**
- Calls `_reusable-veracode-scan.yml` with:
  - `sources`: defaults to `["apps","services"]`, overridable via `workflow_dispatch` input
  - `app_name`: project's Veracode profile name
  - `setup_commands`: the full Maestro bootstrap + uv sync sequence
  - Secrets forwarded via `secrets: inherit`

---

## Files to Create

| File | Purpose |
|---|---|
| `.github/workflows/_reusable-veracode-scan.yml` | Generic reusable workflow |
| `.github/workflows/veracode-scan.yml` | Project-specific caller |

## Key Design Decisions

1. **`veracode package` does language auto-detection** — we don't need separate Node/Python packaging logic in the reusable workflow. We just pass source dirs.

2. **`setup_commands` input** — single multiline string for all pre-packaging work. Keeps the reusable workflow language-agnostic. Each project puts its own setup here.

3. **No matrix strategy for sources** — `veracode package` is called in a loop within one job (not parallelized across jobs). This keeps artifacts in one directory for a single upload. Veracode policy scans are per-application-profile, not per-component.

4. **Toggle pattern preserved** — like rco-base, the scan is off by default and enabled via `workflow_dispatch` or env var toggle. Avoids burning Veracode scan minutes on every push.

5. **`secrets: inherit`** on the caller — simplest secret forwarding. Secrets are defined once as GitHub environment/repo secrets.

## Verification

1. Validate YAML syntax: `python -c "import yaml; yaml.safe_load(open('.github/workflows/_reusable-veracode-scan.yml'))"`
2. Verify `workflow_call` inputs match between caller and callee
3. Confirm Maestro bootstrap steps match the working pattern in existing `deploy.yml`
4. The workflow is toggle-gated — won't actually run Veracode without `RUN_SCAN: 'true'` and valid secrets
