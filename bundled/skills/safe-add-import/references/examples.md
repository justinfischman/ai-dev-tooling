<!-- Portable skill; edit this capsule directly. -->

# Illustrative patterns

These examples are documentation, not standalone scripts or complete application implementations.

## Example 1

```python
from module import Thing as OtherThing
```

## Example 2

```python
from package_name.module import thing
```

## Example 3

```python
from .utils import helper_function
from ..models import MyModel
```

## Example 4

```python
# Standard library
import os
from typing import Optional

# Third-party
import boto3
from pydantic import BaseModel

# Local
from my_package.utils import helper
```

## Example 5

```python
def my_function():
    from other_module import needed_thing
    return needed_thing()
```

## Example 6

```python
from typing import TYPE_CHECKING
if TYPE_CHECKING:
    from other_module import TypeOnlyClass
```

## Example 7

```python
from my_package.database import get_database  # NEW
from my_package.service import Service
from my_package.utils import helper
```

