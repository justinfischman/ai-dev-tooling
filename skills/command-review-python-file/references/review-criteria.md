<!-- Portable skill; edit this capsule directly. -->

# Step 3: Read the File

Read the entire file. Analyze it against these criteria:

### Type Safety

- [ ] Every public function/method has type hints on all parameters AND return type
- [ ] No bare `Any` — use concrete types, `Protocol`, `TypeVar`, or `object`
- [ ] No `dict[str, Any]` — use `dict[str, object]` or a `TypedDict`
- [ ] No `# type: ignore` — fix the underlying type error instead
- [ ] Return types match what the function actually returns

### Logging

- [ ] No `import logging` / `from logging import` — must use project's logger
- [ ] Log messages include structured context, not bare f-strings
- [ ] Errors are logged at ERROR level; expected flows at DEBUG/INFO

### Error Handling

- [ ] No bare `except:` or `except Exception:` without logging
- [ ] Exceptions are specific (not just `Exception`)
- [ ] Errors include enough context to diagnose (file path, IDs, etc.)

### Structure

- [ ] File is ≤ 300 lines (excluding tests, docs, generated files)
- [ ] No helper/utils files (`_helpers.py`, `_utils.py`, `_common.py`) — behavior belongs on classes
- [ ] Single responsibility — the file does one thing well
- [ ] No dead code or commented-out blocks

### Test Coverage

- [ ] Every public function/class has at least one test
- [ ] No deferred test TODOs (`# TODO: add tests`, etc.)
- [ ] Tests verify behavior, not implementation details

### Documentation

- [ ] Public classes and functions have docstrings (if non-trivial)
- [ ] AGENTS.md for this package is up to date with this file's public API
