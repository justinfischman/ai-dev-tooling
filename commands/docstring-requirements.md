---
name: Docstring Requirements
description: Reference for Python docstring standards — Google-style format for public functions and classes, including Args, Returns, and Raises sections.
---

# Docstring Requirements

All public Python functions and classes must have Google-style docstrings that include:
- Brief description
- Args section (if parameters exist)
- Returns section (if not None)
- Raises section (if raises exceptions)

## Examples

**Good:**
```python
def validate_input(
    text: str,
    reference_ids: list[str],
    confidence_threshold: float = 0.8,
) -> dict[str, object]:
    """Validate input text against reference documents.

    Checks the text for accuracy against provided reference documents
    using configurable confidence thresholds.

    Args:
        text: The input text to validate.
        reference_ids: Reference document IDs to check against.
        confidence_threshold: Minimum confidence score required.

    Returns:
        Dictionary containing validation results with keys:
        - valid: Whether the input passed validation.
        - confidence: Float confidence score.
        - recommendations: List of improvement suggestions.

    Raises:
        ValueError: If text is empty or reference_ids is empty.
        ServiceError: If the validation service is unavailable.
    """
    if not text:
        raise ValueError("Text cannot be empty")
    return {"valid": True, "confidence": 0.95}
```

**Bad:**
```python
# No docstring at all
def validate_input(value, allowed_values):
    return {"valid": True}

# Incomplete — describes nothing useful
def validate_input(value, allowed_values):
    """Validates input"""
    return {"valid": True}
```

## Rules

- Public means: not prefixed with `_`
- Classes need a class-level docstring describing purpose
- `__init__` parameters go in the class docstring (not `__init__` itself)
- One-liner docstrings are OK only for truly trivial functions with no parameters and obvious return
