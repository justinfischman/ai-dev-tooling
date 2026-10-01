<!-- Portable skill; edit this capsule directly. -->

---
name: Safe Modify API Endpoint
description: Safely modify an API endpoint (path, method, request/response), updating all consumers
---

# Safe Modify API Endpoint

Safely modify an API endpoint ensuring all consumers are updated.

## Required Input

Ask the user for:
1. **Change type**: path, method, request body, response body, auth
2. **Current endpoint**: Method + path (e.g., `GET /api/jobs/{id}`)
3. **New endpoint**: What it should become
4. **Breaking?**: Is this a breaking change?

## Execution Steps

### Step 1: Find All References

**Backend — Infrastructure/Config:**
```bash
rg -n "{endpoint_path}" *.yaml template.yaml
```

**Backend — Handler code:**
```bash
rg -n "{endpoint_path}"
rg -n "@app.{method}"  # FastAPI routes
```

**Frontend/Callers:**
```bash
rg -n "{endpoint_path}" src/
rg -n "fetch.*{endpoint_path}"
```

### Step 2: Check API Documentation

```bash
rg -n "{endpoint_path}" docs/api/ docs/openapi/
```

### Step 3: Check for External Consumers

Consider:
- Other internal services calling this endpoint
- Orchestration/workflows invoking API
- External systems and integrations
- Webhooks or callbacks

### Step 4: Plan Migration Strategy

**For breaking changes:**

Option A: Versioned endpoints
```yaml
/api/v1/jobs/{id}  # Old, deprecated
/api/v2/jobs/{id}  # New
```

Option B: Backward compatible — accept both old and new field names.

Option C: Sunset period — add `Deprecation` and `Sunset` response headers.

**For non-breaking changes:**
Deploy backend before frontend.

### Step 5: Update Handler Code

```python
@app.post("/new/path/{id}")  # Updated decorator
async def handler(id: str, body: NewRequestModel):
    ...
```

### Step 6: Update Pydantic Models

```python
class NewRequest(BaseModel):
    new_field: str
    old_field: str | None = None  # Keep for compat if needed
```

### Step 7: Update API Spec

```yaml
paths:
  /new/path/{id}:
    post:
      summary: Updated endpoint description
      requestBody:
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/NewRequest'
```

### Step 8: Update Frontend/Callers

```typescript
const response = await fetch('/api/new/path/' + id, {
  method: 'POST',
  body: JSON.stringify({ new_field: value })
});
```

### Step 9: Coordinate Deployment

For breaking changes:
1. Deploy backend with both old and new endpoints
2. Deploy frontend using new endpoint
3. Monitor for errors
4. Remove old endpoint after transition period

## Checklist

- [ ] Infrastructure/config updated
- [ ] Handler code updated
- [ ] Request/response models updated
- [ ] API spec updated
- [ ] Frontend/caller API calls updated
- [ ] Integration tests updated
- [ ] Deployment order planned

## Output

```
Modified endpoint: {OLD} → {NEW}
Breaking change: {Yes/No}

Backend updates: config, handler, models
Frontend/Caller updates: API calls, types
Documentation: API spec updated

Deployment plan:
1. {step1}
2. {step2}
```

