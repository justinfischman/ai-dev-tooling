<!-- Portable skill; edit this capsule directly. -->

# Illustrative patterns

These examples are documentation, not standalone scripts or complete application implementations.

## Example 1

```python
def old_function(*args, **kwargs):
    """Deprecated: Use new_function instead."""
    import warnings
    warnings.warn("old_function is deprecated", DeprecationWarning, stacklevel=2)
    return new_function(*args, **kwargs)
```

