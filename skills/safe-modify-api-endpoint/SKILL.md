---
name: safe-modify-api-endpoint
description: "Safely modify an API endpoint (path, method, request/response), updating all consumers"
keywords: ["api","openapi","migration"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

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

Choose a rollout strategy justified by actual external consumers. Read [migration-options.md](references/migration-options.md).

### Step 5: Update Handler Code

Read [example 1](references/examples.md#example-1) for this pattern.

### Step 6: Update Pydantic Models

Read [example 2](references/examples.md#example-2) for this pattern.

### Step 7: Update API Spec

Adapt the operation fragment and define its referenced request schema. Read [openapi-operation.md](templates/openapi-operation.md).

### Step 8: Update Frontend/Callers

Read [example 3](references/examples.md#example-3) for this pattern.

### Step 9: Coordinate Deployment

For breaking changes:
1. Deploy backend with both old and new endpoints
2. Deploy frontend using new endpoint
3. Monitor for errors
4. Remove old endpoint after transition period

## Checklist

Check the completion criteria before reporting success. Use [checklist.md](references/checklist.md).

## Output

Fill the result with observed changes and verification. Use [result.md](templates/result.md).
