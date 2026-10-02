# Execute input example

```xml
<execute>
  <directive>...full <devlang-directive status="ready">...</directive>
  <task>...original DEVLANG XML...</task>
  <project-root>/absolute/path/to/project</project-root>
  <results>
    <!-- empty on first call; caller adds entries after each tier/verify -->
    <tier n="1" status="success|failed">
      <dispatch agent="write-code" status="success|failed">{agent output}</dispatch>
      ...
    </tier>
    <verify status="success|failed">
      <dispatch agent="validate" status="success|failed">{agent output}</dispatch>
      <dispatch agent="update-docs" status="success|failed">{agent output}</dispatch>
    </verify>
  </results>
</execute>
```
