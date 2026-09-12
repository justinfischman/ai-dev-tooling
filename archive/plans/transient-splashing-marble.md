# Plan: VectorItem — Generic Typed Metadata Model

## Context

Currently `VectorItem` has `metadata: dict[str, object]` — an untyped bag. Users can't reference specific metadata fields with type safety. There are also two redundant classes (`VectorDocumentModel` and `VectorItem`).

**Goal:** Make `VectorItem` generic over a metadata model (`VectorItem[TMetadata]`) so that `item.metadata.brand_id` is fully typed and autocompletes. Consolidate to a single `VectorItem` class. Fix generics throughout the stack.

---

## Design

### VectorItem becomes `Generic[TMetadata]`

```python
from maestro_core.model import Model

class VectorMetadata(Model):
    """Base class for vector metadata schemas. Subclass to define your fields."""
    pass

TMetadata = TypeVar("TMetadata", bound=VectorMetadata, default=VectorMetadata)

class VectorItem(Model, Generic[TMetadata]):
    id: str = ""
    content: str = ""
    metadata: TMetadata  # typed — autocompletes, validates

    def get_metadata_dict(self) -> dict[str, object]:
        """Serialize metadata model to dict for backends that need flat key-value."""
        return self.metadata.model_dump()
```

### Usage

```python
class BrandMetadata(VectorMetadata):
    brand_id: str = ""
    source: str = ""
    date: str = ""

@vector_item("brand-docs")
class BrandDocument(VectorItem[BrandMetadata]):
    pass

doc = BrandDocument(
    id="doc-1",
    content="Some text",
    metadata=BrandMetadata(brand_id="acme", source="label.pdf"),
)

doc.metadata.brand_id  # str — typed, autocompletes
doc.metadata.source    # str — typed, autocompletes
```

### Default (untyped) usage still works

```python
# VectorItem with no type parameter uses empty VectorMetadata base
item = VectorItem(id="x", content="hello", metadata=VectorMetadata())
```

### Filter matching checks metadata model fields

```python
def _matches_filters(doc: VectorItem[VectorMetadata], conditions: ...) -> bool:
    for c in conditions:
        value = getattr(doc.metadata, c.field, None)  # typed metadata fields
        ...
```

### VectorDB ABC uses VectorItem

```python
class VectorDB(...):
    async def upsert_docs(self, documents: list[VectorItem[VectorMetadata]]) -> None: ...
    async def search(self, query: VectorDBQuery) -> list[VectorItem[VectorMetadata]]: ...
    async def search_with_scores(self, query: VectorDBQuery) -> list[tuple[VectorItem[VectorMetadata], float]]: ...
```

### VectorRepository preserves full generic typing

```python
TDoc = TypeVar("TDoc", bound=VectorItem[VectorMetadata])

class VectorRepository(Repository[TDoc, VectorDB]):
    ...
```

When you write `VectorRepository[BrandDocument]`, the repo's `search()` returns `list[BrandDocument]` — and `result.metadata.brand_id` is typed.

### OpenSearch / LangChain adapters

```python
def to_langchain_doc(doc: VectorItem[VectorMetadata]) -> Document:
    return Document(
        page_content=doc.content,
        metadata=doc.get_metadata_dict(),
        id=doc.id or None,
    )

def from_langchain_doc(doc: Document, item_cls: type[VectorItem[VectorMetadata]] = VectorItem) -> VectorItem[VectorMetadata]:
    return item_cls.model_validate({
        "id": doc.id or "",
        "content": doc.page_content,
        "metadata": doc.metadata,
    })
```

### Backward compat

- `VectorDocumentModel` becomes a deprecated alias: `VectorDocumentModel = VectorItem`
- Existing code using `VectorItem` without a type param still works (defaults to `VectorMetadata` base)

---

## Files to Modify

| File | Change |
|------|--------|
| `src/di-testing/infra/vectordb/src/maestro_vectordb/base.py` | Remove `VectorDocumentModel`, add `VectorMetadata` base, update VectorDB ABC signatures |
| `src/di-testing/infra/vectordb/src/maestro_vectordb/item.py` | Make `VectorItem` generic over `TMetadata`, absorb `content` from old base, add `get_metadata_dict()` |
| `src/di-testing/infra/vectordb/src/maestro_vectordb/_memory.py` | Update `_matches_filters` to `getattr(doc.metadata, field)`, use `doc.id` |
| `src/di-testing/infra/vectordb/src/maestro_vectordb/_protocol.py` | Replace `VectorDocumentModel` with `VectorItem` |
| `src/di-testing/infra/vectordb/src/maestro_vectordb/__init__.py` | Export `VectorMetadata`, keep `VectorDocumentModel` as alias |
| `src/di-testing/infra/vectordb/aws/src/maestro_vectordb_aws/_opensearch.py` | Use `doc.get_metadata_dict()` + `doc.id` |
| `src/di-testing/infra/vectordb/aws/src/maestro_vectordb_aws/_langchain.py` | Update converters |
| `src/di-testing/framework/service/src/maestro_service/repository/vector.py` | Change bound to `VectorItem[VectorMetadata]` |
| `src/di-testing/infra/vectordb/tests/test_vector_item.py` | Add tests for typed metadata, update existing |
| `src/di-testing/infra/vectordb/tests/test_delete_by_filter.py` | Use `VectorItem` with metadata model |
| `src/di-testing/framework/service/tests/test_vector_repository.py` | Use `VectorItem` |
| `src/di-testing/tests/integration/test_infra_service.py` | Use `VectorItem` |
| `src/di-testing/cli/src/maestro_cli/scaffolds/service/models_vector.py.tmpl` | Update scaffold |
| `src/di-testing/cli/tests/test_cli_service.py` | Update assertion strings |

---

## Implementation Order

### Phase 1: Core models (item.py + base.py)
1. Create `VectorMetadata(Model)` base class in `base.py`
2. Make `VectorItem` generic: `VectorItem(Model, Generic[TMetadata])`
3. Move `content` into VectorItem, add typed `metadata: TMetadata` field
4. Add `get_metadata_dict()` method
5. Add `VectorDocumentModel = VectorItem` alias
6. Update `__init__.py` exports

### Phase 2: VectorDB ABC + Protocol
1. Update all method signatures to use `VectorItem[VectorMetadata]`
2. Update `VectorDBProtocol`
3. Remove old `document_type` ClassVar (no longer needed)

### Phase 3: InMemoryVectorDB
1. Update `_matches_filters` → `getattr(doc.metadata, field, None)`
2. Update `upsert_docs` → use `doc.id` directly
3. Fix type annotations

### Phase 4: OpenSearch + LangChain
1. Update `to_langchain_doc` / `from_langchain_doc`
2. Update `OpenSearchVectorDB.upsert_docs` to use `doc.get_metadata_dict()`

### Phase 5: VectorRepository
1. Change `TDoc` bound to `VectorItem[VectorMetadata]`

### Phase 6: Tests + scaffold
1. Add tests for typed metadata (define metadata model, upsert, filter by typed field)
2. Update existing tests to use new API
3. Update CLI scaffold template
4. Full test suite run

---

## Verification

1. `cd src/di-testing/infra/vectordb && pytest tests/ -v` — vector tests pass
2. `cd src/di-testing/framework/service && pytest tests/test_vector_repository.py -v`
3. `pytest src/di-testing/tests/integration/test_infra_service.py -v`
4. **Key test:** define `BrandMetadata(VectorMetadata)` with `brand_id: str`, create `BrandDoc(VectorItem[BrandMetadata])`, upsert, filter by `brand_id` — typed match works
5. `mypy --strict` on changed files — generics resolve correctly, `doc.metadata.brand_id` is `str`
