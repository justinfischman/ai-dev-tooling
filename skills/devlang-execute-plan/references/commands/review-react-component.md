<!-- Portable skill; edit this capsule directly. -->

---
name: Review React Component
description: Deep review of a React/TypeScript component — type safety, hooks rules, accessibility, performance, and test coverage
---

# Review React Component

Perform a thorough review of a React/TypeScript component.

## Step 1: Identify the File

If a file path was provided, use it. Otherwise ask: which component should be reviewed?

## Step 2: Static Analysis

```bash
npx tsc --noEmit
npx eslint {file_path}
```

## Step 3: Read the File

Read the entire component. Analyze it against these criteria:

### Type Safety

- [ ] No `any` types — use specific types, generics, or `unknown`
- [ ] Props interface is defined and complete
- [ ] Event handlers have proper types (`React.ChangeEvent<HTMLInputElement>`, etc.)
- [ ] `useRef` is typed (`useRef<HTMLDivElement>(null)`)
- [ ] Return type is explicit for hooks and utilities

### React Hooks Rules

- [ ] No hooks called conditionally or inside loops
- [ ] `useEffect` dependencies are complete (no missing deps, no suppressed warnings)
- [ ] `useState` initial values match the type
- [ ] Custom hooks are prefixed with `use`
- [ ] No stale closures in event handlers

### Performance

- [ ] `useCallback` for stable function references passed as props
- [ ] `useMemo` for expensive computations (not over-used)
- [ ] No unnecessary re-renders — check if parent passes new object/array literals as props
- [ ] Large lists use virtualization (react-window, etc.) if applicable
- [ ] Images are lazy-loaded if below the fold

### Accessibility

- [ ] Interactive elements have accessible names (`aria-label`, visible text, or `aria-labelledby`)
- [ ] Semantic HTML used where possible (`button` not `div onClick`)
- [ ] Focus management is correct for modals, dialogs, dropdowns
- [ ] Color contrast is not the only indicator of meaning
- [ ] Keyboard navigation works (Tab, Enter/Space, Escape)

### Error & Loading States

- [ ] Loading state is shown during async operations
- [ ] Error state displays a user-friendly message
- [ ] Error boundaries are in place for critical subtrees
- [ ] Empty states are handled

### Code Quality

- [ ] Component does one thing well (< ~200 lines)
- [ ] No inline styles except for dynamic values
- [ ] No magic strings — constants are named
- [ ] Side effects are in `useEffect`, not during render

### Tests

- [ ] Component has tests (React Testing Library preferred)
- [ ] Tests verify behavior from user perspective, not implementation details
- [ ] Key interactions tested: render, user interaction, error state

## Step 4: Report Findings

```
REACT COMPONENT REVIEW: {file_path}

Static Analysis:
├─ TypeScript: {PASS | FAIL — N errors}
└─ ESLint: {PASS | FAIL — N issues}

Manual Review:
├─ CRITICAL: {count}
├─ WARNING: {count}
└─ OK: {count}

Issues:
1. [{severity}] {description} — line {N}
   Fix: {specific recommendation}
2. ...

Checklist Status:
├─ Type safety: {PASS | N issues}
├─ Hooks rules: {PASS | N issues}
├─ Performance: {PASS | N issues}
├─ Accessibility: {PASS | N issues}
└─ Test coverage: {PASS | MISSING}
```

## Step 5: Offer to Fix

After reporting:
1. Auto-fix all fixable issues (TypeScript, ESLint, formatting)
2. Fix critical issues only
3. Generate a fix plan and stop

