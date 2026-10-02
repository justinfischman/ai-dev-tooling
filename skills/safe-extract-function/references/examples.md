<!-- Portable skill; edit this capsule directly. -->

# Illustrative patterns

These examples are documentation, not standalone scripts or complete application implementations.

## Example 1

```python
# Inputs become parameters
# Outputs become return values
def new_function(input1: Type1, input2: Type2) -> ReturnType:
    # extracted code
    return output
```

## Example 2

```python
# These make extraction harder:
# Closure variables, self/instance references, global state
```

## Example 3

```python
# Before: inline block
data = process(input1)
result = transform(data, input2)

# After: function call
result = extracted_function(input1, input2)
```

## Example 4

```python
@dataclass
class ProcessResult:
    processed: str
    metadata: dict[str, object]

def process_data(data: bytes) -> ProcessResult:
    return ProcessResult(processed=..., metadata=...)
```

## Example 5

```python
def test_extracted_function_happy_path():
    result = extracted_function("input", 42)
    assert result == expected_output

def test_extracted_function_edge_case():
    result = extracted_function("", 0)
    assert result == edge_case_output
```

