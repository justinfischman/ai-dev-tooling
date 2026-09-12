# Plan: Add `project_kind: domain` to Maestro CLI

## Context

A domain project is a maestro project that contains other maestro projects (called "domains"). Each domain is a full backend/frontend project with its own `.maestro/`, `apps/`, `services/`. The parent project knows what domains exist and can delegate commands to them. Individual domains work independently when you `cd` into them — no changes to existing commands needed.

```
my-platform/
  .maestro/
    config.yaml          # project_kind: "domain"
    registry.yaml        # domains section (not apps/services)
  domains/
    billing/
      .maestro/          # project_kind: "backend"
      apps/
      services/
    shipping/
      .maestro/          # project_kind: "backend"
      apps/
      services/
```

## Files to Modify

### 1. `src/di-testing/cli/src/maestro_cli/_config.py`
- Add `DomainPathsConfig` (just a `domains` path field, default `"domains"`)
- Add `DomainMaestroConfig(MaestroProjectConfigBase)` with `project_kind: Literal["domain"]` and `paths: DomainPathsConfig`
- Update `load_project_config()` discriminator to accept `"domain"` as valid kind and return `DomainMaestroConfig`
- Update return type annotation to `MaestroConfig | FrontendMaestroConfig | DomainMaestroConfig`

### 2. `src/di-testing/cli/src/maestro_cli/_registry.py`
- Add `DomainEntry(BaseModel)` with fields: `path: str`, `enabled: bool = True`, `project_kind: str = "backend"`
- Add `domains: dict[str, DomainEntry]` to `MaestroRegistry` (default empty dict)
- Add domain CRUD methods: `add_domain`, `remove_domain`, `list_domains`, `set_domain_enabled`

### 3. `src/di-testing/cli/src/maestro_cli/commands/init_cmd.py`
- Add `"domain"` to valid `--project-kind` values
- Add `_init_domain_project(root, project_name)` function that creates:
  - `.maestro/config.yaml` with `DomainMaestroConfig`
  - `.maestro/registry.yaml` (empty domains)
  - `.maestro/state/`
  - `domains/` directory with `.gitkeep`
  - Root `.gitignore`

### 4. `src/di-testing/cli/src/maestro_cli/commands/domain_cmd.py` (NEW)
- Typer group with subcommands:
  - `init --name <name> --project-kind backend|frontend` — scaffolds a child domain by calling the existing `init` logic on `domains/<name>/`
  - `list` — shows registered domains (table format)
  - `remove --name <name> [--delete]` — unregisters (optionally deletes dir)
  - `enable <name>` / `disable <name>` — toggle enabled state

### 5. `src/di-testing/cli/src/maestro_cli/main.py`
- Import `domain_cmd`
- Register: `app.add_typer(domain_cmd.app, name="domain", help="Manage domains within a domain project.")`

## Files to Add (Tests)

### 6. `src/di-testing/cli/tests/test_domain_cmd.py`
- Test `DomainMaestroConfig` load/save roundtrip
- Test `load_project_config` handles `project_kind: "domain"`
- Test domain registry CRUD (add, remove, list, enable/disable)
- Test `maestro init --project-kind domain` scaffolds correctly
- Test `maestro domain init --name billing` creates child project
- Test `maestro domain list` output
- Test existing `require_backend_config` rejects domain config

## Key Patterns to Follow

- `DomainMaestroConfig` mirrors `FrontendMaestroConfig` shape (minimal, `extra: "forbid"`)
- `DomainEntry` mirrors `ServiceEntry` shape (simple path + enabled)
- `_init_domain_project` mirrors `_init_frontend_project` pattern
- `domain_cmd.py` follows `service_cmd.py` structure (Typer group, console, `_load_registry` helper)
- Domain init delegates to existing `init_cmd.init()` for the child project

## What Does NOT Change

- No existing commands (run, build, deploy, test, etc.) are modified
- No framework runtime changes
- `find_project_root()` walk-up behavior unchanged — `cd domains/billing && maestro run` naturally scopes to billing
- `require_backend_config()` will reject domain projects (same as it rejects frontend) — backend-only commands stay backend-only

## Future (not implemented now, but design accommodates)

- `maestro domain run [--all | <name>]` — iterate enabled domains, shell out to `maestro -p <domain_path> run`
- `maestro domain test [--all | <name>]` — same pattern
- `maestro domain build [--all | <name>]` — same pattern
- GitHub Actions template at domain level that iterates `maestro domain list --output json` and deploys each

## Verification

1. `cd src/di-testing/cli && uv run pytest tests/test_domain_cmd.py tests/test_project_kind.py tests/test_cli_registry.py -v`
2. Manual: `maestro init --project-kind domain -n my-platform /tmp/test-domain`
3. Manual: `cd /tmp/test-domain && maestro domain init --name billing`
4. Verify: `/tmp/test-domain/domains/billing/.maestro/config.yaml` exists with `project_kind: backend`
5. Verify: `maestro domain list` from `/tmp/test-domain` shows billing
