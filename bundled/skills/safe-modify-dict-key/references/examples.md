<!-- Portable skill; edit this capsule directly. -->

# Illustrative patterns

These examples are documentation, not standalone scripts or complete application implementations.

## Example 1

```python
class MyModel(BaseModel):
    new_key: str = Field(alias="old_key")  # for backward compat
    # OR just rename if no backward compat needed:
    new_key: str
```

## Example 2

```python
# Support both temporarily
response = {
    "new_key": value,
    "old_key": value,  # deprecated, remove in next version
}
```

## Example 3

```python
value = item.get("new_key") or item.get("old_key")
```

