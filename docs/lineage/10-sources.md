# 10 — Sources

Paths are relative to `~/ai-labs/` unless noted. This pack was researched on 2026-12-09. At that point the local clones of `recursive-ai-framework` and `RecursivePraxis` matched their `origin/main`. RecursivePraxis also had uncommitted working-tree changes (`lambda loop`, MetricsServer, `observability/`).

## Primary sources

| Source | Location | Role | Trust |
|---|---|---|---|
| **formalism.json** v2.0.0 | `RecursivePraxis/src/assets/formalism.json` | Operators, λ, classes, effects, constants, algebra (declarative) | Machine truth (authored values) |
| **commutator_skeleton.json** v2.1.0 | `RecursivePraxis/src/assets/commutator_skeleton.json` | 20×20 `[sign, resultant, magnitude]` | Machine truth |
| **NOTICE.md** | `RecursivePraxis/src/assets/NOTICE.md` | Known upstream inconsistencies; "upstream is inspiration, not a constraint" | High |
| **RP kernel** | `RecursivePraxis/src/kernel/{dissipation,constraints,phasePortrait,session,halira,solver,derive,intentArc}.ts` | Reference implementation | High (see 07 for known bugs) |
| **RP execution classes** | `RecursivePraxis/src/vocab/execution-classes.ts`, `src/ir/execution.ts`, `src/adapters/schemas.ts` | Capability schedule and required artifacts | High |
| **RP hooks** | `RecursivePraxis/src/cli-commands/{gate,inject}.ts`, `src/init/hooks/*`, `src/cli-support/session-briefing.ts` | Prior hook implementation | High |
| **THE_IDEA.md** | `RecursivePraxis/THE_IDEA.md` | The author's own statement of intent; human-authored, do not rewrite | Intent |
| **FEATURE_INVENTORY.md** | `RecursivePraxis/docs/FEATURE_INVENTORY.md` | Audit of what is real vs documented | High |
| **20 CRO doc** | `RecursivePraxis/docs/20_CONTROLLED_RUPTURE_OPERATORS.md` | Candid description of the compiler | High |
| **ALGEBRA_DYNAMICS_SEAM.md** | `RecursivePraxis/docs/ALGEBRA_DYNAMICS_SEAM.md` | Why the algebra is read, not executed; operator degeneracy | High |
| **CORE.md** | `.cursor/lambda/CORE.md` (= `autopoetic-agent/lambda-engine/CORE.md`) | Agent-behaviour spec, 7 steps | Behaviour truth |
| **OPENSPEC-BINDING.md** | `.cursor/lambda/OPENSPEC-BINDING.md` | Stage → mode/operator bias | High |
| **Current skills/agents** | `.cursor/skills/{lambda-engine-*,operators-reference,halira,state-detection,mode-operator-selection,forward-operators,retro-operators,adversarial-collaboration}/`, `.cursor/agents/*` | Era 2 content layer | Medium |

## Legacy and inspiration

| Source | Location | Notes |
|---|---|---|
| Original Cursor rule pack | `RecursivePraxis/docs/inspirations/lambda-engine/{original-lambda-engine.md,dot-cursor/}`, byte-identical to `recursive-ai-framework/.cursor/` | Contains the illegal canonical sequences listed in 08 §C. Inspiration only. |
| autopoetic-agent | https://github.com/flyingcoder/autopoetic-agent; HEAD `d9bdea4` | One CORE.md, 11 skills, 5 commands, 4 agents, DeepEval checks (`evals/lambda-engine/deepeval_metrics/lambda_engine_rules.py`, `halira_compliance_metric.py`), installer |
| autopoetic-agent @ `468d497` (2026-01-21) | https://github.com/flyingcoder/autopoetic-agent/tree/468d49710719ed20e2105bcb5ab7bfe2a6063da2 | The maximal formula-heavy era: 26 rules, 57 commands, a `beforeSubmitPrompt` mode hook. Its unique content: S↔Λ formula-driven selection, mode-transition and state-recovery tables, half-life, auto-run triggers. Later removed by `51a9ec7` and `fc965a7` (−11,440 lines). |
| OpenSpec explorations | `openspec/explorations/{quarry-lambda-engine-stones,lambda-engine-core-command-map,recursive-praxis-three-pass,twenty-cro-sequence-generation}/`, `lambda-engine-cli-suggestions.md` | The diagnosis era: "amnesia", provenance tiers, the S* penalty inversion |
| opsx-store changes | `opsx-store/openspec/changes/{lambda-vocabulary-cli-first-wedge,recursive-praxis-problem-model,recursive-praxis-operator-orchestrator-architecture}/` | "Make rejection cheap first"; the problem model R1–R7 |
| praxis-workflow | `praxis-workflow/{DESIGN.md,AGENT.md,ORIGINAL-PROMPT.md,cursor_ai_native_instructions_engine.md}` | The kernel/LLM split; "not another prompt cookbook that self-labels `State: S*`" |

## The quarry

| Source | Location | Notes |
|---|---|---|
| recursive-ai-framework | https://github.com/recursionlab/recursive-ai-framework (local clone `recursive-ai-framework/`) | ~512 md files (2025-09-24/25) plus the November compiler |
| Thesis | `README.md:86, 234-237` | — |
| Compiler | `recursive-extraction-engine/compiler/{formalism.json,commutator_skeleton*.json,dissipation_calculator.py,phase_portrait.py,inverse_solver.py,controlled_rupture_cli.py}` | `RAF:e94a66a` (9 ops), `RAF:d769174` (20 ops) |
| Honest self-assessment | `CRO Compiler Sequence Generation Evidence.md`, `recursive-extraction-engine/docs/20-controlled-rupture-operators.md` | Admit that HALIRA and modes are absent from the code |
| Thesis ancestor | `Becoming an AGI Proxy.md:60` | "just enough self-contradiction" |
| Productive vs degenerative | `hardproblemtemp.md:960-975`, `Hard Problem of Consciousness.md:1001-1010` | Ψ-Gradient; Error-Prime vs Noise-Core |
| Rupture rule | `!! paradox made conscious.md:281`; `Λ-Field Symbolic Recursion Architecture.md` | `if coherence_field > η: inject_contradiction` |
| Collapse/rebirth | `Symbolic Recursion Engine (SRE-Φ).md`, `SRE-Φ-vX.md`; `⟦ΞΩΦΛΣℛ Ultra-Unified Recursive System Law⟧.md:450-470` (BreathCycle) | — |
| Bounded meta | `Benchmark_game.md:47-121` (Δ-calculus) | — |
| Paradox-lift | `Koriel.md` §2–3 | — |
| Valid step | `Recursive DriftCore Engine.md` | — |
| Kernel discipline | `Terrycore.md:581, 775-782` | — |
| Operator-name lineage | `!! ∂(mirrors of mirrors).md:50`; `Prefix-Suffix Prompt Framework.md:65`; `Recursive Singularity.md` ~l.16130-16810; `💬 Want a soup of operators that.md` | — |
| Anti-jargon critique | `Modeling Reality as Emergent from Contradictions.md` | — |

## Key RecursivePraxis commits

| Commit | Date | Change |
|---|---|---|
| `cd46660` | 2026-08-19 | Fail-closed TS stub; "the algebra is a data type" |
| `5603d18` | 08-19 | Vocabulary + grammar CLI wedge |
| `ad215b2` | 08-21 | Port of the deterministic kernel |
| `86e14cd` | 08-21 | HALIRA recovery; `lambda init` host installs |
| `00b8e59` | — | Operator chain → cognitive execution program (capabilities, budgets, bindings) |
| `990f283` | — | Intent workflow: the agent never authors the sequence or D/C |
| `8cc9cc1` | — | `lambda mcp` with schemas that reject D/C |
| `f30bf9d` | — | First always-on rule, `no-invented-measurement` |
| `2872847` | — | Read the commutator magnitude instead of the binary sign |
| `fe0bedd` | 2026-09-04 | λ formula corrected; solver constants read from JSON |
| `e385184` | 09-10 | Prompt-policy composer removed (no rationale recorded) |
| `c454f38` | 09-10 | `lambda gate` PreToolUse legality hook; task templates |
| `f2b4f10` | 09-11 | Orchestrator deleted; `lambda inject` UserPromptSubmit hook |
| `10fc1d4` | — | Docs, including `20_CONTROLLED_RUPTURE_OPERATORS.md` |
| `8db7569` (branch) | 09-26 | Claude Code plugin packaging spec (unmerged) |

## Raw research notes

The five research notes behind this pack are kept in [`research/`](research/). They are detailed, carry file:line citations, and are **not normative**:

- [`01-lambda-engine.md`](research/01-lambda-engine.md): operator catalog, command catalog, and the 23 inconsistency classes
- [`02-evolution.md`](research/02-evolution.md): era timeline, design principles, lessons
- [`03-recursive-ai-framework.md`](research/03-recursive-ai-framework.md): corpus map, origins, 26 extracted rules, symbol glossary
- [`04-autopoetic-agent.md`](research/04-autopoetic-agent.md): HEAD vs `468d497`
- [`05-recursive-praxis.md`](research/05-recursive-praxis.md): module-by-module implementation, tests, bugs
