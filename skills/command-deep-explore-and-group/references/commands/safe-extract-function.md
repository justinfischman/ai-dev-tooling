<!-- Portable skill; edit this capsule directly. -->

---
name: Safe Extract Function
description: Safely extract a code block into a new typed function with tests
---

# Safe Extract Function

Safely extract a block of code into a new reusable function.

## Required Input

1. **Code block**: The code to extract (line range or selection)
2. **New function name**: What to call the new function
3. **Target location**: Same file, or move to a module?

## Execution Steps

### Step 1: Analyze the Code Block

Identify:
- **Inputs**: Variables used but defined outside the block
- **Outputs**: Variables defined in block and used after
- **Side effects**: I/O, state mutations, API calls

### Step 2: Determine Function Signature

```python
# Inputs become parameters
# Outputs become return values
def new_function(input1: Type1, input2: Type2) -> ReturnType:
    # extracted code
    return output
```

### Step 3: Check for Hidden Dependencies

```python
# These make extraction harder:
# Closure variables, self/instance references, global state
```

If present, pass them as explicit parameters.

### Step 4: Create the Function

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

### Step 5: Replace Original Code

```python
# Before: inline block
data = process(input1)
result = transform(data, input2)

# After: function call
result = extracted_function(input1, input2)
```

### Step 6: Consider Placement

- **Same file**: Only used here
- **Module**: Could be reused within the package
- **Shared module**: Genuinely reused across services

### Step 7: Handle Multiple Outputs

Prefer a typed dataclass over tuples for multiple returns:
```python
@dataclass
class ProcessResult:
    processed: str
    metadata: dict[str, object]

def process_data(data: bytes) -> ProcessResult:
    return ProcessResult(processed=..., metadata=...)
```

### Step 8: Add Tests

```python
def test_extracted_function_happy_path():
    result = extracted_function("input", 42)
    assert result == expected_output

def test_extracted_function_edge_case():
    result = extracted_function("", 0)
    assert result == edge_case_output
```

### Step 9: Verify Behavior

```bash
pytest {original_test_file}
pytest {new_test_file}
mypy {modified_files}
```

## Checklist

- [ ] All inputs identified and made parameters
- [ ] Return value properly typed
- [ ] No hidden dependencies (closures, globals)
- [ ] Original call site updated
- [ ] Tests added for new function
- [ ] Existing tests still pass

## Output

```
Extracted: {new_function_name}
Location: {file_path}

Signature:
  def {name}({params}) -> {return_type}

Call site updated: {original_file}:{line}
Tests added: {test_file}
```

