# Plan: Move Static Property Maps Into the Class Hierarchy

## Context

The deploy package (`maestro_deploy`) maintains 5 static maps that encode knowledge about resource types — knowledge that should live on the resource classes themselves. Every time a new resource type is added, someone has to edit these maps manually. The user's directive: properties belong on the objects, not in external registries.

**What dies:**
1. `RESOURCE_OUTPUT_SCHEMAS` (`_resource_schema.py`) — static dict of abstract properties per type
2. `_CF_PROPERTY_ATTR_MAP` (`_cf_engine.py:170`) — maps property name → CF GetAtt attribute
3. `_IMPLEMENTATION_DESCRIPTORS` (`_cf_engine.py:230`) — duplicates `deployment_metadata` from concrete classes
4. `_KNOWN_IMPLS` (`_cf_iam.py:35`) — hardcoded import paths for lazy class loading

**What survives:** `_PROPERTY_BUILDERS` / `_RESOURCE_BUILDERS` — CF template construction logic (how to format DynamoDB Properties, how to build OpenSearch policies). These are cloud-specific build instructions, not metadata about what a resource *is*.

## Design

### New type: `OutputProperty` (in `maestro_core`)

```python
@dataclass(frozen=True)
class OutputProperty:
    config_key: str
    description: str = ""
    cf_attribute: str | None = None  # e.g. "Arn", "QueueUrl"
```

Lives in `maestro_core/capabilities/deployable.py` alongside existing `Deployable` protocol. The `cf_attribute` is declarative metadata (a string), not a CloudFormation dependency — acceptable on the ABC.

### Each ABC declares `output_properties`

```python
class Database(...):
    output_properties: ClassVar[dict[str, OutputProperty]] = {
        "name": OutputProperty(config_key="table_name", description="The table name"),
        "partition_key": OutputProperty(config_key="partition_key", description="Primary partition key"),
        "arn": OutputProperty(config_key="table_name", description="Resource ARN", cf_attribute="Arn"),
    }
```

Same pattern for FileStore (name, arn), Queue (name, url, arn), VectorDB (name, arn). Default on `DeployableMixin` is `{}`.

### Deploy layer reads from classes, not maps

- `_resource_schema.py` → thin discovery module that reads `output_properties` from the ABC catalog
- `_cf_engine.py` → reads `cf_attribute` from `output_properties` instead of `_CF_PROPERTY_ATTR_MAP`; reads `deployment_metadata` from implementation registry instead of `_IMPLEMENTATION_DESCRIPTORS`
- `_cf_iam.py` → walks the ABC catalog + implementation registry instead of `_KNOWN_IMPLS`

### New registry helper

`get_resource_type_by_name(name: str)` in `_registry.py` — reverse lookup from "Database" string → `Database` class. The deploy layer needs this bridge because `ResourceEntry.abc_type` is a string.

---

## Implementation Steps

### Phase 1: Core — Add `OutputProperty` and ABC declarations

**1.1** `src/di-testing/core/src/maestro_core/capabilities/deployable.py`
- Add `OutputProperty` dataclass (frozen, fields: config_key, description, cf_attribute)
- Add `output_properties: ClassVar[dict[str, OutputProperty]] = {}` to `DeployableMixin`

**1.2** `src/di-testing/core/src/maestro_core/resource/_registry.py`
- Add `get_resource_type_by_name(name: str) -> type[Resource] | None` — scans `_ABC_CATALOG` by `cls.__name__`

**1.3** `src/di-testing/core/src/maestro_core/__init__.py`
- Export `OutputProperty` from deployable imports

**1.4** `src/di-testing/infra/database/src/maestro_database/base.py`
- Add `output_properties` to `Database` class: name (table_name), partition_key (partition_key), arn (table_name, cf_attribute="Arn")

**1.5** `src/di-testing/infra/file-store/src/maestro_file_store/base.py`
- Add `output_properties` to `FileStore`: name (bucket_name), arn (bucket_name, cf_attribute="Arn")

**1.6** `src/di-testing/infra/message-queue/src/maestro_message_queue/base.py`
- Add `output_properties` to `Queue`: name (queue_name), url (queue_name, cf_attribute="QueueUrl"), arn (queue_name, cf_attribute="Arn")

**1.7** `src/di-testing/infra/vectordb/src/maestro_vectordb/base.py`
- Add `output_properties` to `VectorDB`: name (collection_name), arn (collection_name, cf_attribute="Arn")

**1.8** Tests: Add tests for each ABC's `output_properties` in the deploy test suite

**Commit after Phase 1** — all existing tests still pass, no behavior change yet.

### Phase 2: Deploy — Replace static maps with class-hierarchy reads

**2.1** `src/di-testing/deploy/src/maestro_deploy/_resource_schema.py`
- Replace static `RESOURCE_OUTPUT_SCHEMAS` dict with `get_output_schemas()` function that reads from ABC catalog
- Keep `ResourceProperty` dataclass as backward-compat wrapper

**2.2** `src/di-testing/deploy/src/maestro_deploy/_property_resolver.py`
- Change `RESOURCE_OUTPUT_SCHEMAS` import to use `get_output_schemas()` call

**2.3** `src/di-testing/deploy/src/maestro_deploy/_cf_engine.py`
- Delete `_CF_PROPERTY_ATTR_MAP`
- Rewrite `_cf_attribute_for_property()` to read `cf_attribute` from ABC's `output_properties`
- Delete `_IMPLEMENTATION_DESCRIPTORS`
- Add `_get_deployment_metadata(abc_type, implementation)` that discovers via registry
- Rewrite `_derive_logical_id()` to use `_get_deployment_metadata`
- Rewrite `CfEngine.build_from_entry()` to use `_get_deployment_metadata`
- Update `CfEngine.resolve_ref()` to use `get_output_schemas()`

**2.4** `src/di-testing/deploy/src/maestro_deploy/_cf_iam.py`
- Delete `_KNOWN_IMPLS` list
- Rewrite `_build_iam_map_from_implementations()` to walk `get_resource_catalog()` + `get_implementations()`

**2.5** Update tests in `tests/test_resource_schema.py`, `tests/test_cf_engine.py`, `tests/test_cf_vectordb.py`
- Tests for discovery-based schema resolution
- Ensure imports of ABC packages happen before schema access (add fixtures if needed)

**Commit after Phase 2** — static maps are gone, full test suite passes.

---

## Files Modified

| File | Change |
|------|--------|
| `core/.../capabilities/deployable.py` | Add `OutputProperty`, update `DeployableMixin` |
| `core/.../resource/_registry.py` | Add `get_resource_type_by_name()` |
| `core/.../__init__.py` | Export `OutputProperty` |
| `infra/database/.../base.py` | Add `output_properties` ClassVar |
| `infra/file-store/.../base.py` | Add `output_properties` ClassVar |
| `infra/message-queue/.../base.py` | Add `output_properties` ClassVar |
| `infra/vectordb/.../base.py` | Add `output_properties` ClassVar |
| `deploy/.../_resource_schema.py` | Replace static dict with catalog discovery |
| `deploy/.../_property_resolver.py` | Use `get_output_schemas()` |
| `deploy/.../_cf_engine.py` | Delete 3 static maps, use class hierarchy |
| `deploy/.../_cf_iam.py` | Delete `_KNOWN_IMPLS`, use catalog |
| `deploy/tests/test_resource_schema.py` | Update for discovery-based schema |
| `deploy/tests/test_cf_engine.py` | Ensure ABC imports in fixtures |
| `deploy/tests/test_cf_vectordb.py` | Ensure ABC imports in fixtures |

## Verification

1. Run deploy test suite: `cd src/di-testing/deploy && uv run pytest tests/ -x -q`
2. Run core test suite: `cd src/di-testing/core && uv run pytest tests/ -x -q`
3. Run infra package test suites for each modified ABC package
4. Verify: adding a hypothetical new resource type requires ZERO changes to `maestro_deploy`

## Key Invariant After Migration

Adding a new resource type (e.g., `Cache`) requires only:
1. `output_properties` on the ABC — declares what can be `$ref`'d
2. `deployment_metadata` on the AWS implementation — declares CF resource type, IAM, etc.
3. Nothing in `maestro_deploy` changes.
