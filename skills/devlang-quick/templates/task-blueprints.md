<!-- Portable skill; edit this capsule directly. -->

# Step 4 — Generate minimal DEVLANG XML

Use only tags that have real content from the description. Do not add empty sections,
placeholder text, or tags the user didn't give you information to fill.

### Feature

```xml
<task>
  <feature id="TASK_ID" priority="PRIORITY">
    <n>Short Title</n>
    <description>What the feature does and why.</description>
    <requirements>
      <requirement id="r1" priority="high" type="functional">Specific must-have.</requirement>
    </requirements>
    <acceptance-criteria>
      <criterion>Given X, when Y, then Z.</criterion>
    </acceptance-criteria>
    <affects>
      <module>module-name</module>
    </affects>
  </feature>
</task>
```

### Bug

```xml
<task>
  <bug id="TASK_ID" severity="SEVERITY" regression="false">
    <in>file, class, or module path</in>
    <description>What is wrong.</description>
    <expected>What should happen.</expected>
    <actual>What actually happens.</actual>
    <context>Any recent changes or conditions that may be relevant.</context>
  </bug>
</task>
```

### Refactor

```xml
<task>
  <refactor id="TASK_ID" scope="one-line scope summary">
    <in>file or module being restructured</in>
    <description>What structural change to make.</description>
    <goal>What the restructure achieves.</goal>
    <do-not-change>Behavior that must remain identical.</do-not-change>
  </refactor>
</task>
```

### Change

```xml
<task>
  <change id="TASK_ID" type="modification">
    <in>target file or module</in>
    <description>What changes.</description>
    <before>Current behavior.</before>
    <after>Desired behavior.</after>
    <reason>Why this change is being made.</reason>
  </change>
</task>
```

### Question

```xml
<task>
  <question about="ABOUT">
    <ask>The question.</ask>
    <context>Relevant background.</context>
  </question>
</task>
```

### Review

```xml
<task>
  <review type="TYPE">
    <in>files or modules to review</in>
    <focus>What to look for specifically.</focus>
    <criteria>Standards to evaluate against.</criteria>
  </review>
</task>
```

---
