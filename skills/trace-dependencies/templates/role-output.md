<!-- Portable skill; edit this capsule directly. -->

# Role output contract

```
DEPENDENCY TRACE: {target}
PROJECT ROOT: {root}
DIRECTION: {downstream | upstream | both}

DOWNSTREAM (what target imports):
  stdlib:      [{module}, ...]
  third-party: [{package}, ...]
  workspace:   [{package}: {symbols imported}]
  local:       [{path}: {symbols imported}]

  TRANSITIVE (depth 2+):
    {path} → imports [{dependencies}]

UPSTREAM (who imports target): {total_count} files
  {directory or package}:
    - {file_path}: imports {symbols}
    ...

LOAD-BEARING SYMBOLS (3+ consumers):
  {symbol_name}: used in {n} files
    - {file_path}
    ...

NOTES:
  {anything non-obvious: circular deps detected, conditional imports, re-exports, etc.}
```

If a file is not found or has no imports, state it clearly. No guesses.
