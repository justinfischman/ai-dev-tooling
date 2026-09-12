# Plan: Pipeline Composition Primitives — Implementation via orchestrate-change

## Context

This plan implements the pipeline composition primitives designed in a prior session. The goal is to add `SubPipelineNode` (inline ASL expansion) and `ChildStateMachineNode` (runtime cross-state-machine invocation) to the `PipelineNode` discriminated union in `core.processing`, enabling `PipelineDefinition`s to compose without helper-function seams. A bug fix side effect: `statement_check_pipeline` gets `StatementCheckPrep` so standalone runs stop producing orphan `StatementResult` rows.

The full design is locked in `.cursor/plans/pipeline_composition_primitives_11994358.plan.md`. This plan describes the ordered implementation phases to execute via `/orchestrate-change`.

**Branch:** `refactor/base-lib-test` (clean — all prior work committed)

---

## Phase Order (strict — each phase depends on the prior)

### Phase 1 — `core-models`
**Implement:** Add `SubPipelineNode` and `ChildStateMachineNode` to `core.processing._models`; extend the `PipelineNode` discriminated union from 7 → 9 variants; propagate exports.

**TDD first:**
- `src/di-testing/core/tests/test_processing.py`: add `TestSubPipelineNode`, `TestChildStateMachineNode`; update `TestPipelineNode.test_union_type_includes_all_nodes` `len==7` → `len==9`

**Production files to change:**
- `src/di-testing/core/src/core/processing/_models.py` — add two model classes, extend `PipelineNode` union
- `src/di-testing/core/src/core/processing/__init__.py` — export new symbols
- `src/di-testing/core/src/core/__init__.py` — re-export at top-level (lines 82–92, 274–282)
- `src/di-testing/framework/pipeline/src/pipeline/__init__.py` — convenience re-exports (lines 7–34)

**Also update:** `services/job/tests/test_pipeline.py` — `_validate_subpipeline` (lines 39–79) has an exhaustive `isinstance` chain ending in `else: raise AssertionError`; add `SubPipelineNode` (recurse into embedded pipeline) and `ChildStateMachineNode` (validate `pipeline` field is a string) cases.

**Constraints:**
- `type` literals: `"sub_pipeline"`, `"child_state_machine"` (lowercase snake_case)
- `SubPipelineNode` holds an embedded `PipelineDefinition` (Pydantic forward ref, resolved with `model_rebuild()`)
- `ChildStateMachineNode` holds `pipeline: str` + standard task fields (`input_path`, `output_path`, `result_path`, `parameters`, `retry`, `catch`, `timeout`)
- All models: `frozen=True`

**Commit:** `feat(core): add SubPipelineNode and ChildStateMachineNode to PipelineNode union`

---

### Phase 2 — `ref-collection`
**Implement:** Move ref collection from `deploy/_pipeline_utils.py` onto `PipelineDefinition`; create `PipelineReferenceValidator`; delete utils file.

**TDD first:**
- `src/di-testing/core/tests/test_processing.py`: add `TestPipelineDefinitionRefCollection` — `.collect_app_refs()` and `.collect_child_pipeline_refs()` recurse through `MapNode.iterator`, `ParallelNode.branches`, `SubPipelineNode.pipeline`
- `src/di-testing/infra/state-machine/tests/test_state_machine_typed.py`: assert `_collect_refs_recursive` delegates to `PipelineDefinition.collect_app_refs()` rather than walking nodes directly
- `src/di-testing/deploy/tests/test_deploy_pipeline.py`: `PipelineReferenceValidator.validate()` raises on unknown child-pipeline name and on cycles

**Production files to change:**
- `src/di-testing/core/src/core/processing/_models.py` — add `PipelineDefinition.collect_app_refs() -> list[str]` and `.collect_child_pipeline_refs() -> list[str]` (recurse through `MapNode.iterator`, `ParallelNode.branches`, `SubPipelineNode.pipeline`)
- `src/di-testing/infra/state-machine/src/state_machine/base.py` — `_collect_refs_recursive` becomes a thin caller delegating to `defn.collect_app_refs()`; remove direct node-walking
- **NEW** `src/di-testing/deploy/src/deploy/_pipeline_references.py` — `PipelineReferenceValidator` class (holds `DeploymentManifest`, cycle-seen state, identity-action accumulator; exposes `.validate(pipeline: PipelineDefinition)`)
- **DELETE** `src/di-testing/deploy/src/deploy/_pipeline_utils.py` — remove file entirely
- `src/di-testing/deploy/src/deploy/_manifest_builder.py` — replace `collect_pipeline_app_refs(entry.definition)` (line 29) with `entry.definition.collect_app_refs()`
- `src/di-testing/deploy/src/deploy/_iac_generator.py` — replace `validate_pipeline_app_refs(manifest)` (line 25) with `PipelineReferenceValidator(manifest).validate(pipeline)` call

**Commit:** `refactor(core,deploy): move ref collection onto PipelineDefinition; add PipelineReferenceValidator`

---

### Phase 3 — `local-executor`
**Implement:** Handle both new node types in `LocalStateMachine.execute`; add `ChildPipelineResolver` Protocol.

**TDD first:**
- `src/di-testing/infra/state-machine/tests/test_local_executor.py`: add `TestSubPipelineNode` (nested execution, payload threading, `input_path`/`output_path`/`result_path`, error propagation) and `TestChildStateMachineNode` (resolves via `ChildPipelineResolver`, delegates `execute`, error path)

**Production files to change:**
- `src/di-testing/infra/state-machine/src/state_machine/_local.py` — add `case SubPipelineNode(): ...` (recurse `self.execute(node.pipeline, ...)`) and `case ChildStateMachineNode(): ...` (resolve child pipeline + SM via `ChildPipelineResolver`, delegate `execute`) in `execute` (lines 84–133)
- `src/di-testing/infra/state-machine/src/state_machine/base.py` — add `ChildPipelineResolver` Protocol (narrow contract alongside `AppInvoker`; do NOT widen `AppInvoker`)
- `src/di-testing/infra/state-machine/src/state_machine/__init__.py` — export `ChildPipelineResolver`

**Commit:** `feat(state-machine): handle SubPipelineNode and ChildStateMachineNode in LocalStateMachine`

---

### Phase 4 — `asl-emitter`
**Implement:** Sub-pipeline inline expansion pre-pass in `StepFunctionsStateMachine`; `convert_child_state_machine` method; `Maestro::StateMachineReferences` metadata family.

**TDD first:**
- `src/di-testing/infra/state-machine/tests/test_pipeline_iac.py`:
  - `_expand_sub_pipelines` produces flat states with `<node_name>__<orig_state>` naming
  - `Next`/`Default`/`Catch[].Next`/`ChoiceRule.next` correctly rewired
  - Collision detection raises
  - `convert_child_state_machine` emits Task with `Resource: arn:aws:states:::states:startExecution.sync:2` + substitution placeholder

**Production files to change:**
- `src/di-testing/infra/state-machine/src/state_machine/_step_functions.py`:
  - Add `_expand_sub_pipelines(pipeline: PipelineDefinition) -> PipelineDefinition` pre-pass invoked at top of `export_definition` (lines 84–97) — raises on naming collisions; rewires `Next`/`Default`/`Catch[].Next`/`ChoiceRule.next`
  - Add `convert_child_state_machine(name, node)` (emits ASL Task with sync:2 resource + substitution placeholder)
  - Add `Maestro::StateMachineReferences` substitution family to metadata in `generate_iac` (lines 99–126)
  - Extend `convert_node` match to include `ChildStateMachineNode` case (the pre-pass eliminates `SubPipelineNode` before `convert_node` is called)

**Note:** `LocalStateMachine` handles `SubPipelineNode` natively (Phase 3). `StepFunctionsStateMachine` never sees `SubPipelineNode` because the pre-pass eliminates them. The ABC does NOT get a `convert_subpipeline` abstract method.

**Commit:** `feat(state-machine): inline SubPipelineNode expansion and ChildStateMachine ASL emission`

---

### Phase 5 — `deploy-substitution`
**Implement:** Cloud-agnostic `ResourceReference` value object; migrate `lambda_arn_ref` callers; resolve `Maestro::StateMachineReferences`; wire `DependsOn`.

**TDD first:**
- `src/di-testing/deploy/tests/test_deploy_pipeline.py`:
  - `ResourceReference.function(name)` renders to expected CloudFormation fragment via AWS adapter
  - `ResourceReference.state_machine(name)` renders similarly
  - `resolve_state_machine_app_refs` (or sibling) substitutes `Maestro::StateMachineReferences` keys
  - Full manifest build emits parent + child state-machine resources with `DependsOn`
  - `PipelineReferenceValidator.validate` runs in `AwsIaCGenerator.generate`

**Production files to change:**
- **NEW** `src/di-testing/deploy/src/deploy/_resource_reference.py` — `ResourceReference` value object with `.function(name: str)` and `.state_machine(name: str)` classmethods; NO AWS/lambda/arn terms on public surface
- `src/di-testing/deploy/src/deploy/_cf_pipelines.py`:
  - Replace `lambda_arn_ref(name)` (line 62) with `ResourceReference.function(name)` rendered via AWS adapter
  - Add `ResourceReference.state_machine(name)` rendering (AWS adapter: `Fn::GetAtt` to the logical state-machine ID)
  - Extend `resolve_state_machine_app_refs` or add sibling to substitute `Maestro::StateMachineReferences` keys
- `src/di-testing/deploy/src/deploy/_cf_compute.py` — `lambda_arn_ref` at line 175 (output construction): migrate to `ResourceReference.function(name)` or keep `lambda_arn_ref` as internal impl detail only (no external callers after migration)
- `src/di-testing/deploy/src/deploy/_iac_generator.py` — wire `DependsOn` between parent and child state-machine CloudFormation resources after `build_pipeline_resources`; surface required identity actions (`states:StartExecution`/`DescribeExecution`/`StopExecution`) via validator warning output

**Commit:** `feat(deploy): cloud-agnostic ResourceReference; migrate lambda_arn_ref; wire DependsOn`

---

### Phase 6 — `framework-registration`
**Implement:** Verify (and fix if needed) `register_pipeline` handles new node types.

**TDD first:**
- `src/di-testing/framework/app/tests/test_app_pipeline_registration.py`:
  - `register_pipeline` with `PipelineDefinition` containing `SubPipelineNode` (no separate registration for embedded def)
  - `register_pipeline` with `ChildStateMachineNode` referencing not-yet-registered child (deferred resolution succeeds when child registered later)

**Production files to change (if needed):**
- `src/di-testing/framework/app/src/app/` — locate `register_pipeline` implementation; add handling if it currently raises on unrecognized node types or requires pre-registration of child pipelines

**Commit:** `feat(framework): register_pipeline handles SubPipelineNode and ChildStateMachineNode`

---

### Phase 7 — `workflow-refactor`
**Implement:** Add `StatementCheckPrep` to `statement_check_pipeline`; refactor `run_job.py` to use `SubPipelineNode`; rename `_shared.py` → `retry_policies.py`; update all import sites.

**TDD first:**
- `workflows/tests/test_statement_check.py` — assert iterator includes `StatementCheckPrep` (regression for orphan-rows bug)
- `workflows/tests/test_run_job.py` — assert statement-check branch contains `SubPipelineNode` referencing `statement_check_pipeline`; update `model_dump()` round-trip
- `workflows/tests/test_aot_pipelines.py`, `test_afd_tactic_ingestion.py`, `test_reference_ingestion.py` — update for `SubPipelineNode` references and renamed import

**Production files to change:**
- `workflows/statement_check.py` — add `StatementCheckPrep` `TaskNode` before `RunAllChecks` in the `MapNode` iterator
- `workflows/run_job.py` — replace inlined statement-check branch (lines 96–138) with `SubPipelineNode(pipeline=statement_check_pipeline)`; replace `**aot_intake_nodes(...)`, `**aot_process_nodes(...)`, `**job_completion_nodes(...)` with `SubPipelineNode` references
- **RENAME** `workflows/_shared.py` → `workflows/retry_policies.py` — keep only `ECS_RETRY`, `LAMBDA_RETRY`, `ECS_RETRY_LIGHT` constants; delete `aot_intake_nodes`, `aot_process_nodes`, `job_completion_nodes` builders
- `workflows/aot_intake.py` — remove `aot_intake_nodes` dependency; ensure standalone `aot_intake_pipeline` remains
- `workflows/aot_process.py` — same for `aot_process_pipeline`
- `workflows/afd_tactic_ingestion.py` — replace `**helper(...)` calls (lines 39–44, 93) with `SubPipelineNode` references; update import `workflows._shared` → `workflows.retry_policies`
- `workflows/reference_ingestion.py` — replace `aot_intake_nodes` + `job_completion_nodes` usages (lines 39, 78); update import
- All other workflow files importing `workflows._shared` — update import to `workflows.retry_policies`
- `workflows/__init__.py` — verify no exports break from rename
- **DELETE** `workflows/tests/test_shared.py` — subjects (builders) are gone; retry-preset tests can move to `test_retry_policies.py` if any value remains

**Commit:** `refactor(workflows): rename _shared→retry_policies; use SubPipelineNode for composition; fix statement_check orphan-rows bug`

---

### Phase 8 — `integration-test`
**Implement:** New integration test + extend existing integration tests.

**Files to add/extend:**
- **NEW** `tests/integration/test_pipeline_composition.py` — build `apps/pipeline` app, run `execute_pipeline("run_job", ...)` with stub invoker that records every `app_name`; assert order includes all AOT steps + `StatementCheckPrep` + all 6 check apps; this is the regression test preventing orphan-`StatementItem` recurrence
- `src/di-testing/tests/integration/test_event_handler.py` — add `LocalStateMachine.execute` scenario using both new node kinds end-to-end with mock invoker; assert correct node-visit order
- `apps/pipeline/tests/test_pipeline_build.py` — verify `app.pipelines` keys unchanged
- `apps/pipeline/tests/test_run_pipeline.py` — verify `execute_pipeline("run_job", ...)` works post-refactor
- `tests/test_workflow_registry_alignment.py` — verify it descends through `SubPipelineNode` so apps inside embedded pipelines are still found via AST walk; update if needed

**Commit:** `test(integration): pipeline composition end-to-end regression`

---

### Phase 9 — `docs-and-notes`
**Update documentation** after all code phases are green:

- `AGENTS.md` — add `SubPipelineNode` and `ChildStateMachineNode` to node type list (line 76)
- `src/di-testing/core/AGENTS.md` — processing models table (line ~20)
- `src/di-testing/core/README.md` — examples and node tree (lines 221–273)
- `src/di-testing/framework/pipeline/README.md` + `AGENTS.md` — node catalog
- `src/di-testing/infra/state-machine/README.md` — new node types in node-kind table; design notes on inline expansion vs runtime invocation
- `src/di-testing/infra/state-machine/AGENTS.md` — update abstract-method count; document expansion pre-pass; document `Maestro::StateMachineReferences`
- `src/di-testing/deploy/AGENTS.md` — document `ResourceReference`, `PipelineReferenceValidator`; note migration away from `lambda_arn_ref` and deletion of `_pipeline_utils.py`
- `workflows/README.md` — replace `_shared.py` builder description with composition-primitive guidance
- `_notes/workflows/workflows-pipelines-and-state-machines.note-md` — add "Composition primitives" section with wikilinks
- `_notes/best-practices/troubleshooting-faq.note-md` — add FAQ entry for orphan-`StatementItem` bug

**Commit:** `docs: document SubPipelineNode, ChildStateMachineNode, ResourceReference, and orphan-rows FAQ`

---

## Execution via `/orchestrate-change`

Run `/orchestrate-change` with the phases described above. Each phase follows TDD discipline:
1. Write failing test(s) — run to confirm they fail
2. Write minimum production code — run tests to confirm they pass
3. Run the full relevant test suite (no red tests before moving on)
4. Run `change-audit` + `validate` + `impact-check` subagents
5. Commit with scoped message (stage only files from that phase)

Phase commits are separate — do NOT combine phases.

---

## Key Invariants (never violate)

- `type` discriminator literals: `"sub_pipeline"`, `"child_state_machine"` (lowercase snake_case)
- `SubPipelineNode` normalization is a pre-pass in `StepFunctionsStateMachine.export_definition` ONLY — the ABC does NOT get `convert_subpipeline`
- `ResourceReference` public surface: `.function(name)` and `.state_machine(name)` — no "lambda", "arn", or "Cfn" on the public API
- AWS CloudFormation rendering lives in `_cf_pipelines.py` only — no AWS-specific terms leak out
- `core.processing` must not depend on `infra/state-machine` or `deploy`
- `ChildPipelineResolver` Protocol is new and narrow — do NOT widen `AppInvoker`
- Cycle detection lives in `PipelineReferenceValidator`, not inline in walkers

---

## Verification

After all phases, run:
```
pytest src/di-testing/core/tests/
pytest src/di-testing/framework/pipeline/
pytest src/di-testing/framework/app/
pytest src/di-testing/infra/state-machine/tests/
pytest src/di-testing/deploy/tests/
pytest workflows/tests/
pytest services/job/tests/
pytest apps/pipeline/tests/
pytest src/di-testing/tests/integration/
pytest tests/integration/
```

All must pass. Then run `change-audit` to verify docs and notes are current.
