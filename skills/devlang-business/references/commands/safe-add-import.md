<!-- Portable skill; edit this capsule directly. -->

---
name: Safe Add Import
description: Safely add an import statement checking for circular dependencies and naming conflicts
---

# Safe Add Import

Safely add an import statement, checking for circular dependencies and naming conflicts.

## Required Input

1. **What to import**: module, function, class, constant
2. **From where**: The source module
3. **Into which file**: The target file

## Execution Steps

### Step 1: Check for Circular Import Risk

Map the import graph:
```
Target file imports → Source module
Source module imports → ???
```

If source module imports target file (directly or transitively), you have a circular import.

```bash
rg -n "^from|^import" {source_module}
```

### Step 2: Check for Naming Conflicts

```bash
rg -n "\b{import_name}\b" {target_file}
```

If conflict exists, use aliased import:
```python
from module import Thing as OtherThing
```

### Step 3: Determine Import Style

**Absolute imports (preferred):**
```python
from package_name.module import thing
```

**Relative imports (within same package):**
```python
from .utils import helper_function
from ..models import MyModel
```

### Step 4: Check Import Location

Imports should be at top of file, grouped:
1. Standard library imports
2. Third-party imports
3. Local application imports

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

### Step 5: Handle Circular Imports

**Option A: Move import inside function (lazy import)**
```python
def my_function():
    from other_module import needed_thing
    return needed_thing()
```

**Option B: Use TYPE_CHECKING**
```python
from typing import TYPE_CHECKING
if TYPE_CHECKING:
    from other_module import TypeOnlyClass
```

**Option C: Refactor** — extract shared code to a third module.

### Step 6: Add the Import

Add in correct section, alphabetized:
```python
from my_package.database import get_database  # NEW
from my_package.service import Service
from my_package.utils import helper
```

### Step 7: Verify

```bash
python -c "from {target_module} import *"
mypy {target_file}
ruff check {target_file}
```

## Output

```
Added import to {target_file}:
  from {source} import {name}

Verification:
- [ ] No circular dependency
- [ ] No naming conflict
- [ ] Import works
- [ ] Type checking passed
```

