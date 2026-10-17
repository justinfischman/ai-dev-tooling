# manage-packages execution details

## Input

You will receive:
- **Operation**: `add` | `remove` | `update` | `audit` | `check-conflicts`
- **Package(s)**: name(s) and target version(s) if applicable (e.g. `requests==2.31.0`, `react@18.3.0`)
- **Package manager**: `npm` | `yarn` | `pnpm` | `pip` | `poetry` | `uv`
- **Project root**: path to the project with manifest file
- **Scope** (optional for npm/yarn/pnpm): `dependencies` | `devDependencies` | `peerDependencies`

## Operations

Read and follow [instructions](<task-operations.md>) before this phase.

## Output

Use [the role output contract](<../templates/role-output.md>) to report actual findings or completed work.
