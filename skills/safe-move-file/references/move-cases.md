<!-- Portable skill; edit this capsule directly. -->

# Special Cases

### Moving a Shared Library Package

1. Update all consumer imports
2. Update dependency declarations in all dependent packages
3. Update lock files (`uv lock`)
4. Rebuild dependent services

### Moving Frontend Components

1. Update all component imports
2. Update barrel files (index.ts)
3. Check for path aliases in tsconfig
4. Update Storybook stories if present
