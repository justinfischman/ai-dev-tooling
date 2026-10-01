<!-- Portable skill; edit this capsule directly. -->

# Role output contract

```
OPERATION: {type}
PACKAGE(S): {list}

RESULT: {SUCCESS | HALTED}

CHANGES:
  {manifest_file}: {what changed}
  lock file: updated

WARNINGS:
  {peer dep issues, duplicate versions, unresolved advisories}

CONSUMERS FOUND (for REMOVE — halts execution):
  {file_path}: imports {symbols} — must be cleaned up before removal
```
