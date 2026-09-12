# Plan: Fix Indication Service V1-Compatible Queries

## Context

Production data lives in a V1 Postgres table where the indication key field is `id` (not `indication_id`). The service's `_active_master_entries()` uses `FilterCondition(field="indication_id", ...)` which silently returns no matches against V1 data — the Postgres backend skips filter conditions for columns that don't exist. This causes the endpoint to return too many results (effectively unfiltered).

The `UserService` has the identical problem and solves it by querying with `field="id"` (the stored column name). We follow the same approach.

---

## Root Cause

1. `IndicationItem` has `key_field="indication_id"` but V1 Postgres stores data with column `id`
2. `DatabaseItem._compute_composite_keys` maps `id` → `indication_id` on READ (when `indication_id` is empty)
3. But query filters run BEFORE deserialization — so `field="indication_id"` doesn't match V1 rows
4. On WRITE, `model_dump()` produces `{"id": "", "indication_id": "ind-1", ...}` — the `id` field is empty because nothing syncs it back

---

## Fix (matches UserService pattern at `services/user/src/user/service.py:96`)

### Step 1: Add `_sync_id_fields` validator to `IndicationItem`

**File:** `services/indication/src/indication/models.py`

Add a `model_validator(mode="before")` that ensures `id` always mirrors `indication_id`:

```python
@model_validator(mode="before")
@classmethod
def _sync_id_fields(cls, data: dict[str, object]) -> dict[str, object]:
    """Ensure id mirrors indication_id for backward-compatible queries."""
    if not isinstance(data, dict):
        return data
    if data.get("indication_id") and not data.get("id"):
        data["id"] = data["indication_id"]
    return data
```

**Why this works for both V1 and V2 data:**
- V1 read: `{"id": "uuid-123"}` → child validator is no-op → parent `_compute_composite_keys` sets `indication_id = id`
- V2 write: `IndicationItem(indication_id="uuid-123")` → child validator sets `id = "uuid-123"` → stored dict has both populated

Import `model_validator` from pydantic (add to existing import line).

### Step 2: Change filter field in `_active_master_entries`

**File:** `services/indication/src/indication/service.py` line 84

Change:
```python
FilterCondition(field="indication_id", operator="in", value=indication_ids),
```
To:
```python
FilterCondition(field="id", operator="in", value=indication_ids),
```

### Step 3: Add tests

**File:** `services/indication/tests/test_versioning.py`

Add tests verifying `_sync_id_fields`:
- `IndicationItem(indication_id="abc")` → `item.id == "abc"`
- `IndicationItem.model_validate({"id": "xyz"})` → `item.indication_id == "xyz"` and `item.id == "xyz"`

**File:** `services/indication/tests/test_service.py`

Add a test that simulates V1 data (only `id` field set, no `indication_id`) and verifies `list_filtered` finds it via the `_active_master_entries` path.

---

## Verification

```bash
UV_INDEX="maestro-local=file://$HOME/.maestro/index" uv run --package indication pytest services/indication/tests/ -v
```

All existing tests continue passing because `_sync_id_fields` ensures V2-created items have `id` populated, so `field="id"` matches them.
