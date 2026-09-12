---
name: Testing Standards
description: Reference for testing standards — what to test, naming conventions, structure, assertion quality, mocking guidelines, and coverage expectations for Python and TypeScript.
---

# Testing Standards

## What to Test

**Always test:**
- Public API methods and functions
- Business logic and domain rules
- Edge cases (empty input, null, boundary values, overflow)
- Error handling paths (exceptions, error responses)
- Integration points (API contracts, database queries)

**Skip testing:**
- Private implementation details (test behavior, not implementation)
- Framework code (React rendering, ORM internals)
- Trivial getters/setters with no logic
- Third-party library behavior

## Test Naming

### Python (pytest)
```python
def test_<function>_<scenario>_<expected_outcome>():
    ...

def test_validate_input_empty_string_raises_value_error(): ...
def test_process_order_valid_cart_returns_order_id(): ...
def test_fetch_user_nonexistent_id_returns_none(): ...
```

### TypeScript (Jest/Vitest)
```typescript
describe("UserService", () => {
  it("should return user when valid ID provided", () => { ... });
  it("should throw NotFoundError when user does not exist", () => { ... });
});
```

## Test Structure (AAA Pattern)

```python
def test_calculate_discount_premium_customer_gets_20_percent():
    # Arrange
    customer = Customer(tier="premium")
    cart = Cart(items=[Item(price=100.0)])

    # Act
    discount = calculate_discount(customer, cart)

    # Assert
    assert discount == 20.0
```

## Assertion Quality

**Good:**
```python
assert result.status == "completed"
assert len(items) == 3
assert "error" in response.json()
```

**Bad:**
```python
assert result          # Too vague
assert result is not None  # Weak
assert True            # Meaningless
```

## Mocking Guidelines

- Mock at the boundary (database, HTTP, file I/O) — not internal functions
- Verify mock calls only when the interaction itself is the behavior under test
- Prefer dependency injection over monkey-patching
- Reset mocks between tests

## Coverage Expectations

| Layer | Minimum | Target |
|---|---|---|
| Domain/business logic | 90% | 95%+ |
| Service layer | 80% | 90% |
| API handlers | 70% | 85% |
| Utilities/helpers | 80% | 90% |
| UI components | 60% | 80% |

Coverage is a guideline, not a goal. 100% coverage with weak assertions is worse than 80% with strong ones.

## Anti-Patterns

| Anti-Pattern | Problem | Fix |
|---|---|---|
| Testing implementation | Brittle — breaks on refactor | Test behavior and outcomes |
| Shared mutable state | Order-dependent tests | Isolate with fixtures |
| Overly broad mocks | Tests pass but code is broken | Mock at the narrowest boundary |
| No assertions | Test always passes | Assert specific outcomes |
| Giant test functions | Hard to understand failures | One logical assertion per test |
