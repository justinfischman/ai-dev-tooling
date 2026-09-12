# Fix: Slow `/organizations?include_stats=true` endpoint

## Context

The `GET /organizations?skip=0&limit=1000&include_stats=true` call times out because `_enrich()` makes **2 DB queries per organization** (brands + masters), creating an N+1 problem. With N orgs, that's 2N+1 total queries executed sequentially. The non-stats path (`/organizations` without `include_stats`) is fast because it skips enrichment.

The fix uses `JoinQuery` (already implemented on all backends: Postgres, DynamoDB, in-memory) to batch-resolve brand/master counts in 2 total queries instead of 2N. Pagination is applied before enrichment so only the page's orgs are processed.

## Files to Modify

- `services/organization/src/organization/admin_handler.py` — fix `list_organizations` and `_enrich`

## Implementation

### Step 1: Add JoinQuery import and a batch enrichment method

Add to imports:
```python
from maestro_database.query import JoinQuery
```

### Step 2: Replace `_enrich` loop with batch approach

Replace the `list_organizations` method body:

1. **Paginate FIRST** — slice orgs to the requested page before any enrichment
2. **Batch-load stats** using 2 `JoinQuery` calls (orgs → brands, orgs → masters) filtered to only the page's org_ids
3. **Build counts from joined rows** in memory (group by org_id, count)

Pseudocode:
```python
@get("/organizations", response_model=PaginatedResponse[OrganizationResponse])
async def list_organizations(self, trigger, search="", status="", include_stats="", skip=0, limit=100):
    want_stats = include_stats.lower() == "true"
    orgs = (
        self.org_svc().search(search, status)
        if (search or status)
        else self.org_svc().list_all()
    )

    if not want_stats:
        items = [{**o.model_dump(), "id": o.organization_id} for o in orgs]
        return paginate(items, skip, limit)

    # Paginate first, then enrich only the page
    total = len(orgs)
    page = orgs[skip : skip + limit]

    # Batch: 2 join queries for the page's org_ids
    org_ids = [o.organization_id for o in page]
    brand_counts = self._batch_brand_counts(org_ids)
    master_entries = self._batch_master_entries(org_ids)

    items = []
    for o in page:
        oid = o.organization_id
        items.append({
            **o.model_dump(),
            "id": oid,
            "total_brands": brand_counts.get(oid, 0),
            "total_indications": len(
                {m["indication_id"] for m in master_entries.get(oid, []) if m.get("indication_id")}
            ),
            "total_geographies": len(o.regions),
        })

    return {"items": items, "total": total, "skip": skip, "limit": limit,
            "page": (skip // limit) + 1 if limit else 1, "size": limit,
            "pages": -(-total // limit) if limit else 1}
```

### Step 3: Add batch helper methods

```python
def _batch_brand_counts(self, org_ids: list[str]) -> dict[str, int]:
    """Count brands per org using a single join query."""
    org_repo = self.org_svc().repo()
    brand_table = self.brand_svc().repo().table_name
    rows = org_repo.join(JoinQuery(
        join_table=brand_table,
        join_type="left",
        join_on={"organization_id": "organization_id"},
        filters=[FilterCondition(field="organization_id", operator="in", value=org_ids)],
    ))
    counts: dict[str, int] = {}
    for row in rows:
        oid = str(row.get("organization_id", ""))
        if oid and row.get("brand_id"):
            counts[oid] = counts.get(oid, 0) + 1
    return counts

def _batch_master_entries(self, org_ids: list[str]) -> dict[str, list[dict[str, object]]]:
    """Load master table entries per org using a single join query."""
    org_repo = self.org_svc().repo()
    master_table = self.master_table_svc().repo().table_name
    rows = org_repo.join(JoinQuery(
        join_table=master_table,
        join_type="left",
        join_on={"organization_id": "organization_id"},
        filters=[FilterCondition(field="organization_id", operator="in", value=org_ids)],
    ))
    by_org: dict[str, list[dict[str, object]]] = {}
    for row in rows:
        oid = str(row.get("organization_id", ""))
        if oid:
            by_org.setdefault(oid, []).append(row)
    return by_org
```

### Step 4: Keep `_enrich` for single-org endpoints

The existing `_enrich()` is still used by `get_organization` (single org) — keep it as-is since 2 queries for one org is fine.

## Pattern applicability to other endpoints

The same N+1 pattern exists in:
- `get_org_stats` — but it's single-org, so acceptable
- `delete_organization` — write path, sequential cascade is intentional
- Any future "list with stats" endpoint should use the batch pattern

## Verification

1. Run the facade app: `maestro run --app facade --env local`
2. Hit `GET /api/v1/organizations?skip=0&limit=1000&include_stats=true` — should respond in <1s instead of timing out
3. Hit `GET /api/v1/organizations` (no stats) — should still work unchanged
4. Run organization tests: `UV_INDEX="$(pwd)/index" uv run pytest services/organization/tests/ -v`
