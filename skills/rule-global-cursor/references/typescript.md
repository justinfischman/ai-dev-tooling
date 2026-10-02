## TypeScript: Always Apply

### Require TypeScript Types

All TypeScript code MUST be fully typed. `any` is **forbidden** — use `unknown` and narrow, or define a proper type.

**What must be typed:**
- All function parameters and return types (including arrow functions and callbacks)
- React components: exported Props interface, typed state, context, refs, event handlers
- Variables: annotate when inference is insufficient (API responses, empty arrays, parsed JSON)
- API responses: define interfaces for all request/response shapes — never cast to `any`
- `interface` for object shapes, `type` for unions/intersections

**After modifying any `.ts` or `.tsx` file:**
1. Verify no `any` introduced — search for `: any`, `as any`, `<any>` in changed files
2. Run `npx tsc --noEmit` to verify type safety
3. If interface changed, confirm compatibility at all importers
4. If component props changed, check all usages for breakage

---

