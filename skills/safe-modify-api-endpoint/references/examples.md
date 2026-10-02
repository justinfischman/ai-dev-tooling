<!-- Portable skill; edit this capsule directly. -->

# Illustrative patterns

These examples are documentation, not standalone scripts or complete application implementations.

## Example 1

```python
@app.post("/new/path/{id}")  # Updated decorator
async def handler(id: str, body: NewRequestModel):
    ...
```

## Example 2

```python
class NewRequest(BaseModel):
    new_field: str
    old_field: str | None = None  # Keep for compat if needed
```

## Example 3

```typescript
const response = await fetch('/api/new/path/' + id, {
  method: 'POST',
  body: JSON.stringify({ new_field: value })
});
```

