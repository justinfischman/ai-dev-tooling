<!-- Portable skill; edit this capsule directly. -->

# Step 4: Plan Migration Strategy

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
