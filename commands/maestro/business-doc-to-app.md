---
name: Business Doc to App
description: Converts a business specification, PRD, or design document into a maestro app scaffold with handlers, models, service wiring, and tests
---

# Business Doc to App

Convert a business specification or design document into a working maestro app scaffold.

## Step 1: Get the Document

Ask the user to provide:
1. **Document**: Paste the business spec, PRD, or design doc text
2. **App name**: Suggested name, or derive from the document
3. **Scope**: Full app scaffold, or just the handler/model layer?

## Step 2: Parse the Document

Read the document and extract:

- **App purpose**: What does this app do in one sentence?
- **Actions**: What operations/commands does it handle? (each becomes a handler)
- **Entities**: What data structures are involved? (each becomes a Pydantic model)
- **Inputs**: What does each action receive? (handler input models)
- **Outputs**: What does each action return? (handler output models)
- **External services**: What infra is needed? (LLM, vector store, DB, etc.)
- **Business rules**: What validation or logic must be enforced?

Present the parsed structure to the user for confirmation before generating code:

```
PARSED SPEC

App: {app_name}
Purpose: {one-sentence purpose}

Handlers:
1. {HandlerName} — {what it does}
   Input: {input_fields}
   Output: {output_fields}

Models:
- {ModelName}: {fields}

Infrastructure:
- {infra_package}: {why it's needed}

Business Rules:
1. {rule}
2. {rule}
```

## Step 3: Consult the Advisors

Before generating code:
- Invoke `maestro-advisor` to confirm the right package structure and wiring pattern
- Invoke `maestro-infra-catalog` to look up the correct ABCs/config keys for each infra package
- Check whether any existing services already provide what's needed (reuse over create)

## Step 4: Generate the App

Use `maestro-app-builder` to generate:
- `main.py` with `build_app()` factory
- Handler class(es) implementing the `HandlerBase` interface
- Pydantic input/output models
- `config.yaml` with required infra configuration keys
- `pyproject.toml` with correct dependencies

Each handler must:
- Accept a typed input model
- Return a typed output model
- Log at appropriate levels using `MaestroLogger`
- Have complete type annotations
- Have a corresponding test stub

## Step 5: Generate Tests

For each handler, generate a test stub:
- Happy path test with representative input
- Error/edge case test (invalid input, missing data)
- Mock the infra dependencies at the boundary

## Step 6: Wire into DI Container

Use `maestro-wiring-guide` to register the app in the correct layer.

## Step 7: Generate Documentation

Create `AGENTS.md` for the new app:
- What it does and why
- Handler interfaces (inputs/outputs)
- Required config keys
- How to extend it with new handlers

## Step 8: Validate

```bash
cd src/{app_name}
uv lock
python -c "from {app_name} import build_app; print('imports OK')"
mypy --strict src/{app_name}/
ruff check src/{app_name}/
pytest tests/ -v
```

## Output

```
APP SCAFFOLD COMPLETE: {app_name}

Source: {document title or "provided spec"}
Handlers: {count} generated
Models: {count} generated
Infra wired: {list}

Files created:
- src/{app_name}/src/{app_name}/main.py
- src/{app_name}/src/{app_name}/handlers/{name}_handler.py
- src/{app_name}/src/{app_name}/models.py
- src/{app_name}/config.yaml
- src/{app_name}/pyproject.toml
- src/{app_name}/AGENTS.md
- tests/test_{app_name}.py

Validation:
- [ ] Imports work
- [ ] Type checking passes
- [ ] Tests pass (stubs)
```
