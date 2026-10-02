## On Test Breakage

When tests fail, apply this decision tree:

```
WHY does the test break?
├── New requirements changed the contract
│   → The TEST is obsolete → Update test to match new contract
├── The code change has a bug
│   → The CODE is wrong → Fix the code, re-run tests
└── Test was testing implementation details that changed
    → The TEST is brittle → Rewrite to test behavior, not internals
```

Never recommend `# type: ignore`, `Any`, or leaving a method half-implemented to make tests pass.

