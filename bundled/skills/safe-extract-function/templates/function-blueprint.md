<!-- Portable skill; edit this capsule directly. -->

# Step 4: Create the Function

With proper typing and docstring:
```python
def extracted_function(
    param1: str,
    param2: int,
    *,  # Force keyword-only for clarity
    optional_param: str | None = None,
) -> dict[str, object]:
    """Brief description of what this function does."""
    # Extracted code here
    return result
```
