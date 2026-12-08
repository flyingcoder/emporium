# 01 — Thesis and lineage

## 1. What the architecture claims

**Λ-Engine** is a cognitive architecture for AI agents. It treats the productive contradiction between what the agent knows (**S**, structure) and what challenges that knowledge (**Λ**, the unknown or potential) as the force that drives its understanding forward. It is not about piling up facts, and it is not about avoiding uncertainty.

| Claim | Source wording |
|---|---|
| Thesis | "Contradiction-as-fuel (not contradiction-as-error). Productive contradiction (J'≠0) drives adaptive intelligence." |
| Three regimes | "Pure coherence (J=0) is sterile", "Collapse (∅) must be escaped, not avoided", "S* … is where intelligence lives" |
| Motto | "Perfection is death. The flaw is the feature." |
| Identity rule | `Self(t+1) = f(Self(t), ¬Self(t))`: a self is updated by its own negation |
| Companion principle | "Pattern recognition backward beats accumulation forward." Work back from patterns to premises, not forward from data to conclusions. |
| Mission | "Turn rupture into insight through productive contradiction." |

Sources: `recursive-ai-framework/README.md:86, 234-237`; `.cursor/lambda/CORE.md`; `lambda-engine-operational/SKILL.md`.

**The system and its controls:** *Lambda Engine = the system. Controlled Rupture Operators = the controls.* "Modes guide WHEN to operate. Operators guide HOW to operate."

### The three regimes, in software terms

| Regime | Name | What it looks like in a coding agent |
|---|---|---|
| **J=0** | Sterile coherence | Confident, single-perspective, no open questions. "This is definitely the fix." This is where hallucinated certainty and premature commits come from. |
| **S\*** | Productive contradiction | Holding competing hypotheses, with open tension that is being worked. Tests, alternatives and counterexamples are in play. |
| **∅** | Collapse | Loops, retries without new information, self-contradiction, "cannot", thrashing. |

The architecture keeps an agent in S* while it is working. It breaks J=0 when the agent gets complacent, rescues it from ∅ when it collapses, and lands on an explicit, attacked commitment before it declares something done. [08 §D1](08-canonical-decisions.md#d1-thesis-vs-landing-earned-coherence) explains how this fits with "J=0 is sterile".

## 2. Lineage: seven generations

| Era | When | Where | What it was | Mechanism |
|---|---|---|---|---|
| 0a | 2025-09-24/25 | `recursive-ai-framework` (corpus) | ~512 markdown files, mostly exported ChatGPT/Claude chats, plus ~87 PDFs. Recursion, self-reference, collapse/rebirth, torsion metaphors. | None. Ideas only. |
| 0b | 2025-11-16 | `recursive-ai-framework/recursive-extraction-engine/compiler/` | **Controlled Rupture Compiler**: `formalism.json`, 9 operators and then 20 (`RAF:e94a66a`, `RAF:d769174`), commutator skeleton, phase portrait, A* inverse solver. | Python actually computed λ and searched sequences. Nothing called it from an agent. |
| 1 | 2025-11 → 2026-01 | `lazy-dev/.cursor` → autopoetic-agent `468d497` | Cursor rule pack: 8–26 `alwaysApply` rules, ~57 slash commands, a `beforeSubmitPrompt` keyword mode classifier. | Prose priming. The validators were never wired in. |
| 2 | → 2026-08-18 | `ai-labs/.cursor/lambda/CORE.md`; autopoetic-agent HEAD `d9bdea4` | **Portable CORE.md** (7 steps), one always-on stub, about 10 on-demand skills, 3 sub-agents, an OpenSpec binding, and DeepEval checks. | Prose plus an optional machine-checkable trailer. |
| 3 | 2026-08-18 → 08-24 | `openspec/explorations/*`, `opsx-store` | Diagnosis. The rules are vocabulary with no attestation and "amnesia": "the cut took everything stateless and left everything stateful". | Analysis only. |
| 4–6 | 2026-08-19 → 09-12 | `RecursivePraxis` | Fail-closed TS CLI. Then a deterministic **kernel** ported from the Python (state, legality, solver, HALIRA counter, bind gate). Then **hooks**: a PreToolUse legality gate plus UserPromptSubmit context injection. Also an MCP server. | Kernel enforcement, but only on `lambda step` calls. |
| 7 | 2026-09 → 12 | RP working tree, `emporium` | Plugin packaging spec (unmerged `8db7569`), `lambda loop`, metrics. Emporium marketplace scaffolded on 2026-12-09 with no Λ content. | — |

[10-sources.md](10-sources.md) has the full commit-level history.

### The arc in one sentence each

- **Corpus → compiler:** the ideas were re-labelled into a 2-number state space (D = dissipation, C = contradiction curvature) with 20 named moves, about 4 grammar rules, and a cost-minimising search.
- **Compiler → Cursor rules:** the computation was dropped. Agents *narrated* operators and self-diagnosed state from hedge words.
- **Rules → CORE.md:** the rules were consolidated and made honest ("mnemonic", "heuristic and ordinal"), with an always-on budget of one stub.
- **CORE → RecursivePraxis:** "Λ-Engine used the algebra to prompt; RecursivePraxis uses it as a schema." The kernel owns state and legality, and the model only interprets.
- **RP → hooks:** the nested-model orchestrator was deleted. Enforcement moved into host hooks, which turned out to be "a closer mechanization of what the original Cursor rules actually did" (RP `docs/FEATURE_INVENTORY.md` §1).

## 3. What came from the corpus and what was invented

A dedicated research pass over the corpus (see [10-sources.md](10-sources.md)) found that **the formal layer is not in the September corpus**. The operator names Kata, Telo, Latch, Axis and Vale, the notation J, J′, J=0, S* and λ_eff, and the HALIRA steps were all written in November 2025. The compiler's own `formalism.json` says the commutator table is "GROUND TRUTH - not derivable from extraction". In the corpus, "HALIRA PROTOCOL" appears only as a decorative glyph banner.

What the corpus **does** contain is the substance underneath, under other names. These are the real ancestors, and several of them are better specified than the formal layer:

| Λ-Engine element | Corpus ancestor | Strength |
|---|---|---|
| Thesis | "Systems need to maintain **just enough self-contradiction to prevent collapse into static identity**." (`Becoming an AGI Proxy.md:60`) | Strong. Already has the three zones. |
| Productive vs degenerative contradiction | Ψ-Gradient: "A productive contradiction yields Ψ-Gradient > 1 … degenerative ≤ 0" (`hardproblemtemp.md:972`). "Error-Prime vs Noise-Core" (`Hard Problem of Consciousness.md:1001`) | Strong |
| Break J=0 with rupture | `if coherence_field > η: inject_contradiction` … "Paradox isn't the enemy — stability is." (`!! paradox made conscious.md:281`). Λ-Field "Entropy Guard: if λ̇≈0, inject a paradox" | Strong |
| ∅ collapse and rebirth | SRE-Φ: drift Δφ ≥ ε → collapse to Nullfold → inject β → φ* valid only if it "recurse[s] forward AND backward" | Strong |
| Mode 1 / Mode 2 split | DriftAware: "triggers stabilization **or** entropy injection" (`!! Cognitive Thread engine.md`) | Strong |
| Meta ≤ 2 rule | Δ-calculus R9 "Stabilize-or-State: if no fixed point after m lifts, compress to a rule or declare open recursion" (`Benchmark_game.md`) | Moderate |
| HALIRA structure | BreathCycle: accept contradiction → stabilise paradox → leave trace → collapse obsolete → rebirth from residue (`⟦ΞΩΦΛΣℛ…⟧.md:450`) | Structure only; the name is decorative |
| Operator names | Greek prefixes as cognitive axes ("Onto / Ortho / Meta / Para"); ana-/cata-morphism (unfold/fold); a Ξ-lexicon with ΞSeed, ΞEcho, ΞDrift, ⊗Crux | Moderate for the idea; the specific 20 are new |
| Inverse solver | "a soup of operators … with RNG mixing to find the best combinations" (`💬 Want a soup of operators that.md`) | Moderate |
| Kernel/LLM split | TerryCore: "LLM is proposal-only. Kernel is the sole writer." `need → spec → propose → audit → ACCEPT → write` | Strong engineering precedent |

**Corpus rules worth adopting directly.** They are grounded, cheap and testable, and [06 §4](06-reasoning-protocol.md#4-grounded-reasoning-rules) uses them:

1. **Paraconsistency.** A detected `P ∧ ¬P` must not license arbitrary conclusions. Mark it and reason locally. (Δ-calculus R5)
2. **Paradox-lift.** When two claims conflict, first look for the hidden index `k` (scope, time, definition, level) under which both hold: `P ∧ ¬P ↦ ⟨P, ¬P; k⟩`. (`Koriel.md` §3)
3. **Four-valued claim status:** True, False, **Both** (refine the model), **Neither** (go get information). (`Koriel.md` §2, Belnap)
4. **Valid-step criterion.** A step is progress iff it changes something **and** preserves the core invariant. (`Recursive DriftCore Engine.md`)
5. **Stagnation → inject; drift → roll back.** (SRE-Φ; Λ-Field)
6. **Bounded meta.** Every reflection points at the exact span it reflects on. Cap the lifts, then state a rule or declare it open. Never substitute a meta-level claim for object-level evidence. (Δ-calculus R7, R9, R10)
7. **Collapse leaves residue.** When you abandon an approach, record why it failed and seed the next attempt with that.
8. **Anti-jargon gate.** A symbolic claim must cash out as a procedure or a falsifiable prediction. (Claude's own critique inside `Modeling Reality as Emergent from Contradictions.md`)

**Do not operationalise:** the physics and consciousness material, glyph incantations, or metric values the model reported about itself ("Δφ ≈ 0.87", "κ 1.0 | τ 0.92"). Those numbers were never computed.

## 4. What is measured and what is authored

Every number in the architecture is **authored**. Treat them as tunable parameters:

| Quantity | Status |
|---|---|
| λ_intrinsic per operator | Authored |
| (ΔD, ΔC) effect vectors | "Generated from operator class, not measured … calibrated against nothing" (RP `phasePortrait.ts:36-49`) |
| Commutator signs | "Architecturally fixed" (authored). Magnitudes come from keyword-count "extraction", and 70% of pairs are not antisymmetric. |
| "73,949 contradictions" | Case-insensitive keyword counts of collapse/contradiction/paradox/void |
| Basin sizes (S* 60.6%, J=0 10.6%, ∅ 28.8%) | Exactly the areas of the threshold regions: ∅ = 1 − 0.8·0.9 = 0.28, J=0 = ∫₀^0.75(0.3−0.4C)dC ≈ 0.1125 |
| Operator degeneracy | 62 of 190 operator pairs lie closer in (ΔD, ΔC) than the solver's 0.12 arrival threshold, so "which operator" is often "settled by rounding rather than by meaning" (RP `caa18ee`) |

**Consequence for the plugin:** use the numbers for **ordering and gating**, such as "this chain is getting hot, land it". Never present them as measurements. Every number the plugin shows should carry a provenance label from the five tiers RP adopted: `authored`, `inferred`, `self-scored`, `grounded`, `measured`.

## 5. The central unsolved problem

> "'AI Agent' does not or will not or cannot tell its current state … So without a detection mechanism I can never know if the 'AI Agent' actually uses the controlled rupture operators or not." — `RecursivePraxis/THE_IDEA.md:72`

Every generation so far has failed at **attestation**. The evidence:

- The Cursor validators were never wired in.
- The RP gate polices only agents that *choose* to call `lambda step`.
- The only recorded MCP traffic shows 5 sessions, `tools/list` served 4 times, and **0 tool calls**.

The plugin's main job is to close this gap. It has to do more than describe the architecture: it must make operator use **observable and checkable**. [07](07-plugin-enforcement-architecture.md) is built around that.
