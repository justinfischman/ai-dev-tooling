# Asset / FileItem Architecture Redesign

## Context

The current design has four representations of the same tactic: `AssetItem` (DB header record), `AssetVersionItem` (DB version record), `DraftTactic` (in-memory domain wrapper), and `DraftTacticFile` (S3 file record). They are weakly linked by string IDs, duplicate fields, and serve no cohesive abstraction.

**Root problem:** `AssetItem`/`AssetVersionItem` as generic DB entities is the wrong abstraction. A generic parent table creates a lowest-common-denominator schema that serves nothing well. Each asset type (`DraftTactic`, `Afd`, etc.) has its own identity, fields, and query patterns — it should be its own concrete `DatabaseItem`.

**Sub-file assets** (PageImage, Thumbnail, AnnotatedPage) are not independently queryable entities. They are path-addressable files computed from parent context — they don't need DB rows, only `@file_item` path templates accessed via mixins on their parent.

## Decisions Made

- **`AssetItem`/`AssetVersionItem` stay as concrete `DatabaseItem`s** — they are still needed for V1 backward compat and as the migration landing point. But new concrete types (`DraftTacticItem`) become their own direct `DatabaseItem` subclasses, not sub-subtypes of AssetVersionItem.
- **`@database_item` constraint preserved** — no relaxation; indirect subclasses can only add `SK_patterns`
- **V1 backward compat preserved** — `@versioned_model` adapter on `AssetItem` stays
- **Shared fields** via plain Python mixins (not DatabaseItem subclasses)

## Target Design

### Mixins (plain Python, not DatabaseItems)

```python
class _VersionedMixin:
    """Versioning fields for any asset type that has versions."""
    version: str = ""
    asset_status: str = "pending"
    change_summary: str = ""

class _RcoLinkedMixin:
    """For entities linked to an RCO master entry."""
    rco_master_id: str = ""
```

### Concrete asset type: `DraftTacticItem` (replaces AssetItem + AssetVersionItem + DraftTacticFile + DraftTactic)

```python
@database_item("DraftTactic", key_field="tactic_id",
    PK_pattern="TACTIC#{tactic_id}",
    SK_pattern="TACTIC_VER#{version}#{tactic_id}",          # version baked into SK
    SK_patterns=["TACTIC_TYPE#{tactic_type}#{tactic_id}"])  # GSI: all tactics of a type
@file_item("draft_tactic",
    path="assets/{tactic_id}/{version}/",
    filename="tactic.pdf", store="resources")
class DraftTacticItem(_VersionedMixin, _RcoLinkedMixin, DatabaseItem):
    tactic_id: str = ""
    tactic_type: str = ""    # "pdf", "slide_deck", "email" — Tactic subtype discriminator
    audience: str = ""
    page_count: int = 0
    # file_path: computed property from @file_item (not stored in DB)
    # Satisfies: FileBacked, HasProcessingStatus, Paged[PageImage]
```

**Querying versions:**
- All versions of a tactic: `query PK=TACTIC#{tactic_id}` → SK prefix `TACTIC_VER#*`
- Latest version: sort results by `created_at` desc, take first
- All tactics of a type: GSI on `TACTIC_TYPE#{tactic_type}` SK pattern

### Sub-file assets — `@file_item` only, no DB row

These are **shared, reusable** file types. Any asset that has pages can produce `PageImage` instances — they are not specific to `DraftTacticItem`. Accessed via mixins on the parent, never persisted independently.

```python
@file_item("page_image",
    path="{asset_id}/{version}/pages/{page_number}/",
    filename="image.png", store="images")
class PageImage(BinaryFileItem, ThumbnailedMixin, AnnotatableMixin):
    asset_id: str = ""      # generic — filled by parent (tactic_id, afd_id, etc.)
    version: str = ""
    page_number: int = 0
    # ThumbnailedMixin.get_thumbnail() → thumbnail.png at same path
    # AnnotatableMixin.get_annotated() → annotated.png at same path

@file_item("thumbnail")
class ThumbnailFile(BinaryFileItem):
    content_type: str = "image/png"

@file_item("annotated_page")
class AnnotatedPageFile(BinaryFileItem):
    content_type: str = "image/png"
```

Any asset type that wants paged access implements:
```python
def get_page(self, n: int) -> PageImage:
    return PageImage(asset_id=self.tactic_id, version=self.version, page_number=n)
```

`AfdItem`, `DraftTacticItem`, or any future paged asset all fill `asset_id` from their own ID field — no new `PageImage` subclass needed per asset type. No DB row. Pure path computation.

### Legacy bridge: `AssetItem` / `AssetVersionItem` (kept, slimmed)

Kept as-is for V1 read compat and `UploadedAssetV1Repo`. Not removed — just no longer the primary model. `DraftTacticItem` is created alongside or instead of `AssetItem` rows for new assets.

### What's removed / merged

| Before | After |
|--------|-------|
| `DraftTacticFile` in `resource_files` | Deleted — replaced by `DraftTacticItem` |
| `DraftTacticFileRepo` in `resource_files` | Deleted — `DraftTacticRepo` lives in `asset` service |
| `DraftTactic` domain wrapper | Deleted — `DraftTacticItem` is the domain type |
| `AssetVersion` domain wrapper | Deleted |
| `DomainFactory` | Deleted |
| `AssetService.get_domain()` | Removed |
| `PageImage.rco_master_id` | Removed — path now uses `tactic_id` + `version` |

### `PageImage` path migration note

Old path: `{rco_master_id}/processed_data/{job_id}/pages/{page_number}/image.png`
New path: `{asset_id}/{version}/pages/{page_number}/image.png`

`asset_id` is filled by the parent at construction time (`tactic_id` for `DraftTacticItem`, `afd_id` for `AfdItem`, etc.). Existing S3 objects remain at old paths. New pipeline runs use new path. Old presigned URLs still resolve. Tracked as a migration concern — not a blocker for this change.

## Implementation Order

### Phase 1 — Pilot: add `DraftTacticItem` to `services/asset/`

1. Add `_VersionedMixin` and `_RcoLinkedMixin` to `models.py`
2. Add `DraftTacticItem(_VersionedMixin, _RcoLinkedMixin, DatabaseItem)` with `@database_item` + `@file_item`
3. Add `DraftTacticRepo(DatabaseRepository[DraftTacticItem])` to `service.py`
4. Add `DraftTacticService` (or extend `AssetService`) with typed CRUD + `get_latest_version(tactic_id)`
5. Update `domain.py` — delete `DraftTactic`, `AssetVersion`, `DomainFactory`
6. Update `__init__.py` exports
7. Write tests for `DraftTacticItem` (model construction, PK/SK computation, file_path property, version queries)
8. `uv run pytest services/asset/tests/` — must pass before Phase 2

### Phase 2 — `services/resource_files/`

1. Remove `DraftTacticFile` from `_pipeline_inputs.py`
2. Remove `DraftTacticFileRepo` from `service.py`
3. Update `PageImage` path template (remove `rco_master_id`, use `tactic_id` + `version`)
4. Update `__init__.py`
5. `uv run pytest services/resource_files/tests/` — pass before Phase 3

### Phase 3 — Direct consumers (parallel)

- `services/aot_pipeline/` — replace `DraftTacticFile` → `DraftTacticItem`
- `services/tactic_extraction/` — replace `DraftTacticFileRepo` with `DraftTacticRepo`
- `services/tactic_orchestrator/` — update imports
- `services/prepare_realtime/` — update imports

### Phase 4 — Apps

- `apps/pipeline/_registrations.py`
- `apps/aot_init/`, `apps/ingestion/`, `apps/facade/`

### Phase 5 — Full validation

```bash
uv run mypy --strict services/asset/src/ services/resource_files/src/ services/aot_pipeline/src/
uv run pytest tests/integration/
```

## Critical Files

| File | Change |
|------|--------|
| `services/asset/src/asset/models.py` | Add mixins + `DraftTacticItem`; keep AssetItem/AssetVersionItem slimmed |
| `services/asset/src/asset/domain.py` | Delete entire file |
| `services/asset/src/asset/service.py` | Add DraftTacticRepo + DraftTacticService; remove get_domain |
| `services/asset/src/asset/__init__.py` | Update exports |
| `services/asset/pyproject.toml` | Remove `resource_files` dep if no longer importing DraftTacticFile |
| `services/resource_files/src/resource_files/_pipeline_inputs.py` | Remove DraftTacticFile; update PageImage |
| `services/resource_files/src/resource_files/service.py` | Remove DraftTacticFileRepo |
| `services/aot_pipeline/src/aot_pipeline/steps.py` | DraftTacticFile → DraftTacticItem |
| `services/tactic_extraction/src/tactic_extraction/service.py` | DraftTacticFileRepo → DraftTacticRepo |
