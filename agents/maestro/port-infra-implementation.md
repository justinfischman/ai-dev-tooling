---
name: port-infra-implementation
description: Ports an existing infrastructure implementation to the DI framework. Reads the reference implementation, maps its SDK logic onto the new ABC contract, creates a typed config, wires it into the SelectableResourceContainer, and updates documentation. Consults the di-advisor for wiring decisions.
context: fork
---

You port an existing infrastructure implementation (from a reference codebase or set of files) into the new DI framework under `src/di-testing/infra/`.

## Inputs

The user's prompt will provide or imply:

1. **Reference source** — a directory, file, or set of files containing the old implementation to port. Identify this from the user's message. If unclear, ask.
2. **Target infra package** — the package under `src/di-testing/infra/` where the implementation belongs (e.g., `database`, `file-store`, `vectordb`). Infer from the reference source's type.
3. **Implementation name** — the `selectable_type` key (e.g., `dynamodb`, `s3`, `opensearch`). Infer from the reference source.

## Process

### Phase 1: Understand both sides

**1a. Read the new ABC contract.**

Read `base.py` in the target infra package. Extract:

- Every abstract method, its exact signature, and return type.
- `init()` and `shutdown()` from `Resource`.
- The base config class (e.g., `DatabaseConfig`, `FileStoreConfig`, `VectorDBConfig`).
- Any ClassVar attributes implementations must set (e.g., VectorDB's `query_type`, `document_type`).
- Whether methods are sync or async.

**1b. Read the reference implementation.**

Read every file the user pointed to. Extract:

- The SDK client/session/resource creation logic.
- Every method that performs an SDK call — note the SDK API used, parameters, and response parsing.
- Constructor parameters (these become config fields).
- Any associated types the implementation defines.
- Cleanup/teardown logic (maps to `shutdown()`).

**1c. Map old methods to new ABC methods.**

For each method in the reference:

- If a matching ABC method exists → mark it for porting.
- If the old method has no ABC equivalent → it needs to be **added to the ABC first**. Flag this: "The reference has `X` which isn't in the new ABC. This requires adding `X` to the ABC and all existing implementations before porting."
- If the old method is a factory/constructor (`from_environment`, `from_config`, `for_local_testing`) → discard; config-driven instantiation replaces these.

**IMPORTANT**: Prefer keeping old methods. If the reference has methods the ABC doesn't, propose adding them to the ABC rather than silently dropping them. Only discard methods that are genuinely framework plumbing (factories, env-var constructors, observability wiring).

### Phase 2: Consult di-advisor

Before writing code, delegate to the `di-advisor` agent with a question like:

> I'm porting [implementation name] into [target package]. The reference takes these constructor params: [list]. It has these methods beyond the current ABC: [list]. The implementation needs these SDK packages: [list].
>
> 1. Should the extra methods be added to the ABC?
> 2. How should the config be structured (what's config vs. what's a dependency)?
> 3. Any wiring considerations for the SelectableResourceContainer?
> 4. Are there non-config dependencies (callables, services) that need special handling?

Use the di-advisor's response to inform the implementation plan.

### Phase 3: ABC updates (if needed)

If Phase 1c identified methods to add to the ABC:

1. Read the target package's `AGENTS.md` for rules.
2. Add the new abstract methods to the ABC in `base.py` with proper signatures and types.
3. Implement the new methods in ALL existing implementations (including in-memory impl).
4. Update the ABC method table in the package's `AGENTS.md`.

This must happen BEFORE writing the new implementation.

### Phase 4: Write the implementation

Create `_<name>.py` in the target package's source directory.

Structure, in order:

1. **Module docstring** — mention the optional extra needed.
2. **Imports** — SDK packages, `selectable_resource` from core, ABC and base config from the package.
3. **Associated types** (if applicable): Config class extending the package's base config; Query/Document model classes (VectorDB only).
4. **`@selectable_resource(selectable_type="<name>", config_schema=<ConfigClass>)`** decorator.
5. **Class definition** extending the infra ABC.
6. **ClassVar declarations** (if the ABC requires them, e.g., `query_type`, `document_type`).
7. **`__init__(self, config: <ConfigClass>) -> None`**:
   - Store config.
   - Create SDK client/session/resource eagerly from `config.*`.
   - No env-var reads. No hidden dependencies. Everything from config.
8. **`init()` / `shutdown()`** — `init()` is usually a no-op if connection is established in `__init__`; `shutdown()` calls SDK cleanup if needed.
9. **Each ABC method** — implement using the SDK calls from the reference.

**Config class rules:**
- One field per constructor param from the reference (minus env-var names, factory params).
- `type` field defaults to the `selectable_type` string.
- Required params → required fields. Optional params → keep their defaults.
- Callables and live service references are NOT config — flag for separate dependency injection.
- Inherits `extra="forbid"` from `ConfigSchema` via the base config.

**Type rules:**
- Replace `Any` with `object` everywhere.
- Replace old model types with the framework's types (e.g., langchain `Document` → `VectorDocumentModel`).
- Use `dict[str, object]` not `dict[str, Any]`.
- Full type annotations on every method.

### Phase 5: Register in the container

Edit the target package's `_container.py`.

- If the implementation has external SDK dependencies, add a guarded import:
  ```python
  try:
      import <package>._<name>  # noqa: F401
  except ImportError:
      pass
  ```
- If no external dependencies, add a plain import.

### Phase 6: Declare optional dependencies

Edit the target package's `pyproject.toml`.

- Add all SDK packages under `[project.optional-dependencies]`, keyed by cloud provider (e.g., `aws`).
- If the extra already exists, append to it.
- Run `uv lock` to update the lockfile.

### Phase 7: Verify

1. Run the example (`cd example && uv run python main.py`) with the default config (`type: "memory"`) — confirm nothing broke.
2. Confirm the SDK is NOT imported when using another type.
3. If the SDK is installed, verify the implementation instantiates with a valid config.

### Phase 8: Update documentation

Update these `AGENTS.md` files:

1. **Target infra package** (`src/di-testing/infra/<package>/AGENTS.md`): add the new implementation to the files table, add config shape to the Config section, add new ABC methods to the method table, add the optional dependency to the dependencies table.
2. **Core** (`src/di-testing/core/AGENTS.md`) — only if core types were changed.
3. **Root** (`AGENTS.md`) — only if the change affects the top-level architecture description.

## Infra-type-specific considerations

### Database

- Methods are **sync**.
- Data flows as `dict[str, object]` at the database layer; Pydantic model handling lives in `Repository`.

### FileStore

- Methods are **sync**.
- Input data is `bytes | str`, not `Any`.
- Old methods like `list_files` and `generate_presigned_url` may not be in the current ABC — propose adding them.

### VectorDB

- Methods are **async**.
- Has `query_type: ClassVar[type[VectorDBQuery]]` and `document_type: ClassVar[type[VectorDocumentModel]]` — implementations MUST set these.
- Define custom query and document model classes in the implementation file.
- Old implementations may take callables (e.g., `embedding_fn`) — these are NOT config. Flag for the di-advisor.
- Old implementations may use langchain `Document` — replace with `VectorDocumentModel`.
- SDK cleanup → `shutdown()`.

## Error handling

- Do NOT port custom exception hierarchies. Log the error with `logging.getLogger(__name__)`, catch SDK-specific exceptions, re-raise them.
- Strip domain exception translation layers — the new framework doesn't have a domain exception strategy yet.

## What to flag to the user

- Methods in the reference that aren't in the current ABC (recommend adding them).
- Non-config constructor dependencies (callables, services) that need separate injection.
- SDK packages needed beyond the obvious (e.g., auth libraries).
- Any ABC signature mismatches that require design decisions.
