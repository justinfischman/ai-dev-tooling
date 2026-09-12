---
name: Create Service App
description: Scaffold a new maestro service or application — creates the full directory structure, pyproject.toml, service class, repository, models, handlers, and wires into the DI container
---

# Create Service App

Scaffold a new maestro service or app following established project conventions.

## Step 1: Clarify What to Build

Ask the user for:
1. **Name**: The service/app name (e.g., `data-quality`, `check-executor`)
2. **Type**: Service (domain logic) or App (a runnable agent app)?
3. **Infra needed**: Which infra packages are required? (bedrock, opensearch, s3, etc.)
4. **Domain**: What does this service/app do in one sentence?

## Step 2: Consult the Advisors

Before generating any files, invoke the `maestro-advisor` agent to:
- Confirm the correct package type (service vs app vs hybrid)
- Identify which infra packages to wire
- Verify naming conventions for this type of package
- Flag any existing packages that might already do what is needed

Also invoke `maestro-infra-catalog` to look up the correct ABCs and config keys for each required infra backend.

## Step 3: Determine Package Layout

**Service layout:**
```
src/{service_name}/
├── pyproject.toml
├── src/
│   └── {service_name}/
│       ├── __init__.py
│       ├── models.py          # Pydantic models for domain entities
│       ├── repository.py      # Repo subclass (if DB needed)
│       └── service.py         # Service class with business logic
└── tests/
    └── test_{service_name}.py
```

**App layout:**
```
src/{app_name}/
├── pyproject.toml
├── src/
│   └── {app_name}/
│       ├── __init__.py
│       ├── main.py            # build_app() factory
│       ├── handlers/
│       │   └── {action}_handler.py
│       └── config.yaml        # App-level config
└── tests/
    └── test_{app_name}.py
```

## Step 4: Generate the Files

Use `maestro-service-builder` for service packages or `maestro-app-builder` for app packages.

Each generated file must:
- Follow the project's `TacticCheck`/`BaseService` base class pattern
- Use `MaestroLogger.get_logger(__name__)` (not stdlib logging)
- Have full type annotations on all public methods
- Have a corresponding test stub

## Step 5: Wire into DI Container

Use `maestro-wiring-guide` to:
- Register the new service/repository at the correct layer
- Add the `provide()` call in the right config file
- Verify registration order (core → infra → service → app)

## Step 6: Update Documentation

After generating:
- Write `AGENTS.md` for the new package describing what it does, its public API, and how to extend it
- Update the parent directory's AGENTS.md if it lists available packages

## Step 7: Run Validation

```bash
cd src/{new_package}
uv lock
python -c "from {package_name} import *; print('imports OK')"
mypy --strict src/{package_name}/
ruff check src/{package_name}/
pytest tests/ -v
```

## Output

```
SCAFFOLD COMPLETE: {package_name}

Files created:
- src/{package_name}/pyproject.toml
- src/{package_name}/src/{package_name}/__init__.py
- src/{package_name}/src/{package_name}/{main_file}.py
- tests/test_{package_name}.py
- src/{package_name}/AGENTS.md

DI wiring:
- Registered in: {config_file}
- Registration layer: {core|infra|service|app}

Validation:
- [ ] Imports work
- [ ] Type checking passes
- [ ] Tests pass (initial stubs)
```
