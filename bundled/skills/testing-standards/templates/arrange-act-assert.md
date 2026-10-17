<!-- Portable skill; edit this capsule directly. -->

# Test Structure (AAA Pattern)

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
