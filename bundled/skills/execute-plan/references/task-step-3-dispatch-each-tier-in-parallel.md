## Step 3: Produce ready work requests

Return all independent ready requests in a tier together. Actor selection and concurrent execution are caller responsibilities; wait for accepted results before preparing a dependent tier.

| Work | Applicable skills | Required input and outcome |
| --- | --- | --- |
| implementation | write-code or selected refactor/safe-operation skill | Owned path, exact spec, patterns, language; updated implementation/consumers and evidence |
| tests | write-tests | Behavior, test type, implementation and examples; regression cases and actual results |
| documentation | update-docs | Final behavior summary, changed paths and documents; accurate scoped guidance |
| packages | manage-packages | Operation/packages, manager/root and compatibility; consistent manifest/lockfile and validation |
| verification | validate | Changed scope, required checks and acceptance; observed outcomes and limits |

Use the shared work-request contract. Include the full inputs needed by that item, its ownership and prerequisites; avoid irrelevant full-plan copies, while retaining all necessary acceptance constraints. An executor may fulfil work directly within its permissions or obtain qualified results from other available actors.
