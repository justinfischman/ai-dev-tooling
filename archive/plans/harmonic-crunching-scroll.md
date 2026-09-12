# Filename Vector Index — V2 Service Design (Replacing V1 Classes)

## Context

The V1 system used **3 separate classes** to handle filename-based reference resolution:

| V1 Class | Purpose | Location |
|---|---|---|
| `FilenameVectorIndexer` | Write side — embed filename strings, upsert into per-RCO OpenSearch index | `shared/tools/vector_db/filename_vector_indexer.py` |
| `FilenameEmbeddingCache` | Read side — batch-fetch pre-computed filename embeddings by exact key lookup | `shared/tactics/.../Extraction/filename_embedding_cache.py` |
| `ReferenceProcessor` | Read side — cosine-similarity match extracted reference text to known filenames | `shared/tactics/.../Extraction/reference.py` |

In V2, **all three collapse into the existing `FilenameVectorDbService`** (Option A — domain methods added directly). No custom OpenSearch clients, no raw AWS auth, no manual embedding management.

---

## Design Decisions (Confirmed)

1. **No cloud-specific terms in V2 interfaces.** V1 data uses `s3_file_key_resources` — V2 renames this to `resource_file_path`. The `@versioned_model` auto_adapter handles the V1↔V2 field mapping via `field_renames`.
2. **Hard delete from VectorDB.** No soft-delete (`is_expired`) needed — `version_id` on the metadata ties vector records back to their database counterparts for auditing. Re-ingestion re-indexes (idempotent via `id=veeva_id`).
3. **Option A — extend `FilenameVectorDbService` directly.** These are thin 2-5 line wrappers; a separate service class adds DI ceremony without meaningful separation.

---

## Model Changes Required

### `FilenameMetadata` (V2) — rename `s3_file_key_resources` → `resource_file_path`

```python
class FilenameMetadata(VectorMetadata):
    filename: str = Field(default="", description="Source file name")
    veeva_id: str = Field(default="", description="Veeva Vault document identifier")
    document_id: str = Field(default="", description="Internal document identifier")
    version_id: str = Field(default="", description="Document version identifier")
    rco_master_id: str = Field(default="", description="RCO master context identifier")
    resource_file_path: str = Field(default="", description="Storage path for the resource file")
    is_label: bool = Field(default=False, description="Whether this document is a label")
```

### `@versioned_model` on `FilenameVectorDbDoc` — add `field_renames`

The current decorator:
```python
@versioned_model("filename_vector_db", version="v2", previous=FilenameVectorDbV1Doc)
```

Becomes (using `@versioned` sugar which passes `renames` through to `auto_adapter`):
```python
@versioned_model("filename_vector_db", version="v2", previous=FilenameVectorDbV1Doc, field_renames={"s3_file_key_resources": "resource_file_path"})
```

The auto_adapter `forward()` will automatically map V1 `s3_file_key_resources` → V2 `resource_file_path` and `backward()` maps it back. No custom adapter needed.

**V1 model (`FilenameV1Metadata`) stays unchanged** — it represents the on-disk format.

---

## V2 Workflow (server-side similarity via maestro-vectordb)

```
Ingestion:  FilenameVectorDbService.index_filename(filename, veeva_id, ...)
            → auto-embeds content field, stores in OpenSearch
Extraction: FilenameVectorDbService.match_reference_to_filenames(reference_text, k=5)
            → embeds query, runs kNN, returns [(filename, score)]
Validation: FilenameVectorDbService.resolve_resource_path(filename)
            → result[0].metadata.resource_file_path
Expiry:     FilenameVectorDbService.expire_filename(veeva_id)
            → hard delete from vector index
```

---

## Domain Methods to Add to `FilenameVectorDbService`

### 1. `index_filename()` — Replaces `FilenameVectorIndexer.upsert()`

```python
async def index_filename(
    self,
    filename: str,
    veeva_id: str,
    resource_file_path: str = "",
    is_label: bool = False,
) -> None:
    doc = FilenameVectorDbDoc(
        id=veeva_id,
        doc_id=veeva_id,
        content=filename,
        rco_master_id=self._rco_master_id or "",
        metadata=FilenameMetadata(
            filename=filename,
            veeva_id=veeva_id,
            rco_master_id=self._rco_master_id or "",
            resource_file_path=resource_file_path,
            is_label=is_label,
        ),
    )
    await self.upsert([doc])
```

Note: `rco_master_id` comes from the service instance (set at construction) — not passed per-call. This is consistent with how `search()` already works.

### 2. `resolve_resource_path()` — Replaces `ReferenceValidator._lookup_s3_key_for_filename()`

```python
async def resolve_resource_path(self, filename: str, threshold: float = 0.9) -> str | None:
    results = await self.search_with_scores(query=filename, k=1, threshold=threshold)
    if not results:
        return None
    doc, _score = results[0]
    return doc.metadata.resource_file_path or None
```

### 3. `match_reference_to_filenames()` — Replaces `ReferenceProcessor.match_references_to_filenames()`

```python
async def match_reference_to_filenames(
    self,
    reference_text: str,
    k: int = 5,
    threshold: float = 0.5,
) -> list[tuple[str, float]]:
    results = await self.search_with_scores(query=reference_text, k=k, threshold=threshold)
    return [(doc.metadata.filename, score) for doc, score in results]
```

### 4. `expire_filename()` — Replaces `FilenameVectorIndexer.mark_expired()`

```python
async def expire_filename(self, veeva_id: str) -> None:
    await self.delete([veeva_id])
```

### 5. `batch_match_filenames()` — Replaces `FilenameEmbeddingCache.fetch()` + local cosine sim

```python
async def batch_match_filenames(
    self,
    reference_texts: list[str],
    known_filenames: list[str],
    k: int = 3,
    threshold: float = 0.6,
) -> dict[str, str | None]:
    known_set = set(known_filenames)
    results: dict[str, str | None] = {}
    for ref_text in reference_texts:
        matches = await self.search_with_scores(query=ref_text, k=k, threshold=threshold)
        best = next(
            (doc.metadata.filename for doc, _ in matches if doc.metadata.filename in known_set),
            None,
        )
        results[ref_text] = best
    return results
```

---

## Consumers (Checks That Will Use This)

| Check | V1 Usage | V2 Equivalent Call |
|---|---|---|
| CRS (Reference Validator) | `_lookup_s3_key_for_filename(filename)` | `svc.resolve_resource_path(filename)` |
| Reference Pre-Extractor | `FilenameEmbeddingCache.fetch(filenames)` + local cosine sim | `svc.match_reference_to_filenames(ref_text)` or `svc.batch_match_filenames(...)` |
| Claim Similarity | metadata.filename as exclude-self filter | Already works — use `filename` kwarg filter on `ClaimVectorDbService.search()` |
| Unsupported Superiority | resource path lookup by filename | `svc.resolve_resource_path(filename)` |

---

## Implementation Steps

### Phase 1: Model rename + versioning adapter

1. Rename `s3_file_key_resources` → `resource_file_path` in `FilenameMetadata` (V2 model only)
2. Add `field_renames={"s3_file_key_resources": "resource_file_path"}` to `@versioned_model` on `FilenameVectorDbDoc`
3. Update the one test that references `s3_file_key_resources` → `resource_file_path`
4. Run tests — verify existing suite still passes

### Phase 2: Domain methods (TDD)

5. Write failing tests for `index_filename()` → implement
6. Write failing tests for `resolve_resource_path()` → implement
7. Write failing tests for `match_reference_to_filenames()` → implement
8. Write failing tests for `expire_filename()` → implement
9. Write failing tests for `batch_match_filenames()` → implement

### Phase 3: Integration test

10. Integration test: `index_filename()` → `resolve_resource_path()` → `match_reference_to_filenames()` → `expire_filename()` end-to-end

---

## Files to Modify

| File | Change |
|---|---|
| `services/filename_vector_db/src/filename_vector_db/models.py` | Rename field, add `field_renames` to decorator |
| `services/filename_vector_db/src/filename_vector_db/service.py` | Add 5 domain methods to `FilenameVectorDbService` |
| `services/filename_vector_db/tests/test_service.py` | Update field reference, add unit tests for new methods |
| `services/filename_vector_db/tests/integration/test_filename_vector_db_integration.py` | Add integration tests for domain methods |

---

## Verification

```bash
# Unit tests
UV_INDEX="maestro-local=file://$HOME/.maestro/index/" uv run --package filename-vector-db pytest services/filename_vector_db/tests/ -v

# Integration tests
UV_INDEX="maestro-local=file://$HOME/.maestro/index/" uv run --package filename-vector-db pytest services/filename_vector_db/tests/ -m integration -v
```

---

## What This Does NOT Cover (Out of Scope)

- **DynamoDB ingestion status verification** — V1's `ReferenceValidator` cross-checked DynamoDB before using a resource path. This belongs in the check service.
- **Alternate label filename resolution** — V1 had special logic for `Constant.get_constant().alternate_label_filename`. Check-specific business logic.
- **Client-specific reference code extraction** (ABVRRTI patterns) — Lives in check services.
- **Veeva hygiene pipeline** — The caller that triggers `expire_filename()` is separate from this service.
