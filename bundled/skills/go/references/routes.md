# Intent-to-procedure requirements

| Intent | Applicable procedure | Needed operations |
| --- | --- | --- |
| Repository question | answer-question | read/search/trace scoped source |
| Implementation planning | analyze-and-plan | inspect contracts/consumers and produce ordered work |
| Code change | orchestrate-change | phase planning, implementation, checks and audit evidence |
| Review | code-review | read-only inspection and applicable domain checks |
| Refactoring | refactor | trace consumers, perform scoped safe changes and verify preserved behavior |
| Definition/advisor authoring | project-advisor-generator | inspect project and author validated definitions |
| Python security assessment | veracode-compliance | inspect source/dependencies and classify verified weaknesses |
| Devlang interpretation | devlang | targeted relevant definition lookup |
| Interpreted task execution | orchestrate-change | normal authorized change procedure after interpreting intent |

Return procedures, operations, complete scope and acceptance; actor/tool selection belongs to the executing caller. No route is a fixed actor dependency. Preserve all requested outcomes and authorization.
