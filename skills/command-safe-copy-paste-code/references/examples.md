<!-- Portable skill; edit this capsule directly. -->

# Illustrative patterns

These examples are documentation, not standalone scripts or complete application implementations.

## Example 1

```python
# Before:
table_name = "old-table"
bucket_path = "old-service/data/"
log.info("Processing old service request")

# After:
table_name = "new-table"
bucket_path = "new-service/data/"
log.info("Processing new service request")
```

