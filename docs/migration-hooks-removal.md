# Migrating from installer hooks and plugins to bundles

[ADR-0021](adr/0021-six-kinds-bundles-no-installer-hooks.md) removes the hook kind and renames the composition-only
`plugin` kind to `bundle`. There is no in-place migration: clean up with the last hook-enabled build first.

## Status

Implemented. This build has six kinds (`bundle` replaces `plugin`, hooks are gone) and rejects the old forms before any write. The cleanup
behavior below is the old build's, proven by `tests/legacy-hook-cleanup.test.ts` with invented profiles in
temporary roots (that suite is deleted with the hook machinery; this record and the plan keep the evidence).

## Cleanup before upgrading (old build)

1. For every artifact, direct and connected destination, run `status` and `remove --dry-run` (or `--all`) with the old build.
   Removing an artifact does not disconnect a project connected to it: the connected target keeps its own state and its
   registrations until you run `remove` at that target.
2. Remove every root whose installed closure contains a hook: `hook:*` roots, `plugin:*` roots that include a hook, and
   `agent:*` or `skill:*` roots that depend on one. Independently selected retained components stay through ownership rules.
3. Removal deletes only groups the installer recorded as owned. Groups you added, including separate groups under the same
   event, are preserved byte-for-byte in meaning. If you edited a formerly managed group, removal reports
   `Modified managed configuration: <file>:<event>` and writes nothing; restore it or delete that group yourself, then rerun.
4. Anything not recorded as owned (your own hooks, scripts, native plugin directories) needs manual review; never remove a
   directory wholesale.
5. Preserve wanted hook behavior in the consumer's own client-specific mechanism, with separately authorized setup.

Then migrate source packages (`plugins/<n>/PLUGIN.yaml` to `bundles/<n>/BUNDLE.yaml`, `kind: bundle`, drop hook components and
profile `hooks` blocks) and install with the new installer, which rejects legacy forms before any write.

## What the new installer rejects (before any write)

| Legacy form | Message points to |
|---|---|
| `plugin:<id>` or `hook:<id>` selectors, roots, dependencies or components | this guide |
| `plugins/` or `hooks/` folder in a collection; `PLUGIN.yaml` or `kind: plugin` | rename to `bundles/<n>/BUNDLE.yaml`, `kind: bundle` |
| Bundle `assets/` folder | move files into component packages |
| Profile `plugin: {mode, resourcePath}` or a `hooks` block | `bundle: {resourcePath}` (the `schemaVersion: 1` spelling; a `schemaVersion: 2` profile uses a `bundle` entry under `transforms`, see `docs/harness-transforms.md`); delete `hooks` |
| Installation state with hook or plugin kinds, hook registrations (`merge: groups`) or unknown output kinds | clean up with the old build, then reinstall |

State digests and ids are never rewritten by hand, and registrations are never hidden by deleting state.

## Verified cleanup behavior (old build, fixture roots)

| Case | Result |
|---|---|
| Connected: remove plugin, agent-with-hook-dependency or hook root | Only owned groups removed; groups the user added later under the same event survive; dry-run plan writes nothing |
| Connected: managed group edited | Plan reports `Modified managed configuration`, apply throws, bytes unchanged, status reports drift |
| Direct: remove plugin while an agent root still needs the hook | Registration kept; final removal refuses on an edited group and completes after restoring it, user groups intact |
| Artifact removal | Leaves connected project registrations in place; the target needs its own `remove` |

## Native hooks you write yourself

Native client hooks are independent of this installer. After the change, install, update, remove, connect and status do not
interpret, adopt or delete a user's hook settings or scripts. Register them in the client's own settings, appending to
existing entries; consult the client's current hook documentation.
