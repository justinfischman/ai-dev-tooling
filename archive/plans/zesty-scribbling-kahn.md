# Plan: Pharmacy Greenfield Rewrite Factory — CSV Enrichment & Analysis

## Context

The working session CSV contains 87 brainstorm items from a PwC × Microsoft workshop on AI-accelerated modernization of Walmart's pharmacy platform. The goal is to enrich each row with:
- **Category** (AI Opportunities / Risks & Dependencies / Governance)
- **Stage** (one of 7 delivery stages)
- **How Deterministic** (−100 = fully generative/AI-judgment; +100 = fully rule-based)
- **Impact** (0–100; value delivered if realized)
- **Risk** (−100 = highest risk; 0 = lowest risk)

Then produce analysis and output a polished Excel workbook.

---

## Scoring Philosophy

| Dimension | Meaning | Low end | High end |
|---|---|---|---|
| Deterministic | Can this be reliably automated with rules/static analysis, or does it require generative AI judgment? | −100: open-ended AI generation (stories, ADRs) | +100: pure rule-based checks (PHI scan, flag missing fields) |
| Impact | How much does realizing this idea accelerate or de-risk the program? | 0: cosmetic | 100: critical path blocker/enabler |
| Risk | How risky to implement or leave unaddressed? | −100: PHI breach, regulatory, prod outage | 0: no meaningful risk |

For **Risks & Dependencies** rows: Impact = magnitude of the risk to the program; Risk = severity of that risk materializing.

---

## Row-by-Row Assignments (87 rows)

| # | Idea (truncated) | Category | Stage | Deterministic | Impact | Risk |
|---|---|---|---|---|---|---|
| 1 | Recommends sequencing based on dependencies, ROI, risk | AI Opportunities | Program & Portfolio Management | 30 | 75 | -20 |
| 2 | Converts discovery outputs → epics/stories | AI Opportunities | Program & Portfolio Management | -20 | 65 | -25 |
| 3 | Scenario simulation – delay identity vs data platform | AI Opportunities | Program & Portfolio Management | 10 | 70 | -15 |
| 4 | Identify cross-team dependency collisions before sprint planning | AI Opportunities | Program & Portfolio Management | 50 | 70 | -15 |
| 5 | Flag scope items missing business owner/SME/acceptance criteria | Governance | Program & Portfolio Management | 80 | 60 | -10 |
| 6 | Itemize all expected functions, map to architecture per persona | AI Opportunities | Legacy Reverse Engineering & Discovery | -30 | 85 | -40 |
| 7 | Clearly defined integrated project plan with dependencies/milestones | Governance | Program & Portfolio Management | -20 | 85 | -30 |
| 8 | Validating itemized functions – dead vs duplicate | AI Opportunities | Legacy Reverse Engineering & Discovery | 20 | 75 | -25 |
| 9 | Identify state-by-state regulated data segregation | AI Opportunities | Data Modeling & Architecture | -10 | 80 | -50 |
| 10 | State-by-state regulation requirements | Risks & Dependencies | Testing, Validation & Compliance | 0 | 80 | -70 |
| 11 | Unclear domain ownership and decision rights | Risks & Dependencies | Program & Portfolio Management | 0 | 75 | -60 |
| 12 | Dependency map incomplete across workstreams | Risks & Dependencies | Program & Portfolio Management | 0 | 70 | -55 |
| 13 | Generate net-new architecture artifacts (current and new) | AI Opportunities | Data Modeling & Architecture | -20 | 75 | -30 |
| 14 | Recommendation of standard/available libraries | AI Opportunities | Platform & Application Engineering | 40 | 60 | -20 |
| 15 | Surface existing requirements for SME review/approval | AI Opportunities | Legacy Reverse Engineering & Discovery | 10 | 70 | -25 |
| 16 | Parse code → generate documentation, flows, APIs | AI Opportunities | Legacy Reverse Engineering & Discovery | 30 | 80 | -20 |
| 17 | Converts code behavior → user stories | AI Opportunities | Legacy Reverse Engineering & Discovery | -30 | 75 | -30 |
| 18 | Central context layer for all agents | AI Opportunities | Platform & Application Engineering | 20 | 85 | -35 |
| 19 | Estimate complexity of existing code (by modules/classes) | AI Opportunities | Legacy Reverse Engineering & Discovery | 60 | 65 | -15 |
| 20 | Summarize module responsibilities and upstream/downstream deps | AI Opportunities | Legacy Reverse Engineering & Discovery | 20 | 75 | -20 |
| 21 | Increase existing test coverage for building new test cases | AI Opportunities | Testing, Validation & Compliance | 10 | 70 | -25 |
| 22 | Spec driven deliverable | Governance | Platform & Application Engineering | 50 | 70 | -20 |
| 23 | Legacy behavior known only by SMEs | Risks & Dependencies | Legacy Reverse Engineering & Discovery | 0 | 80 | -70 |
| 24 | No trusted source for current-state functional truth | Risks & Dependencies | Legacy Reverse Engineering & Discovery | 0 | 85 | -75 |
| 25 | Do we have prod-like integration environment? | Risks & Dependencies | Testing, Validation & Compliance | 0 | 80 | -65 |
| 26 | Do we have prod-like integration environment? (dup) | Risks & Dependencies | Testing, Validation & Compliance | 0 | 80 | -65 |
| 27 | Business logic extraction crosses app/db boundaries | Risks & Dependencies | Legacy Reverse Engineering & Discovery | 0 | 75 | -65 |
| 28 | SME domain owners should validate outputs (confirmation process) | Governance | Legacy Reverse Engineering & Discovery | 70 | 75 | -30 |
| 29 | Only leverage models with clear pedigree (Vibey, GPT, Copilot…) | Governance | Platform & Application Engineering | 60 | 70 | -40 |
| 30 | Pharmacy workflows and business rules as living rule engine | AI Opportunities | Legacy Reverse Engineering & Discovery | 20 | 85 | -35 |
| 31 | Regulatory concerns for rules extractions | Risks & Dependencies | Testing, Validation & Compliance | 0 | 75 | -70 |
| 32 | Scan for PHI/controlled substance | AI Opportunities | Testing, Validation & Compliance | 70 | 80 | -50 |
| 33 | GitHub Copilot Modernization Agent – scans code, builds dep map | AI Opportunities | Legacy Reverse Engineering & Discovery | 20 | 85 | -30 |
| 34 | Static code analysis + LLMs to find dead code paths | AI Opportunities | Legacy Reverse Engineering & Discovery | 40 | 70 | -20 |
| 35 | Generate UI action tests; integration test suite for before/after | AI Opportunities | Testing, Validation & Compliance | -10 | 80 | -35 |
| 36 | Azure Migrate insights from assessment capabilities | AI Opportunities | Platform & Application Engineering | 60 | 70 | -25 |
| 37 | Suggests service boundaries, patterns (AKS, Event Hub) | AI Opportunities | Data Modeling & Architecture | -10 | 80 | -40 |
| 38 | Generates OpenAPI specs from requirements | AI Opportunities | Data Modeling & Architecture | 20 | 75 | -25 |
| 39 | Evaluates REST vs event-driven vs batch | AI Opportunities | Data Modeling & Architecture | -20 | 70 | -30 |
| 40 | Draft ADRs from workshop outputs and architecture decisions | AI Opportunities | Data Modeling & Architecture | -20 | 65 | -20 |
| 41 | Data modeling and API contract generation | AI Opportunities | Data Modeling & Architecture | 10 | 80 | -30 |
| 42 | AI to propose and validate service/domain boundaries from legacy | AI Opportunities | Data Modeling & Architecture | -20 | 85 | -40 |
| 43 | Cross-domain ownership conflicts | Risks & Dependencies | Data Modeling & Architecture | 0 | 75 | -60 |
| 44 | PII and PHI regulated data obfuscation | Governance | Testing, Validation & Compliance | 60 | 80 | -65 |
| 45 | Evidence bound artifact generation | Governance | Testing, Validation & Compliance | 40 | 70 | -30 |
| 46 | Approvals – team vs ARB architecture decisions | Governance | Program & Portfolio Management | 70 | 70 | -25 |
| 47 | Monolith breaks flexibility in migration | Risks & Dependencies | Platform & Application Engineering | 0 | 85 | -70 |
| 48 | Quality Gates (automated Acceptance/Regression tests) | AI Opportunities | Testing, Validation & Compliance | 50 | 85 | -30 |
| 49 | QA process currently is 2 month lead-time | Risks & Dependencies | Testing, Validation & Compliance | 0 | 80 | -60 |
| 50 | Shared platform teams become bottlenecks | Risks & Dependencies | Program & Portfolio Management | 0 | 70 | -55 |
| 51 | Legacy monolithic database preference breaks flexibility | Risks & Dependencies | Data Modeling & Architecture | 0 | 85 | -70 |
| 52 | Pull QA into continuous delivery, reduce deployment cycle | AI Opportunities | Testing, Validation & Compliance | 40 | 80 | -25 |
| 53 | Accelerate dev productivity (post-C# modernization) | AI Opportunities | Platform & Application Engineering | 30 | 80 | -20 |
| 54 | Auto-create AKS, networking, identity configs | AI Opportunities | Platform & Application Engineering | 60 | 75 | -35 |
| 55 | Detect deviations from reference architecture during implementation | AI Opportunities | Platform & Application Engineering | 50 | 75 | -25 |
| 56 | Build IaC and CI/CD pipelines | AI Opportunities | Deployment & Release Management | 60 | 80 | -25 |
| 57 | Establish AI agent friendly Definition of Ready and Done | Governance | Program & Portfolio Management | 50 | 75 | -20 |
| 58 | Generate services, APIs, DTOs, test scaffolding | AI Opportunities | Platform & Application Engineering | 30 | 80 | -25 |
| 59 | Risk reduction from cloud vs on-prem – quantify with InfoSec | Risks & Dependencies | Platform & Application Engineering | 40 | 75 | -50 |
| 60 | Static/standard check reviews handled auto +security | AI Opportunities | Testing, Validation & Compliance | 70 | 70 | -20 |
| 61 | Auto-tag PRs for agent review | AI Opportunities | Deployment & Release Management | 70 | 65 | -15 |
| 62 | Incomplete or out-of-date call/dependency graphs | Risks & Dependencies | Legacy Reverse Engineering & Discovery | 0 | 65 | -50 |
| 63 | Watch for false positive tests in sensitive areas | Risks & Dependencies | Testing, Validation & Compliance | 0 | 70 | -55 |
| 64 | Auto-generate unit + integration tests | AI Opportunities | Testing, Validation & Compliance | 20 | 80 | -30 |
| 65 | Map legacy → new behavior differences | AI Opportunities | Legacy Reverse Engineering & Discovery | 30 | 80 | -35 |
| 66 | Trace defects across services and dependencies | AI Opportunities | Day-2 Operations & Continuous Optimization | 40 | 75 | -25 |
| 67 | Leverage App Insights for monitoring feature parity (graph) | AI Opportunities | Day-2 Operations & Continuous Optimization | 50 | 80 | -20 |
| 68 | Regulated data tags for human-in-loop PR oversight | Governance | Deployment & Release Management | 60 | 75 | -55 |
| 69 | 1st draft code-review by AI | AI Opportunities | Platform & Application Engineering | -10 | 70 | -25 |
| 70 | Risk-based auto-approval | AI Opportunities | Deployment & Release Management | 30 | 70 | -50 |
| 71 | Compliance evidence generation tagged in PR process | Governance | Deployment & Release Management | 60 | 75 | -30 |
| 72 | Automated remediation of security vulns / SonarQube smells via PR | AI Opportunities | Platform & Application Engineering | 20 | 80 | -45 |
| 73 | Validation report comparing before/after application state | AI Opportunities | Testing, Validation & Compliance | 50 | 80 | -25 |
| 74 | Automatic test failure remediation agent | AI Opportunities | Testing, Validation & Compliance | -10 | 75 | -40 |
| 75 | Subdivide test suites for PR-scoped runs | AI Opportunities | Testing, Validation & Compliance | 50 | 70 | -20 |
| 76 | Auto-generate UI tests | AI Opportunities | Testing, Validation & Compliance | 20 | 70 | -30 |
| 77 | Browser automation agents to troubleshoot/solve UI bugs | AI Opportunities | Testing, Validation & Compliance | 10 | 65 | -35 |
| 78 | Define & execute deployment sequencing | AI Opportunities | Deployment & Release Management | 40 | 75 | -35 |
| 79 | Flag risky releases based on change patterns | AI Opportunities | Deployment & Release Management | 40 | 75 | -30 |
| 80 | Real-time anomaly detection | AI Opportunities | Day-2 Operations & Continuous Optimization | 30 | 75 | -25 |
| 81 | Leverage App Insights for monitoring feature parity | AI Opportunities | Day-2 Operations & Continuous Optimization | 50 | 80 | -20 |
| 82 | Alert noise with no ownership clarity | Risks & Dependencies | Day-2 Operations & Continuous Optimization | 0 | 65 | -45 |
| 83 | Centralized logging for different groups/teams | AI Opportunities | Day-2 Operations & Continuous Optimization | 60 | 70 | -25 |
| 84 | Detect anomalies, auto-remediate | AI Opportunities | Day-2 Operations & Continuous Optimization | 10 | 80 | -40 |
| 85 | Recommend scaling/storage changes | AI Opportunities | Day-2 Operations & Continuous Optimization | 40 | 70 | -20 |
| 86 | Feed production insights → backlog | AI Opportunities | Day-2 Operations & Continuous Optimization | 10 | 65 | -20 |
| 87 | Environment drift between test and prod | Risks & Dependencies | Deployment & Release Management | 0 | 75 | -60 |

---

## Analysis to Generate

### Sheet 1: Enriched Data
All 87 rows with the 5 new columns appended to original text.

### Sheet 2: Pivot — Category × Stage
Count of items per (Category, Stage) combination. Heatmap-style conditional formatting.

### Sheet 3: Scoring Summary
Average Deterministic / Impact / Risk broken out by:
- Category
- Stage
- Category × Stage cross-tab

### Sheet 4: Quadrant Analysis
- X-axis: Impact (0–100), Y-axis: Deterministic (−100 to +100)
- Color by Category
- Size by abs(Risk)
- Highlights high-impact, high-determinism opportunities (upper-right quadrant = quick wins)

### Sheet 5: Stage Distribution Charts
Bar charts showing:
- Count of items per stage (split by category)
- Average Impact per stage
- Average Risk per stage

### Key Observations to Annotate
- Heaviest stage: Testing, Validation & Compliance (most items)
- Highest-risk concentration: Legacy Reverse Engineering & Discovery (SME dependency, no truth source)
- Most deterministic opportunities: PHI scanning, static checks, auto-tagging
- Highest-impact ideas: Central context layer, quality gates, service boundary AI, monolith risks

---

## Implementation Steps

1. **Build enriched data** — Python pandas script reads the CSV, applies the row-by-row mapping table above, outputs enriched DataFrame
2. **Generate Excel workbook** — Use the `document-skills:xlsx` skill to produce a formatted `.xlsx` with all 5 sheets and charts
3. **Output file** — Save as `Pharmacy Greenfield Rewrite Factory - Enriched.xlsx` in `/Users/justinfischman/Downloads/`

---

## Files Involved

- **Input:** `/Users/justinfischman/Downloads/Pharmacy Greenfield Rewrite Factory.csv`
- **Reference:** `/Users/justinfischman/Downloads/PwC x MSFT Working Session (1).pptx`
- **Output:** `/Users/justinfischman/Downloads/Pharmacy Greenfield Rewrite Factory - Enriched.xlsx`
