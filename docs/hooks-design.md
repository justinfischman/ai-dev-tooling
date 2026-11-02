# Hooks design (superseded)

Installer-managed hooks were removed. [ADR-0021](adr/0021-six-kinds-bundles-no-installer-hooks.md) supersedes the hook design and [ADR-0012](adr/0012-hooks-as-seventh-kind.md), which is kept as history. There is no `hook` kind, `HOOK.yaml`, profile `hooks` block, runner or envelope.

Client-specific hooks are written and tested by the consumer in the client's own settings; the installer neither interprets nor deletes them. To clean up an old installation, follow [migration-hooks-removal.md](migration-hooks-removal.md). Canonical tool identities remain ([ADR-0020](adr/0020-canonical-identity-native-payloads.md)).
