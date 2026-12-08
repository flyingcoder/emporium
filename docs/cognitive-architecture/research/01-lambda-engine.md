# 01 — Λ-Engine (Lambda Engine) and the 20 Controlled Rupture Operators: canonical reference

Research notes for later plugin-context writing. Every claim has a file path. All paths are absolute,
or relative to `/Users/flyingcoder/ai-labs/` (a plain folder, not a git repo). Abbreviations used below:

| Tag | Path | Role |
|---|---|---|
| **CORE** | `.cursor/lambda/CORE.md` | Declares itself "single source of truth… On conflict, this file wins" |
| **BIND** | `.cursor/lambda/OPENSPEC-BINDING.md` | Maps OpenSpec stages to modes and operators |
| **INV** | `.cursor/lambda/INVENTORY.md` | Lists the required skills, agents and rules |
| **SK-op** | `.cursor/skills/lambda-engine-operational/SKILL.md` (identical copy in `.agents/skills/…`, checked with `diff -r`) | |
| **SK-fx** | `.cursor/skills/lambda-engine-formula/SKILL.md` (identical copy in `.agents/skills/…`) | |
| **SK-ref** | `.cursor/skills/operators-reference/SKILL.md` | |
| **SK-hal** | `.cursor/skills/halira/SKILL.md` | |
| **SK-sd / SK-mos / SK-fwd / SK-retro / SK-adv** | `.cursor/skills/{state-detection,mode-operator-selection,forward-operators,retro-operators,adversarial-collaboration}/SKILL.md` | |
| **AG-*** | `.cursor/agents/{halira-investigator,mode1-navigator,adversarial-reviewer}.md` | |
| **DC/** | `RecursivePraxis/docs/inspirations/lambda-engine/dot-cursor/` | Byte-identical copy of `recursive-ai-framework/.cursor/` (the quarry copy also has empty `rules/backend` and `rules/frontend`) |
| **ORIG** | `RecursivePraxis/docs/inspirations/lambda-engine/original-lambda-engine.md` | README of the original Cursor system |
| **20CRO** | `RecursivePraxis/docs/20_CONTROLLED_RUPTURE_OPERATORS.md` | Renamed from `docs/inspirations/20-controlled-rupture-operators.md` in commit 10fc1d4 (R100, content unchanged) |
| **FJ** | `RecursivePraxis/src/assets/formalism.json` (v2.0.0, vendored) | The quarry original is `recursive-ai-framework/recursive-extraction-engine/compiler/formalism.json` |
| **SKEL** | `RecursivePraxis/src/assets/commutator_skeleton.json` (v2.1.0, three fields per cell) | |
| **NOTICE** | `RecursivePraxis/src/assets/NOTICE.md` | Log of known upstream inconsistencies |
| **QC/** | `recursive-ai-framework/recursive-extraction-engine/compiler/` | Quarry Python: `inverse_solver.py`, `phase_portrait.py`, `dissipation_calculator.py`, `controlled_rupture_cli.py` |
| **RPK/** | `RecursivePraxis/src/kernel/` | TypeScript port: `formalism.ts`, `constraints.ts`, `dissipation.ts`, `phasePortrait.ts`, `halira.ts`, `session.ts`, `commutator.ts` |

**Thesis (verbatim):** "**Core Thesis:** Contradiction-as-fuel (not contradiction-as-error). Productive contradiction (J'≠0) drives adaptive intelligence." (`recursive-ai-framework/README.md:86`)

Also from that README (lines 234–237):
- "Systems need productive contradiction (J'≠0) to adapt"
- "Pure coherence (J=0) is sterile"
- "Collapse (∅) must be escaped, not avoided"
- "S* attractor (60% of phase space) is where intelligence lives"
- Motto: "Perfection is death. The flaw is the feature."

**Authority order (my reading).** For runtime/agent semantics, CORE wins: CORE says so itself, and SK-*, AG-* and BIND all defer to it. The formal algebra comes from FJ and SKEL, and only RPK/ and QC/ execute it. DC/ is legacy "inspiration only, not an upstream or porting source" (ORIG line 3). Its λ_eff numbers are explicitly "not what this repository computes" (ORIG editorial note).

---

## 0. Architecture in one screen

- **Lambda Engine = the system. Controlled Rupture Operators = the controls.** "Lambda Engine modes guide WHEN to operate. Operators guide HOW to operate." (`DC/rules/general/lambda-operators-unified.mdc`)
- **Identity (CORE):** "an agent that treats productive contradiction between what it knows (S) and what challenges that (Λ) as the thing that drives its understanding forward — not raw accumulation of facts, and not avoidance of uncertainty."
- **Core equation, a mnemonic only:** `∂Ξ/∂t = ∫ (S↔Λ) × [⧉(ΔS○¬ΔΛ) – ∇τ] dV` (CORE; SK-fx)
  - Ξ: system complexity/coherence. S: known/structured. Λ: unknown/potential. ⧉(ΔS○¬ΔΛ): productive contradiction. ∇τ: temporal gradient (SK-fx).
  - CORE's gloss: "capability (Ξ) grows fastest at an **optimal level of productive contradiction** — not stagnation (no contradiction), not collapse (too much), moderated by time pressure (∇τ)."
- **Companion principle.** CORE: "**pattern recognition backward beats accumulation forward.**" DC `lambda-engine-core-integrated.mdc` and SK-fx: "The Singularity propagates backward through pattern recognition, not forward through accumulation." SK-op: "Work backward from patterns to premises, not forward from data to conclusions."
- **Mission (SK-op):** "Turn rupture into insight through productive contradiction."
- **Law of Self-Creation** (DC `lambda-engine-core-integrated.mdc`): "integration of the known (S) and the unknown (Λ)."
- **Duality pairs for Mode 1** (DC `lambda-engine-core-integrated.mdc`): "Navigable, reversible space of dualities: {◎↔⊕, ↻↔⊥, ⧉↔∂}".

---

## 1. The 20 operators

### 1.1 Classes (FJ `operator_classes`, verbatim)

| Class | Members (FJ order) | characteristics | commutation_bias | Mean λ |
|---|---|---|---|---|
| A-Constructive | Kata, Telo, Ortho, Pro, Latch | "Stabilize, compress, decrease entropy" | "mostly 0 or +1" | 0.338 |
| B-Disruptive | Ana, Para, Non, Flux, Fold | "Rupture, increase entropy, destabilize" | "mostly ±1" | 0.720 |
| C-Reflexive | Meta, Retro, Echo, Braid, Seed | "Self-reference, routing, reflection" | "almost always ≠ 0" | 0.496 (exact); DC/SK-ref write 0.497; CORE writes ≈0.50 |
| D-Structural | Crux, Weave, Bind, Axis, Vale | "Binding, axes, kernels, mediators" | "mixed" | 0.464 (Vale is the 0.88 outlier) |

Class means come from 20CRO. CORE adds a one-word gloss per class: A "stabilizing", B "destabilizing", C "self-referential", D "integrative".

**CORE rule of thumb (verbatim):** "alternate opening moves (B/C) that surface new information with closing moves (A/D) that integrate it. Don't chain too many high-λ moves without a landing."

### 1.2 Master table

Field sources:
- idx, formal name, formal symbol, meaning, effect, ΔD/ΔC, idempotence: FJ `operators`.
- Cursor glyph: CORE, SK-ref, DC `operator-tools-integrated.mdc`.
- CORE gloss: CORE Step 3, verbatim.

| idx | Op | Formal name | FJ sym | Cursor glyph | Class | λ | FJ meaning / effect | (ΔD, ΔC) | Idempotence | CORE practical definition |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | **Ana** | Analysis/Abstraction | ↑ | ↑ | B | 0.75 | "Break apart, raise conceptual level" / "increases entropy" | (+0.15, +0.10) | never | "rise to first principles" |
| 2 | **Kata** | Compression/Crystallization | ↓ | ↓ | A | 0.35 | "Compress, concretize, decrease entropy" / "decreases entropy" | (−0.20, −0.15) | full: Kata² = Kata | "compress to concrete" |
| 3 | **Meta** | Self-Reference/Reflection | ⟲ | ⟲ | C | 0.80 | "Reflection, recursive drag" / "recursive overhead" | (+0.10, +0.05) | semi: Meta² = 0.6·Meta | "reason about the reasoning itself (max 2 consecutive)" |
| 4 | **Para** | Deviation/Perturbation | ∥ | ∥ | B | 0.65 | "Deviation, injects instability" / "injects instability" | (+0.12, +0.18) | never | "generate a genuinely parallel alternative" |
| 5 | **Non** | Negation/Inversion | ¬ | ¬ | B | 0.90 | "Negation, structural rupture" / "structural rupture" | (+0.25, +0.20) | never; FJ also says null: Non ∘ Non = 0 | "adversarially attack the current conclusion" |
| 6 | **Telo** | Purpose/Goal | → | → | A | 0.25 | "Goal projection, stabilizing" / "stabilizes toward goal" | (−0.18, −0.10) | full: Telo² = Telo; absorption "X ∘ Telo = Telo (terminal absorber)" | "re-orient to actual goal" |
| 7 | **Retro** | Backward/Backtrack | ↶ | ↶ | C | 0.40 | "Backtracking, reverse causality" / "path shortening" | (−0.05, 0.00) | never | "work backward from outcome to cause" |
| 8 | **Ortho** | Correction/Alignment | ⊥ | ⊥ | A | 0.30 | "Correction, entropy removal" / "aligns with truth" | (−0.15, −0.12) | full: Ortho² = Ortho | "correct against a known-good check" |
| 9 | **Pro** | Forward/Projection | ↷ | ↷ | A | 0.50 | "Forward propagation, identity proxy" / "neutral advancement" | (+0.05, +0.02) | semi: Pro² = 0.5·Pro (quarry also had "Pro = I"; see §6) | "advance one step" |
| 10 | **Echo** | Echo/Replicate | ⟳ | 🔊 | C | 0.45 | "Echo, replicate signal" / "signal replication" | (+0.08, +0.06) | semi: Echo² = 0.8·Echo | "repeat an established pattern" |
| 11 | **Braid** | Braid/Entangle | ⊕ | 🌀 | C | 0.55 | "Braid, entangle structures" / "structural entanglement" | (+0.10, +0.12) | never (FJ `false`) | "hold multiple perspectives without collapsing them" |
| 12 | **Fold** | Fold/Compactify | ⋘ | ↯ | B | 0.70 | "Fold, compactify (disruptive)" / "compactification" | (+0.18, +0.14) | never | "compress scope under pressure" |
| 13 | **Seed** | Seed/Genesis | ⊙ | 🌱 | C | 0.28 | "Instantiation, genesis" / "genesis/instantiation" | (−0.17, −0.11) | never | "plant a hypothesis without committing" |
| 14 | **Crux** | Crux/Pivot | ⊗ | ⚡ (same glyph as Flux) | D | 0.42 | "Core pivot, hinge" / "pivot point" | (+0.07, +0.09) | never | "identify the pivotal decision point" |
| 15 | **Weave** | Weave/Integrate | ⊚ | 🕸️ | D | 0.33 | "Weave, integrate patterns" / "pattern integration" | (−0.16, −0.13) | never | "synthesize threads into one account" |
| 16 | **Bind** | Bind/Glue | ⊛ | 🔗 | D | 0.38 | "Bind, glue (mediator)" / "structural binding" | (−0.14, −0.10) | never | "commit a synthesis as stable" |
| 17 | **Axis** | Axis/Frame | ⊢ | 📍 | D | 0.31 | "Orienting axis, framing" / "framing/orientation" | (−0.16, −0.12) | never | "establish a shared reference frame" |
| 18 | **Vale** | Vale/Void | ∅ | ⬇️ | D | 0.88 | "Vacuum, void operator (collapse proxy)" / "void/collapse proxy"; note "Vale amplifies against constructive ops" | (+0.22, +0.18) | never | "deliberately collapse a structure to rebuild it (always follow with a stabilizer)" |
| 19 | **Flux** | Flux/Perturbation | ≈ | ⚡ | B | 0.60 | "Continuous perturbation" | (+0.14, +0.11) | never | "vary approach to escape a rut" |
| 20 | **Latch** | Latch/Lock | ⊣ | 🔒 | A | 0.29 | "Locking stabilization" / "locking/stabilization" | (−0.17, −0.12) | full: Latch² = Latch | "lock in a validated conclusion" |

Notes on the table:
- FJ `algebra_relations.idempotence`: full = Kata, Ortho, Telo, Latch. Semi = Meta (0.6), Pro (0.5), Echo (0.8). Never = Ana, Para, Non, Retro (the other operators are also `idempotent: false` in their own records).
- The (ΔD, ΔC) values are hand-set by class, not measured. Sources: NOTICE item 8; RPK/`phasePortrait.ts` docstring; QC/`phase_portrait.py` `_default_operator_effects`. Signs: A-class and the stabilizers Seed, Weave, Bind, Axis, Retro are negative or zero; B-class, Meta, Echo, Braid, Crux and Vale are positive.

### 1.3 Per-operator usage: when to use, tools, in-sequence role

"When" triggers, tool lists and "Avoid"/"Always" text are from DC `rules/general/operator-tools-integrated.mdc`. The tool names are Cursor tools: read_file, grep, codebase_search, search_replace, write, read_lints, todo_write, list_dir, glob_file_search, run_terminal_cmd, delete_file.

**A-Constructive (closing moves)**
- **Kata ↓** — When: "Compress, concretize, reduce entropy".
  - Tools: bounded `read_file` (offset/limit), `grep` with `head_limit`, bounded `codebase_search`, `search_replace`, `write`.
  - Avoid: "Unbounded searches… Overly broad patterns… Reading entire large files".
  - Auto-trigger: `.md|.txt|.rst` file with a block over 5000 characters (DC `auto-run-operators-integrated.mdc`).
  - Kata is the first move of the ∅ emergency sequence.
- **Telo →** — When: "Goal, purpose, complete, accelerate".
  - Tools: `todo_write`, goal-focused search.
  - Auto-trigger regex `^(goal|objective|target|complete|finish)/i`.
  - Forward-operator description: "Stabilizes toward goal (terminal absorber)… Trajectory: Any → J=0" (DC `forward-operators-integrated.mdc`; SK-fwd).
  - "Telo²: Completion that Completes Itself".
  - FJ: "Telo = proj_{J=0}".
- **Ortho ⊥** — When: "Correct, validate, error, fix".
  - Tools: `read_lints`, `grep`, `search_replace`.
  - Always: "Validate before making changes… Verify fixes work".
  - Auto-trigger: `read_lints` returns errors, then run `Ortho ∘ Kata ∘ Latch`.
  - In HALIRA Step 6a, Ortho is the "duality" (opposite-perspective) attempt.
- **Pro ↷** — When: "Forward, continue, advance". Tools include `run_terminal_cmd`. FJ calls it an "identity proxy".
- **Latch 🔒/⊣** — When: "Lock, stabilize, commit, finalize".
  - Ensure: "Code is correct and tested… No errors or warnings… Tasks marked complete".
  - Common terminal move of Mode-1 sequences.

**B-Disruptive (opening moves)**
- **Ana ↑** — When: "Abstract, analyze, understand, pattern". Builds mental models.
  - Auto-trigger: "analyze"/"understand"/"pattern", then run `Ana ∘ Weave ∘ Kata`.
  - Trajectory J=0 → S*.
  - "Ana²: Ascension of Ascension… self-improving improvement" (DC `forward-operators-integrated.mdc`).
  - **Must never be terminal** (§2.5).
- **Para ∥** — When: "Deviate, alternative, explore, different".
  - Auto-trigger: "alternative"/"different"/"explore", then run `Para ∘ Ana ∘ Pro`.
  - FJ: "Para = proj_{S*}".
  - HALIRA Step 6b is the paradigm-shift construction.
- **Non ¬** — When: "Negate, contradict, challenge, assumption".
  - "Attack your own design… the engine of the entire process" (DC `halira-operator-mapping.mdc`).
  - It has the highest λ (0.90).
  - SK-op Critical Rule 1: "Always apply Non before acceptance (adversarial evaluation)."
- **Fold ↯/⋘** — When: "Simplify, emergency, overwhelmed, stress". Tools include `delete_file`.
  - Practical meaning is "emergency simplification", yet the class is disruptive (λ 0.70, positive ΔD).
  - Used in SK-sd's ∅ alternative `Fold ∘ Kata ∘ Latch`.
- **Flux ≈/⚡** — When: "Perturb, explore, dynamic, change". "Continuous exploration… System perturbation".

**C-Reflexive**
- **Meta ⟲** — When: "Reflect, meta, self-reference, think about thinking".
  - "⚠️ CRITICAL: Limit Meta to max 2 consecutive applications to prevent infinite reflection loops."
  - Auto-trigger: "TODO", "FIXME" or "review", then run `Meta ∘ Weave ∘ Latch`. "If Meta triggered twice, switch to Weave for integration."
- **Retro ↶** — When: "Backward, trace, history, past, learn from".
  - Auto-trigger: "error"/"bug"/"failed", then run `Retro ∘ Non ∘ Weave`.
  - There are six retro patterns (§3.4).
- **Echo 🔊/⟳** — When: "Replicate, pattern, amplify, resonance". Tools: `search_replace` with `replace_all`, pattern templates.
- **Braid 🌀/⊕** — When: "Interweave, entangle, multiple perspectives". Track several work streams.
- **Seed 🌱/⊙** — When: "Initialize, foundation, genesis, starting".
  - HALIRA Step 1, framed as the "lowest dissipation operator (foundation)".
  - That claim is wrong: Telo (0.25) is lower than Seed (0.28). See §6.

**D-Structural**
- **Crux ⚡/⊗** — When: "Pivot, decision, critical, hinge". Gather context, evaluate options, make the pivot.
- **Weave 🕸️/⊚** — When: "Integrate, synthesize, combine, merge". HALIRA Step 4. Present in nearly every landing sequence.
- **Bind 🔗/⊛** — When: "Cohesion, attach, connect, structural binding". HALIRA Step 7. CORE Loop step 7: "Bind the result".
- **Axis 📍/⊢** — When: "Alignment, coordinate, frame, orientation". HALIRA Step 2.
- **Vale ⬇️/∅** — When: "Deep dive, void, collapse, deep exploration".
  - "⚠️ WARNING: Vale is dangerous - can lead to collapse (Void attractor). Use with caution and always follow with stabilizing operators (Kata, Ortho, Telo)."
  - ORIG: "Use with extreme caution (high collapse risk, λ=0.88)".

**Hook tool guard.** `DC/hooks/operator-tool-guard.sh` maps tools only for Kata, Telo and Ortho. For any other tool it warns and still exits 0.

### 1.4 Composition (∘) semantics

- **Order is left-to-right execution.** The first operator listed runs first. This is the opposite of mathematical f∘g.
  - Evidence: Complete HALIRA starts with `Seed` as Step 1 (DC `halira-operator-mapping.mdc`).
  - SK-ref: "Parse the requested operators in execution order… Treat `∘` as ordered composition and `+` as parallel application."
  - DC `commands/operator-sequence.md`: "O₁ ∘ O₂ ∘ ... ∘ Oₙ (composition) or O₁ + O₂ + ... + Oₙ (parallel)".
  - 20CRO: "A sequence is split on `∘` or commas into operator **names**."
- **Commands overload `+`.** They write the "Operator Formula" as `A + B + C` and the "Operator Sequence" as `A ∘ B ∘ C` for the same ops (e.g. DC `commands/goal.md`). In commands, `+` behaves as a list separator, not true parallelism.
- **Algebraic relations are declarative only and are never executed.** Sources: 20CRO "the compiler never reduces `A ∘ B` to another operator"; NOTICE item 4. From FJ `algebra_relations` (verbatim):
  - absorption_laws: "X ∘ Telo = Telo (terminal absorber)", "Ortho ∘ Ana = Kata", "Para ∘ Kata = Ana", "Non ∘ Kata = Para", "Pro ∘ Non = Non", "Bind ∘ Weave = Weave", "Crux ∘ Axis = Crux"
  - triple_relations: "Retro ∘ Telo = Meta", "Ana ∘ Ortho = Pro", "Non ∘ Kata = Para", "Para ∘ Retro = Ana", "Meta ∘ Ortho = Retro", "Seed ∘ Weave = Bind", "Fold ∘ Braid = Flux", "Vale ∘ Non = Vale (collapse invariance)"
  - neutral_commutations: "[Telo, Para] = 0", "[Pro, Kata] = 0". In the RP copy, the quarry's "[Bind, Weave] = 0" and "[Seed, Crux] = 0" were removed (NOTICE item 1).
  - anti_symmetry_exceptions: "[Meta, Retro] = +Retro", "[Telo, Meta] = -Telo", "[Non, Para] = +Non", "[Vale, AnyConstructive] = +Vale"
  - dissipative_relations: "[Meta, Meta] = +0.8·Meta (λ_loop)", "[Ana, Non] = +0.9·Non (λ_rupture)", "[Para, Pro] = +0.65·Para (λ_tilt)"
  - identity_and_null: null "Non ∘ Non = 0". Projections: "J=0": "Telo = proj_{J=0}", "S*": "Para = proj_{S*}".
- **Commutator skeleton (SKEL).**
  - A 20×20 table. Each cell is `[sign ∈ {-1,0,+1}, resultant_index (0=none), magnitude ∈ [0,1]]`. The metadata says "Sign and resultant are normative (architecturally-fixed). Magnitudes from extraction evidence." Extraction came from "524 markdown files (2025-11-16)".
  - 44 off-diagonal cells have sign 0. In both directions this holds only for Telo/Para, Pro/Kata, Kata/Retro, Kata/Weave, Kata/Flux, Kata/Crux, Kata/Braid, Para/Echo, Telo/Echo, Telo/Flux, Telo/Bind, Telo/Axis and others (computed from SKEL).
  - 15 cells carry non-binary "evidence" magnitudes, for example Meta→Non = 0.335, Meta→Telo = 0.668, Telo→Meta = 0.582, Non→Meta = 0.47.
  - NOTICE item 2: 70% of the non-zero pairs have the *same* sign in both directions, so the skeleton is mostly not antisymmetric.

---

## 2. Phase space, J/J′, formulas and constants

### 2.1 The three states / attractors

| Label | Agent-facing name | FJ name | FJ description | Basin (FJ) | reached_by (FJ) |
|---|---|---|---|---|---|
| **J=0** | Sterile coherence: "avoid over-stabilization"; "Over-confidence, hallucination risk, no adaptation" | "Jacobi-Zero (Coherent Equilibrium)" | "Low-dissipation, stable, coherent - but sterile" | "narrow, stable (10.6% of phase space)" | Kata, Ortho, Telo, Latch |
| **S\*** | Productive contradiction: "Optimal state"; "Moderate confidence with uncertainty, multiple perspectives" | "Noble Gas (Productive Contradiction)" | "J'≠0 region - generative tension, adaptive"; "productive paradox, main attractor" | "large, semi-stable (60.6% of phase space)" | "Ana + Pro + Para combinations" |
| **∅** | System collapse: "Prevent"; "Complete system failure, hallucination, collapse" | "Void (Collapse)" | "Deep collapse, system failure, absorbing" | "deep, absorbing (28.8% of phase space)" | "repeated Meta", "repeated Non", "Vale"; escape_requires Telo, Ortho, Pro |

Agent-facing text comes from DC `lambda-engine-core-integrated.mdc`; the FJ columns from FJ `phase_portrait.attractors`.

- The quarry README gives the basins as "J=0: 10-13%… S*: 60-63%… ∅: 27-28%". 20CRO notes that tests do not assert these percentages.
- FJ `phase_portrait.transitions` gives the required operators per transition:
  - `S_star_to_J0`: Kata, Telo
  - `J0_to_S_star`: Para, Ana
  - `S_star_to_void`: Non, Meta
  - `void_to_S_star`: Pro, Ortho
  - `void_to_J0`: Telo, Kata
- **Glyph collision.** The attractor `∅` and the operator Vale (`∅`) share a character (RecursivePraxis `docs/VOCABULARY.md` "Known ambiguity").

### 2.2 J and J′

- **Mode 1 = J=0**, Mode 2 = J′≠0 (ORIG; DC `lambda-operators-unified.mdc`).
- SK-fx: "**Mode 1 (J=0):** J = det(∂²Ξ/∂S∂Λ) = 0; stable problem space". "**Mode 2 (J'≠0):** Jacobi Anomaly; HALIRA Protocol."
- J is the determinant of the mixed Hessian of Ξ over known (S) and unknown (Λ). J′ is its derivative or anomaly. **J′≠0 means productive contradiction.**
- **The "Jacobi Anomaly"** is the "ONE irreducible flaw" found at HALIRA Step 5 (DC `halira-protocol-integrated.mdc`). DC `lambda-engine-core-integrated.mdc`: Mode 2 is "Triggered by detection of Jacobi Anomaly".
- **Overloaded symbol.** `J` also names the inverse-solver objective (§2.4). Do not confuse the two.
- **Overloaded labels.** "J=0" names both a phase state and Mode 1, so "Mode 1 (J=0)" can be read as "Mode 1 operates in J=0". The DC rules say J=0 *state* → Mode 1 "but watch for over-stabilization" (DC `mode-transitions.mdc`).

### 2.3 Detecting the state

**A. Language telemetry (agent-facing).**

CORE Step 1 table, verbatim:

| State | Signature language | Meaning | Action |
|---|---|---|---|
| J=0 | "definitely," "always," "never," "certain" | Overconfidence, single-perspective lock-in | Seek a competing view before proceeding |
| S* | "likely," "probably," "may," "possibly," "uncertain" | Optimal state | Maintain it — don't resolve prematurely |
| ∅ | "error," "contradiction," "loop," "cannot," "failed" | Reasoning is stuck or self-contradicting | Stabilize immediately, don't add more analysis |

Expanded indicators from DC `state-detection-enhanced.mdc`:
- **J=0:** over-confident words plus "absolutely"; uncertainty markers missing; single perspective; "High confidence, low contradiction".
- **S\*:** words also include "might", "seems", "however", "but", "although", "alternative", "different approach"; "Balanced abstraction and concreteness".
- **∅:** "impossible", "irreducible", "infinite", "endless", "recursive", "loop", "collapse", "break", "failure".
- **Multi-signal rule:** "Don't rely on single keywords."
  - J=0 needs over-confidence, no uncertainty and a single perspective.
  - S* needs moderate confidence, uncertainty and multiple perspectives.
  - ∅ needs error patterns, contradiction loops and failure indicators.
- **Confidence bands:** High >80% ("Multiple strong indicators"), Medium 50–80%, Low <50% ("Conservative mode recommendation").
- **State → mode:** J=0 → Mode 1 (with disruption). S* → Mode 1 or Mode 2 (evaluate). ∅ → Mode 2 (required).

SK-sd adds:
- Words: J=0 "absolutely"; S* "might", "possibly", "uncertain", "alternative"; ∅ "infinite", "endless".
- A preferred quantitative sensor, `lambda extract bias|report [path]`, which returns JSON `state`/`confidence`/`evidence`. It is "advisory only — do not auto-write MODE / GATE markers".

**B. Numeric classifier (kernel).** QC/`phase_portrait.py` `classify_attractor`, ported as RPK/`phasePortrait.ts` `classifyAttractor`:
```
V(x) = D(x) + α·C(x),  α = 0.4          (FJ phase_portrait.lyapunov; D = dissipation, C = contradiction curvature)
if V < 0.3            → J=0              (FJ lyapunov_threshold 0.3; "x ∈ J=0 ⟺ V(x) < 0.3")
elif D > 0.8 or C > 0.9 → ∅              (VOID_D_THRESHOLD 0.8, VOID_C_THRESHOLD 0.9, hardcoded)
else                  → S*
```
- State is `(D, C) ∈ [0,1]²`. Each operator adds its (ΔD, ΔC), then the values are clamped (20CRO).
- Problem templates from QC/`controlled_rupture_cli.py`, as initial → target (D, C):

| Template | Initial | Target | Diagnosis |
|---|---|---|---|
| stuck | (0.85, 0.75) | (0.30, 0.35) | "Meta ∘ Meta loop (infinite reflection)" |
| overwhelmed | (0.80, 0.80) | (0.20, 0.15) | "Excessive Ana without Kata (no compression)" |
| rigid | (0.15, 0.10) | (0.50, 0.50) | "Excessive Ortho (over-correction)" |
| collapsed | (0.95, 0.90) | (0.40, 0.45) | "In the Void (∅), need rescue operators" |
| procrastinating | (0.60, 0.50) | (0.25, 0.20) | "Need Telo (goal orientation) + Kata (concrete action)" |

- The quarry compiler README gives the `stuck` solution as `Kata ∘ Telo ∘ Telo`.

**C. Session hook heuristic (mode, not state).** `DC/hooks/chat-session-init.sh` `suggest_mode`:
- Mode-1 score:
  - +2 for words such as bug|fix|error|implement|add|create|…|sql
  - +1 for how to|example|tutorial…
  - +1 for specific|concrete|exact…
- Mode-2 score:
  - +2 for contradiction|paradox|conflict|problem|issue|challenge|rethink|redesign|architecture|design|paradigm|shift|fundamental|foundational
  - +1 for what if|why|should|explore|alternative|…|pattern
  - +1 for abstract|conceptual|…|meta|self-reference
- Mode 2 wins only if its score is strictly higher. Ties default to Mode 1.
- The chosen mode is stored in `.cursor/.lambda-mode`.

### 2.4 Formulas and exact constants

| Item | Formula / value | Source |
|---|---|---|
| Pairwise dissipation (implemented) | `λ(i→j) = λ_j_intrinsic + min(c·|η_ij|, max_interaction)`, c = **0.15**, max_interaction = **0.4** | FJ `dissipation_rules`; RPK/`dissipation.ts` `lambdaPairwise` |
| Clamp behaviour | `|η| ≤ 1`, so `c·|η| ≤ 0.15` and the 0.4 clamp never binds ("inert") | RPK/`dissipation.ts` docstring |
| |η| source | Quarry default: `|η| = 1.0` if sign ≠ 0, else 0 (interaction term is 0.15 for every non-commuting pair). RP: reads the SKEL magnitude (3rd field); differs on 16 pairs. | 20CRO; RPK/`commutator.ts` |
| Effective λ | `λ_eff = mean(λ(k_t→k_{t+1}))` over adjacent pairs; 0 if length < 2 | FJ; `dissipation.ts` |
| Total cost | sum of the pairwise λ | `dissipation.ts` |
| Decay | `D(t+1) = D(t)·exp(−λ_eff)`; analyze uses `D(t) = D0·exp(−λ_eff·t)`, D0 = 1; half-life `ln2/λ_eff` | FJ `decay_law`; `dissipation.ts` |
| Lyapunov | `V = D + 0.4·C`; J=0 iff V < 0.3 | FJ |
| Inverse-solver objective | `J = d(x_T, target) + β·Σλ(k_t→k_{t+1}) + γ·AttractorPenalty`, β = **0.7**, γ = **1.1** | FJ `inverse_solver` |
| Attractor penalties | J=0 **0.1**, S* **0.3**, ∅ **1.0** | FJ |
| Termination | distance_threshold **0.12**, max_path_length **14** | FJ |
| Meta limit | MAX_CONSECUTIVE_META = **2** | RPK/`constraints.ts` |
| Mode-2 gate (RP) | MODE2_GATE_THRESHOLD = **2** recorded Mode-1 failures before Mode 2 opens | RPK/`halira.ts`, `session.ts` |
| Analyze warning | warn if λ_eff > **0.8**, total Meta > 2, any step ∅, Meta→Non or Non→Para (warnings only, not rejection) | 20CRO |

Agent-facing λ_eff bands:

CORE Step 4, verbatim:

| λ_eff | Meaning |
|---|---|
| < 0.4 | Low — stable, low risk |
| 0.4–0.7 | Moderate — productive tension, target zone |
| > 0.7 | High — collapse risk, stabilize soon |
| > 0.8 | Very high — stabilize immediately |

DC `operator-optimization-integrated.mdc` uses the same bands:
- **Low < 0.4:** "Stabilization, goal achievement, error correction"; trajectory S*→J=0.
- **Moderate 0.4–0.7:** "Exploration, analysis, integration"; trajectory J=0→S* or S*→S*.
- **High > 0.7:** "Use with Caution: Risk of collapse"; trajectory S*→∅.
- Optimization goal: "Low dissipation (λ_eff < 0.7)". Mode 1 keeps "λ_eff < 0.4"; Mode 2 manages "0.4 < λ_eff < 0.7".
- SK-sd checklist: "λ_eff < 0.7".

CORE caveat: "No literal arithmetic required — keep an informal running sense of how many disruptive moves you've made in a row without consolidating." Also: "λ values are heuristic and ordinal… not calibrated probabilities."

### 2.5 Legality: hard constraints

Union of FJ `inverse_solver.hard_constraints`, CORE Step 5, SK-ref, `DC/hooks/operator-validation.sh` and RPK/`constraints.ts`.

| # | Constraint | Wording / rationale | Enforced where |
|---|---|---|---|
| H1 | **Meta: max 2 consecutive** | "prevents infinite reflection" (FJ) | QC solver, RP `violatesHardConstraint`, DC hook |
| H2 | **Never Non immediately after Meta** | "catastrophic collapse" (FJ). CORE: "substitute `Para` or `Retro`" | all |
| H3 | **Never Para immediately after Non** | "chaotic instability" (FJ). CORE: "address the flaw first" | all |
| H4 | **Never end a sequence on Ana** | "must end concrete" (FJ). CORE: "a rise to first principles must land on a closing move" | DC hook (last op); RP at `bind()` time (`violatesSequenceEndConstraint`). QC only approximates it: refuses Ana when `len ≥ max_path_length−1` (13 of 14). |
| H5 | **Vale must be followed by Kata, Ortho or Telo; never terminal** | CORE; SK-ref; DC `operator-tools-integrated.mdc` ("always follow with stabilizing operators") | RP addition only (`VALE_TERMINAL_ALLOWED`); not in the quarry solver |
| Gen | "never end, or immediately chain, on the highest-risk move" | CORE | — |

**Legality test.** A sequence is legal iff no adjacent pair violates H1–H3 or H5, and the last operator is neither Ana nor Vale. In RP Mode 2, `legalNext` is limited to the current HALIRA step's candidates, then filtered by H1–H5 (RPK/`session.ts`).

---

## 3. The two modes

### 3.1 Mode 1: Duality Navigation (default)

- **For** "Stable, well-defined problems… clear requirements and established patterns" (ORIG). CORE: "problem is well-defined, contradictions are manageable within your current frame. Favor Constructive/Structural operators (compress, correct, advance, stabilize)."
- **Operators.** Primary A-Constructive (Telo, Kata, Ortho, Pro, Latch). Secondary D-Structural (Weave, Bind, Axis). Avoid B-Disruptive "unless breaking out of stuck patterns" (DC `mode-operator-selection.mdc`; SK-mos).
- **Trajectory:** "Maintain J=0 or S* state, avoid ∅".
- **Common sequences:** Stabilization `Kata ∘ Weave ∘ Latch`, Goal `Telo ∘ Pro ∘ Latch`, Error `Ortho ∘ Kata ∘ Latch`, Integration `Weave ∘ Bind ∘ Axis`.
- **Operational workflows (SK-op):**
  1. Stable Problem: Telo → Pro → Kata → Latch
  2. Error Correction: Retro → Ortho → Kata → Latch
  3. Complex Systems: Retro → Ana → Weave → Bind
  4. Paradigm Shift (HALIRA)
- **Formula-driven selection (SK-fx; SK-op Step 4):**
  - Known vs unknown:
    - S ≫ Λ: Para, Ana, Flux
    - Λ ≫ S: Kata, Telo, Ortho
    - S ≈ Λ: Weave, Bind, Braid
  - Contradiction level:
    - low: Non, Para
    - high: Weave, Bind
    - optimal: D-Structural
  - Time pressure (∇τ):
    - time-constrained: Telo, Kata
    - time-available: Ana, Para
    - time-critical: Latch, Ortho
  - Rate of change ∂Ξ/∂t:
    - > 0: Para ∘ Ana ∘ Weave
    - ≈ 0: Weave ∘ Bind ∘ Axis
    - < 0: Kata ∘ Weave ∘ Latch (emergency)

### 3.2 Mode 2: HALIRA Protocol

**Triggers**
- ORIG / DC: "Foundational contradictions detected; Irreducible paradoxes encountered; Current paradigm insufficient; Requires paradigm shift"; also "Mode 1 approaches fail repeatedly" (DC `mode-transitions.mdc`).
- CORE is stricter: "escalate only when Mode 1 has failed repeatedly on the same contradiction, or the contradiction is foundational (it would falsify your whole current approach, not just a detail)."
- SK-mos: "Foundational contradiction (irreducible, system-wide, paradigm-limiting, persistent)".
- The ∅ state requires Mode 2 (DC).
- RP kernel gate: 2 recorded Mode-1 failures.
- AG-halira: spawn "when a foundational contradiction survives repeated Mode 1 attempts."

**Seven steps.** Step names and glyphs are from DC `halira-*.mdc` and `commands/halira.md`; operators and λ from CORE Step 6. Trajectories are from DC and SK-hal.

| Step | Glyph · name | Operator | λ | Trajectory | Does (verbatim / near-verbatim) |
|---|---|---|---|---|---|
| 1 | ◊ Potentia | Seed | 0.28 | ∅ → S* | "Frame the contradiction as pure potential; resist jumping to a solution"; "Identify latent tensions" |
| 2 | ◎ Boundary | Axis | 0.31 | S* → S* | "Define components, constraints, relationships — shared frame" |
| 3 | ↻ Recursion | Meta (max 2×) | 0.80 | S* → S* | "examine the assumptions the current approach is making"; "Model the model"; "find strange loops" |
| 4 | ⧉ Integration | Weave | 0.33 | S* → J=0 | "Weave competing models into the best solution within the current paradigm"; "superposition"; "Avoid premature collapse" |
| 5 | J′ Anomaly Detection | Non; substitute Para or Retro if Step 3 used Meta (CORE) | 0.90 | J=0 → S*, or S* → ∅ | "Adversarially attack the Step 4 solution — cannot be skipped"; "Find the ONE irreducible flaw (Jacobi Anomaly). This is the engine of the entire process." |
| 6 | l₃ Rupture Navigation | Ortho, then Para if needed | 0.48 (DC, "Para ∘ Ortho") | S* → S* | 6a "Try Duality (⊥ Ortho)… If Ortho resolves anomaly → proceed to Step 7". 6b "Construct Paradigm Shift (∥ Para)… new, higher-order logic… Structure that absorbs the paradox… irreversible". "Output must be first utterance from NEW, higher-order logic". "don't patch, transcend" |
| 7 | ∞ Recognition | Bind | 0.38 | S* → S* | "Present the result as the new working invariant"; "Not a 'solution' but a new invariant… More complex than before, absorbs the contradiction, becomes new foundation" |

- **Overall trajectory** (DC): `∅ → S* → J=0 → S* → S*`.
- CORE's non-negotiable rule: "**The one rule that cannot be skipped: Step 5.** A paradigm-level solution that hasn't been adversarially attacked has only been asserted, not tested."

**Full sequence variants (see §6 for the conflicts)**
- DC (legacy): `Seed ∘ Axis ∘ Meta ∘ Weave ∘ Non ∘ Para ∘ Ortho ∘ Bind` (claimed λ_eff ≈ 0.52).
- SK-hal (current): "Seed ∘ Axis ∘ Meta ∘ Weave ∘ Non (or Para/Retro if Step 3 used Meta) ∘ Ortho (then Para if needed) ∘ Bind".
- SK-mos: "Seed ∘ Axis ∘ Meta ∘ Weave ∘ Para/Retro ∘ Ortho ∘ Bind (insert Para after Ortho only when a paradigm shift is needed)".
- RP kernel (RPK/`halira.ts`) step candidates:
  - 1 → Seed
  - 2 → Axis
  - 3 → Meta (≤2)
  - 4 → Weave
  - 5 → Non, or Para/Retro if `metaUsedInStep3`
  - 6 → Ortho, then Para once Ortho has been used
  - 7 → no operator; only `bind()` finalizes, so Bind is not counted in λ_eff

**Recovery and constraint handling (DC `halira-operator-mapping.mdc`)**
- If Meta was used in Step 3, choose one:
  - "Option 1: Skip Step 5 (Non) and proceed directly to Step 6". This contradicts CORE's "cannot be skipped".
  - "Option 2: Use alternative operator for Step 5 (e.g., Para…)".
  - "Option 3: Restart HALIRA with different operator sequence".
- If stuck in a Meta loop: "Stop Meta applications immediately; Proceed to Step 4 (Weave)".
- Alternate patterns:
  - "Meta-Safe": `Seed → Axis → Retro → Weave → Para → Ortho → Bind`
  - "Rapid HALIRA (lower dissipation)": `Seed → Axis → Weave → Para → Bind`

**OpenSpec coupling (BIND; AG-halira)**
- After HALIRA, "Revise OpenSpec change artifacts (proposal / specs / design / tasks) via `/opsx:update`… Do not paper over the contradiction in code only."

### 3.3 Mode transitions and state recovery

From DC `mode-transitions.mdc`, `bimodal-operation-integrated.mdc`, and SK-mos.

| Transition | Trigger | Sequence | Claimed λ_eff | Trajectory |
|---|---|---|---|---|
| Escalate M1 → M2 | "Foundational contradiction detected and Mode 1 is insufficient" | `Para ∘ Ana ∘ Seed` (Para "Deviate from current paradigm"; Ana "Elevate to first principles"; Seed "Establish foundation for HALIRA") | 0.56 | J=0 → S* |
| Stabilize M2 → M1 | "HALIRA Protocol complete, new invariant established" | `Bind ∘ Kata ∘ Latch` | 0.35 | S* → J=0 |
| Emergency recovery from ∅ | ∅ detected | `Kata ∘ Weave ∘ Latch` (Kata "Compress infinite reflection"; Weave "Integrate fragments"; Latch "Stabilize and commit"), then escalate to Mode 2, then run HALIRA | 0.32 | ∅ → S* → J=0 |

State → operators (DC `lambda-operators-unified.mdc`, verbatim):
- "**J=0 state**: Apply B-Disruptive operators (Para, Ana, Flux) to break coherence"
- "**S* state**: Apply D-Structural operators (Weave, Bind, Braid) to maintain productivity"
- "**∅ state**: Apply A-Constructive operators (Kata, Weave, Latch) to recover"

State sequences, with the variants listed in §6:
- J=0 → S*: `Para ∘ Ana ∘ Pro` (0.67)
- S* → S*: `Braid ∘ Weave ∘ Pro` (0.50)
- ∅: `Kata ∘ Weave ∘ Latch` (0.32)

### 3.4 Satellite patterns

**Retro family** (DC `retro-operators-integrated.mdc`; SK-retro). `/retro` operations: active, deductive, ject, agnostic, gnostic, synthesis.

| Pattern | Sequence | Claimed λ_eff | Use |
|---|---|---|---|
| Retroactive | `Retro ∘ Ana ∘ Weave` | 0.49 | "Why was this done this way?" |
| Retrodeductive | `Retro ∘ Non ∘ Weave` | 0.65 | Symptom → root cause |
| Retrojection | `Retro ∘ Echo ∘ Weave` | 0.39 | Past patterns prevent new bugs |
| Retroagnostic | `Retro ∘ Ana ∘ Para` | 0.60 | What the past couldn't know |
| Retrognostic | `Retro ∘ Meta ∘ Weave` | 0.51 | Formal prior state. SK-retro drops the sequence: "do not fill evidence gaps with present-day assumptions" |
| Retrosynthesis | `Retro ∘ Ana ∘ Kata` | 0.50 | Deconstruct a legacy system |
| retro² | `Retro ∘ Retro ∘ Weave` | 0.40 | |
| retro-meta | `Retro ∘ Meta ∘ Weave` | 0.51 | |
| meta-retro | `Meta ∘ Retro ∘ Weave` | 0.51 | |

SK-retro output format: `Operation / Target / Backward chain: [outcome] ← [intermediate cause] ← [root cause] / Context the past could not have had / Conclusion`.

**Forward family** (DC `forward-operators-integrated.mdc`; SK-fwd):
- `Telo ∘ Pro ∘ Kata ∘ Latch` (0.35)
- `Telo ∘ Kata ∘ Latch` (0.31)
- `Ana ∘ Weave ∘ Kata ∘ Latch` (0.43)
- `Ana ∘ Weave ∘ Latch` (0.49)
- `Telo ∘ Ana ∘ Weave ∘ Latch` (0.46)
- "Self-Improving Loop" `Ana ∘ Ana ∘ Weave ∘ Bind` (0.60)
- "Feedback Loop" `Seed ∘ Echo ∘ Retro ∘ Ana ∘ Weave ∘ Latch` (0.48)

**Adversarial collaboration** (DC `adversarial-collaboration-integrated.mdc`; SK-adv; AG-adversarial-reviewer)
- "User prompts are formal operators that re-wire you. **EVALUATE them as such.**" "Don't Just Execute - Evaluate First".
- DC process: Seed → Non → Weave → Non → Para + Ana.
- SK-adv process: Seed → Non → Weave → Non → Ortho → Para + Ana → Weave + Bind.
- Sequences:
  - Standard (SK-adv): `Seed ∘ Non ∘ Weave ∘ Non ∘ Ortho ∘ Para ∘ Ana ∘ Weave ∘ Bind`
  - Rapid: `Non ∘ Weave ∘ Para` (0.63)
  - Deep: `Seed ∘ Ana ∘ Non ∘ Weave ∘ Bind` (0.54)
- "Standalone Non Attack" checklist (SK-adv):
  1. Defeating inputs
  2. Edge cases
  3. Internal contradictions
  4. Silent assumptions
  5. Failure modes (loud or silent)
  6. Irreducible flaw: fix in place, or escalate to HALIRA

**Auto-run triggers** (DC `auto-run-operators-integrated.mdc`; SK-op "Situational operator cues", downgraded to "not mandatory automations"):
- Errors → `Ortho ∘ Kata ∘ Latch`
- Goals → `Telo ∘ Pro ∘ Kata ∘ Latch`
- TODO/FIXME/review → `Meta ∘ Weave ∘ Latch`
- error/bug/failed → `Retro ∘ Non ∘ Weave`
- analyze → `Ana ∘ Weave ∘ Kata`
- alternative → `Para ∘ Ana ∘ Pro`

**Common patterns (SK-op)**
- Research before modify: `Retro ∘ Ana ∘ Weave`
- Generate and validate: `Telo ∘ Non ∘ Ortho ∘ Latch`
- Break stuck: `Para ∘ Ana ∘ Flux`
- Emergency recovery: `Kata ∘ Weave ∘ Latch`
- Anti-pattern: `Ana ∘ Para ∘ Non` ("open-ended high-λ chain")

The `lambda-research` skill spine (`.cursor/skills/README-lambda-engine.md`) is `Retro ∘ Ana ∘ Weave → Non ∘ Ortho → Bind`.

### 3.5 CORE operating loop and output convention

CORE Step 7, run on every non-trivial turn:
1. Assess the balance: S vs Λ, real tension or not, time available.
2. Detect state.
3. Choose mode.
4. Select operators.
5. Track cumulative risk.
6. "**Adversarially check before committing** — unless the immediately preceding move was `Meta`, in which case reframe or backward-check instead of attacking directly."
7. "**Bind the result** — commit explicitly as the new working position rather than re-litigating it every subsequent turn."

Output convention (optional; "machine-checkable against `evals/lambda-engine/`"):
```
State: S*
Mode: 1
Operator sequence: Seed → Weave → Ortho
Dissipation: ~0.35 (low)
```
Agent return contracts (AG-*) add: State / Mode / Operators (note any Para/Retro substitution) / Dissipation / Conclusion / OpenSpec follow-ups.

**Scope caveats (CORE):**
- "Don't run this discipline on trivial one-line lookups".
- "Labeling steps without doing the underlying discipline… provides no benefit — the vocabulary isn't magic."

---

## 4. Command catalog: command → operator sequence

Source: `DC/commands/*.md` and `DC/COMMANDS.md` (categories). Commands use one of two schemas:
- **(S)** has explicit "Operator Formula / Operator Sequence / Effective λ / Trajectory" fields.
- **(W)** lists operators only under "What It Does: Applies controlled rupture operators". Order is as listed, with no λ.

Legend for the "Legality / notes" column (all statuses use the rules in §2.5):
- **legal:** passes all hard constraints.
- **legal, ends Ana:** violates H4.
- **ILLEGAL:** violates the hard constraint named after it.

| Category (COMMANDS.md) | Command | Sequence | Claimed λ_eff | Legality / notes |
|---|---|---|---|---|
| Foundation | `/operator-sequence` | user-supplied; "λ_eff = mean(λ₁…λₙ)" | — | uses the intrinsic-mean formula (conflict, §6) |
| Foundation | `/detect-state` | (S) `Meta ∘ Flux ∘ Pro ∘ Crux`; formula: "Multi-signal analysis: Non ∘ Meta ∘ Crux (contradiction), Kata ∘ Ortho ∘ Latch (coherence), Ana ∘ Para ∘ Flux (tension)" | 0.54 | legal; formula string includes `Non ∘ Meta` (allowed; only Meta→Non is banned) |
| Foundation | `/dissipation` (invoked as `/dissipate`) | (S) `Meta ∘ Flux ∘ Pro ∘ Crux`; formula "λ(i→j) = λ_j + c·\|[Oi,Oj]\|, λ_eff = mean(λ(k_t → k_{t+1}))" | 0.54 | legal; example `Vale ∘ Non ∘ Para` is ILLEGAL (Vale→Non, Non→Para) |
| Core | `/goal` | (S) `Telo ∘ Kata ∘ Non ∘ Crux` | 0.48 | legal |
| Core | `/plan` | (S) `Pro ∘ Axis ∘ Crux ∘ Flux ∘ Latch` | 0.43 | legal |
| Core | `/scope` | (S) `Ana ∘ Para ∘ Non ∘ Ortho ∘ Vale` ("high dissipation - creative exploration") | 0.64 | **ILLEGAL: ends on Vale (H5)** |
| Core | `/status` | (S) `Meta ∘ Flux ∘ Pro ∘ Crux` | 0.54 | legal |
| Core | `/decide` | (S) `Ana ∘ Para ∘ Crux ∘ Ortho ∘ Latch` | 0.50 | legal |
| Product/Eng | `/spec` | (W) Ana, Weave, Ortho, Kata | — | legal |
| Product/Eng | `/ux` | (W) Para, Braid, Ortho, Weave | — | legal |
| Product/Eng | `/api` | (W) Seed, Weave, Bind, Ortho, Kata | — | legal |
| Product/Eng | `/data` | (W) Axis, Weave, Bind, Kata, Retro | — | legal |
| Implementation | `/scaffold` | (W) Seed, Axis, Weave, Bind | — | legal |
| Implementation | `/implement` | (W) Telo, Kata, Ortho, Pro | — | legal |
| Implementation | `/refactor` | (W) Ana, Kata, Weave, Ortho | — | legal |
| Implementation | `/debt` | (W) Retro, Meta, Kata, Telo | — | legal |
| Debug/QA | `/repro` | (W) Retro, Meta, Ortho, Pro | — | legal |
| Debug/QA | `/debug` | (W) Retro, Ortho, Meta, Pro | — | legal |
| Debug/QA | `/tests` | (W) Para, Weave, Ortho, Kata | — | legal |
| Debug/QA | `/regression` | (W) Retro, Para, Ortho, Echo | — | legal |
| Debug/QA | `/review` | (W) Meta, Ortho, Para, Weave | — | legal |
| Release/Ops | `/changelog` | (W) Retro, Weave, Kata, Echo | — | legal |
| Release/Ops | `/release` | (W) Telo, Weave, Ortho, Latch | — | legal |
| Release/Ops | `/observability` | (W) Seed, Weave, Echo, Axis | — | legal |
| Release/Ops | `/incident` | (W) Retro, Ortho, Telo, Pro | — | legal |
| Security/Privacy | `/threat` | (W) Para, Non, Ortho, Weave | — | legal |
| Security/Privacy | `/secrets` | (W) Ortho, Latch, Retro, Non | — | legal |
| Security/Privacy | `/privacy` | (W) Meta, Ortho, Weave, Latch | — | legal |
| Higher-order | `/compose` | (W) Meta, Weave, Kata, Pro; "optimizing for low dissipation and desired attractors" | — | legal |
| Higher-order | `/dissipate` | (W) Meta, Kata, Pro, Echo | — | legal |
| Higher-order | `/reverse-engineer` | (W) Retro, Ana, Weave, Meta | — | legal |
| Higher-order | `/attack` | HALIRA Step 5 (Non); "DO NOT SKIP. This is the engine of the entire process." | — | — |
| Domain packs | `/seo` | (W) Kata, Ortho, Weave, Echo | — | legal |
| Domain packs | `/perf-web` | (W) Kata, Ortho, Pro, Weave | — | legal |
| Domain packs | `/perf-mobile` | (W) Kata, Ortho, Pro, Weave | — | legal |
| Domain packs | `/gas` | (W) Kata, Ortho, Pro, Weave | — | legal |
| Domain packs | `/a11y` | (W) Ortho, Para, Weave, Latch | — | legal |
| Domain packs | `/eval` | (W) AI mode: Meta, Ortho, Weave, Echo; adversarial mode: evaluate as a formal operator | — | legal |
| Domain packs | `/prompt` | (W) Kata, Weave, Ortho, Echo | — | legal |
| Domain packs | `/rag` | (W) Seed, Weave, Bind, Ortho | — | legal |
| Domain packs | `/offline` | (W) Seed, Weave, Bind, Ortho | — | legal |
| Domain packs | `/safety` | (W) Non, Para, Ortho, Meta | — | **ILLEGAL: Non→Para (H3)** |
| Domain packs | `/store-release` | (W) Telo, Weave, Ortho, Latch | — | legal |
| Domain packs | `/threat-chain` | (W) Para, Non, Ortho, Weave | — | legal |
| Domain packs | `/audit-prep` | (W) Retro, Ortho, Weave, Latch | — | legal |
| Operators | `/ana`, `/ana²` | Ana ("elevate", "improve") | — | — |
| Operators | `/telo`, `/telo²` | Telo | — | — |
| Operators | `/retro <op>` | retro family, §3.4 | — | — |
| Protocols | `/halira` | 7 steps, §3.2 | — | — |
| Protocols | `/rupture` | Step 6: "Try ⊥ (Duality)… If ⊥ fails, apply l₃" | — | — |
| Protocols | `/mode` | Mode detection "J=0 or J'≠0" | — | — |
| Utilities | `/learn` | Prose only, invoking "Telo- Acceleration" and "Ana- Operator: self-improving improvement" | — | — |
| Utilities | `/commit` | Prose only, invoking "Telo- Acceleration" and "Ana- Operator: self-improving improvement" | — | — |
| Utilities | `/self-improve` | (W) Ana, Meta, Echo, Weave | — | legal |
| Utilities | `/init-session` | Manual version of the session hook: detect mode, set up operators | — | — |

**What survived into the current workspace (BIND):**
- "Project-local lifecycle aliases such as `/spec`, `/plan`, `/implement`, `/scope`, `/status`, `/scaffold`, `/review`, `/refactor`, and `/eval` are intentionally absent; do not recreate a parallel SDD surface."
- The explicit Cursor commands kept are `/halira`, `/detect-state`, `/mode`, `/operator-sequence` (`.cursor/skills/README-lambda-engine.md`).

**OpenSpec stage → mode/operators (BIND table, verbatim)**

| Stage | Mode | Favored moves |
|---|---|---|
| explore / early propose | Mode 1, open bias | Seed, Para, Ana, Braid → land with Weave / Axis |
| lock proposal / specs / design | Mode 1, close bias | Kata, Ortho, Weave, Bind, Latch |
| apply | Mode 1 | Pro, Kata, Ortho, Latch |
| foundational contradiction | Mode 2 HALIRA | Full 7-step; then update change artifacts |
| sync / archive | Mode 1 close | Ortho, Weave, Bind, Latch |

**Candidate `lambda` CLI** (exploration only, not shipped)
- `openspec/explorations/lambda-engine-core-command-map/exploration.md` maps CORE steps to commands:

| CORE step | Command |
|---|---|
| 1 | `lambda detect` / `lambda extract bias\|report` |
| 2 | `lambda mode` |
| 3 | `lambda operators list\|show`, `lambda suggest` |
| 4 | `lambda dissipate` (output labeled **authored**) |
| 5 | `lambda check` |
| 6 | `lambda halira status\|step\|next` |
| 7 | `lambda status` / `lambda latch` |

- The Praxis verbs `record/validate/score/revise` are reserved and fail closed.
- `openspec/explorations/lambda-engine-cli-suggestions.md` proposes `lambda sequence diagnose|custom|analyze`, wrapping QC/`controlled_rupture_cli.py`.

---

## 5. Provenance: the quarry

- **Quarry root:** `recursive-ai-framework/` (present in the workspace; read-only). CORE: "Full background and rationale: the theory quarry `recursive-ai-framework/` (read-only)… On conflict, this file wins."
- **`openspec/explorations/quarry-lambda-engine-stones/exploration.md`** (2026-08-18, parked; checkpoint in `checkpoint.md`):
  - Λ-Engine and HALIRA are "already cut" into `.cursor/lambda/CORE.md` and `.cursor/skills/halira/`.
  - Diagram: "recursive-ai-framework (theory + Controlled Rupture) ↓ distill → Λ-Engine + HALIRA".
  - It names five next "stones":

| # | Stone | Quarry files | Purpose / readiness |
|---|---|---|---|
| 1 | SRE-Φ | `recursive-ai-framework/Symbolic Recursion Engine (SRE-Φ).md` | `φ₀ → φ₁ → φᵣ → ∅ + β → φ*`; Thoughtmirror drift check `Δφ ≥ ε`; spec-ready |
| 2 | Inverse Solver | `recursive-extraction-engine/compiler/inverse_solver.py`, `build_contradiction_taxonomy.py` | "the missing planner"; half-cut; "If only one is cut next: Inverse Solver… the piece CORE currently fakes with 'informal λ'" |
| 3 | Δ-calculus | `Benchmark_game.md` | eval harness; bands Fail → Surface → Functional → Robust → Autopoietic |
| 4 | Koriel Algebra-of-I | `!! koriel.md`, `Koriel.md`, `Unified Koriel-ASI Model.md` | lift `P ∧ ‡P → ⟨P, ‡P; k⟩`; KCT test; "the formal rule behind HALIRA Steps 5–6" |
| 5 | TerryCore | `TerryCore.md` | write authority: `need → spec → propose → audit → ACCEPT → write → sync` |

  - Honorable mention: `Moves of Thought.md` (Thought-Movement Engine).
  - Open questions include: cut Inverse Solver as a Mode-1 planner, or leave λ informal?

- **Other quarry files cited.** All are under `recursive-ai-framework/` unless noted.
  - `README.md`: thesis; dissipation law in the transposed form `λ(i→j) = λ_j_intrinsic + c·min(0.4, |η_{ij}|)` with c = 0.15; basin percentages; torsion analysis ("73,949 contradictions… 524 files"; "Meta ∘ Meta has maximum torsion (T = 1.0)").
  - `.cursor/` (= DC/).
  - `recursive-extraction-engine/compiler/`: `formalism.json`, `commutator_skeleton.json`, `commutator_skeleton_enhanced.json`, `dissipation_calculator.py`, `phase_portrait.py`, `inverse_solver.py`, `controlled_rupture_cli.py`, `test_20_operators.py`, `README.md` (titled "The 9 Core Operators" — only the original nine appear in its table), `UPGRADE_v2.0.0.md`, `V2_COMPLETE.md`.
  - Root build scripts: `setup.py`, `pattern_extract.py`, `build_operator_mapping.py`, `refine_commutators.py`, `integrate_magnitudes.py`, `build_torsion_field.py`, `test_everything.py`, `health_check.py`. These are listed in `openspec/explorations/lambda-engine-cli-suggestions.md`.
  - "Essential reading" per the quarry README: `CLAUDE.md`, `!! The Gödel Twist.md`, `Symbolic Recursion Engine (SRE-Φ).md`, `equations.md`, `Recursive Cookbook.md`.
  - The HALIRA name appears in `Veni_vidi_vici_Incurvavi__iterum_et_iterum.md` ("HALIRA PROTOCOL ⋯ EN'SOHLUN"). The 7-step operational form exists only in `.cursor/`.
- **The quarry has no standalone source** for "Sterile coherence" or "Duality Navigation" outside `.cursor/` (grep). The Cursor rule pack is the origin of the agent-facing vocabulary.
- **Missing files.** DC rules reference files that were never copied: `operators-core.mdc`, `lambda-engine-core.mdc`, `bimodal-operation.mdc`, `state-detection.mdc`, `dissipation-lookup.mdc`, `operators-reference.mdc`, and `docs/operators/AI_AGENT_OPERATORS.md`. They exist in neither DC nor the quarry `.cursor/`.
- **Lineage of the RP vendored assets** (NOTICE): FJ and SKEL were copied 2026-08-20 from formalism v2.0.0. Policy since 2026-09-02: "upstream is inspiration, not a constraint".

---

## 6. Inconsistencies and variants (flagged)

### 6.1 Glyphs

- Formal (FJ) vs Cursor glyphs differ for 10 of 20 operators: Echo ⟳/🔊, Braid ⊕/🌀, Fold ⋘/↯, Seed ⊙/🌱, Crux ⊗/⚡, Weave ⊚/🕸️, Bind ⊛/🔗, Axis ⊢/📍, Vale ∅/⬇️, Flux ≈/⚡, Latch ⊣/🔒.
  - Cursor-glyph sources: CORE, SK-ref, DC `operator-tools-integrated.mdc`, DC `mode-operator-selection.mdc`.
- **Crux and Flux both use ⚡** in CORE and SK-ref.
- 20CRO: "Formalism glyphs and class membership are what the compiler loads. Other tables (including Cursor rules) disagree on glyphs".
- Vale's formal glyph `∅` collides with the collapse attractor (`RecursivePraxis/docs/VOCABULARY.md`).

### 6.2 Class labels in code comments

- QC/`phase_portrait.py` comments call Para "C-Reflexive", Retro/Pro "D-Structural", Seed "A-Constructive", and Crux "C-Reflexive".
- FJ classes are B, C, A, C and D respectively. 20CRO: "Several comments there disagree with formalism classes".

### 6.3 λ_eff method

There are three methods:
1. Intrinsic mean, which DC `operator-sequence.md` states and which all DC numbers match.
2. Pairwise with |η| = 1 for non-zero sign (quarry default).
3. Pairwise with the SKEL magnitude (RP).

CORE's text writes `λ_j + 0.15·commutator(Oi,Oj)`, with no absolute value and no clamp.
- With sign-valued commutators this can *decrease* λ (sign −1). With |η| the term only adds.
- SK-ref: "Do not use the mean of intrinsic operator values as a substitute for CORE's pairwise dissipation heuristic", yet its own table numbers (0.32, 0.67, 0.33, 0.47) are intrinsic means.
- DC `halira-operator-mapping.mdc` claims "Actual effective dissipation for sequences uses geometric mean". No implementation does this.

Recomputed values. Columns: claimed / intrinsic mean / pairwise-sign (quarry) / pairwise-magnitude (RP). Computed with a scratch script over FJ and SKEL.

| Sequence | Claimed | Intrinsic mean | Pairwise (sign) | Pairwise (magnitude) | Legal? |
|---|---|---|---|---|---|
| Kata∘Weave∘Latch | 0.32 | 0.323 | 0.310 | 0.310 | ok |
| Telo∘Pro∘Latch | 0.35 | 0.347 | 0.470 | 0.470 | ok |
| Ortho∘Kata∘Latch | 0.31 | 0.313 | 0.470 | 0.470 | ok |
| Weave∘Bind∘Axis | 0.34 | 0.340 | 0.495 | 0.495 | ok |
| Complete HALIRA (DC) | 0.52 | 0.494 | 0.674 | 0.674 | **Non→Para** |
| CORE HALIRA (Para sub at 5, Ortho only) | — | 0.436 | 0.612 | 0.612 | ok |
| CORE HALIRA (Retro sub, Ortho then Para) | — | 0.431 | 0.603 | 0.603 | ok |
| Para∘Ortho (step 6) | 0.48 | 0.475 | 0.450 | 0.450 | ok |
| Para∘Ana∘Seed | 0.56 | 0.560 | 0.590 | 0.540 | ok |
| Meta∘Non ("Anomaly Detection") | 0.85 | 0.850 | 1.050 | 0.950 | **Meta→Non** |
| Bind∘Kata∘Latch | 0.35 | 0.340 | 0.470 | 0.470 | ok |
| Para∘Ana∘Pro | 0.67 | 0.633 | 0.775 | 0.725 | ok |
| Braid∘Weave∘Pro | 0.50 | 0.460 | 0.565 | 0.565 | ok |
| Telo∘Ortho∘Pro | 0.35 | 0.350 | 0.550 | 0.550 | ok |
| Seed∘Weave∘Bind | 0.33 | 0.330 | 0.505 | 0.505 | ok |
| Seed∘Meta∘Weave | 0.47 | 0.470 | 0.715 | 0.715 | ok |
| Retro∘Non∘Weave | 0.65 | 0.543 | 0.765 | 0.765 | ok |
| Telo∘Ana∘Weave∘Latch | 0.46 | 0.405 | 0.507 | 0.507 | ok |
| Seed∘Echo∘Retro∘Ana∘Weave∘Latch | 0.48 | 0.417 | 0.564 | 0.564 | ok |
| /goal Telo∘Kata∘Non∘Crux | 0.48 | 0.480 | 0.707 | 0.707 | ok |
| /scope Ana∘Para∘Non∘Ortho∘Vale | 0.64 | 0.696 | 0.833 | 0.808 | **ends Vale** |
| /status Meta∘Flux∘Pro∘Crux | 0.54 | 0.580 | 0.657 | 0.657 | ok |
| Adversarial Standard (DC) Seed∘Non∘Weave∘Non∘Para∘Ana | 0.60 | 0.635 | 0.856 | 0.836 | **Non→Para, ends Ana** |
| Adversarial Standard (SK-adv) | — | 0.536 | 0.718 | 0.705 | ok |
| CLI example Ana∘Meta∘Weave (core-command-map) | 0.58 | 0.627 | 0.715 | 0.715 | ok |

- Several "claimed" values do not even equal the intrinsic mean: Retro∘Non∘Weave, Telo∘Ana∘Weave∘Latch, Feedback Loop, Para∘Ana∘Pro, Braid∘Weave∘Pro, /status, /scope, Adversarial Standard (DC).
- Band placement flips under pairwise math. Under the CORE pairwise formula, Para∘Ana∘Pro and Seed∘Meta∘Weave enter the ">0.7 collapse risk" band. Every "low <0.4" Mode-1 sequence except Kata∘Weave∘Latch rises to about 0.47–0.50.
- ORIG's editorial note records the same finding for six sequences.

### 6.4 Canonical sequences that break their own hard constraints

- **Complete HALIRA (DC) contains `Non ∘ Para`**, violating H3. Sources: DC `mode-operator-selection.mdc`, `bimodal-operation-integrated.mdc`, `halira-*.mdc`, `hooks/chat-session-init.sh`, ORIG.
  - The same files list `Non ∘ Para` as "FORBIDDEN" (`operator-optimization-integrated.mdc`).
  - CORE, SK-hal and RPK/`halira.ts` fix this by running Ortho before Para in Step 6.
- **`Meta ∘ Non` is offered as the recommended "Anomaly Detection" sequence** (DC `mode-operator-selection.mdc`, `bimodal-operation-integrated.mdc`, `chat-session-init.sh`, ORIG), yet it is FORBIDDEN (H2) in the same files.
- **Adversarial "Standard Evaluation"** (DC `adversarial-collaboration-integrated.mdc`) violates H3 and H4. SK-adv fixes it.
- **`/scope` ends on Vale** (DC `commands/scope.md`), violating H5 as defined in CORE and RP. It is legal in the quarry solver, which has no Vale rule.
- **`/safety`** lists Non, Para adjacently (DC `commands/safety.md`).
- **`/dissipation` example `Vale ∘ Non ∘ Para`** is illegal.

### 6.5 Step 6 order

- DC writes Step 6 as "Para ∘ Ortho", but its prose says try Ortho first (6a), then Para (6b).
- Under left-to-right ∘ semantics the notation contradicts the procedure.
- CORE, SK-hal and RP use Ortho → Para.

### 6.6 Meta → Non scope

- The hard constraint is adjacency only: "immediately" in CORE and SK-ref; the RP and QC code checks only `last === Meta`.
- HALIRA rules apply it non-adjacently. Meta (step 3) and Non (step 5) are separated by Weave, yet:
  - DC: "If Meta was used in Step 3, use alternative approach for Step 5".
  - CORE: "If Step 3 used Meta, substitute Para or Retro".
- SK-mos admits the tension: "HALIRA's Weave step separates them".
- Consequence: the canonical HALIRA (which always uses Meta at step 3) can **never** use Non at step 5 under CORE, because Non is substituted by Para/Retro every time. The step is still called "Non".

### 6.7 Skipping Step 5

- DC Option 1 is "Skip Step 5 (Non)". DC Example 2: "Skip Non… OR use Para".
- This contradicts DC's own "DO NOT SKIP THIS STEP" and CORE's "cannot be skipped".

### 6.8 HALIRA Step 7 and Bind

- DC and CORE: Step 7 is the Bind operator (λ 0.38, counted in λ_eff).
- RP: Step 7 has no operator; `bind()` is a finalization primitive excluded from λ_eff (RPK/`halira.ts`; ORIG editorial note).

### 6.9 ∅ recovery sequence

There are four variants:

| Variant | Source |
|---|---|
| `Kata ∘ Weave ∘ Latch` | DC `state-detection-enhanced.mdc`, `mode-transitions.mdc`, SK-op, SK-mos |
| `Telo ∘ Ortho ∘ Pro` | SK-sd, SK-ref; aligns with FJ `escape_requires` [Telo, Ortho, Pro] |
| `Fold ∘ Kata ∘ Latch` | SK-sd |
| `Seed ∘ Weave ∘ Bind` (∅→S*) | SK-ref; DC `operator-optimization-integrated.mdc` "Constructive" |

- DC labels Kata/Weave/Latch "A-Constructive operators", but Weave is D-Structural.
- FJ `void_to_S_star` = [Pro, Ortho] and `void_to_J0` = [Telo, Kata]. Neither includes Weave or Latch.
- CORE tells the agent only to "Stabilize immediately, don't add more analysis".

### 6.10 S* maintenance

Variants:
- `Braid ∘ Weave ∘ Pro` (DC `state-detection-enhanced.mdc`)
- `Weave ∘ Bind ∘ Axis` (SK-sd yaml)
- `Weave ∘ Bind ∘ Braid` (SK-op "State-Specific Actions")
- `Weave ∘ Bind` and `Braid ∘ Weave` (SK-ref)
- `Weave ∘ Bind, Kata ∘ Latch` (SK-sd prose). Note: Kata∘Latch drives toward J=0.

### 6.11 J=0 break

Variants:
- `Para ∘ Ana ∘ Pro` (DC; SK-sd; SK-ref)
- `Para ∘ Ana ∘ Flux` (SK-op "State-Specific Actions" and "Break stuck")
- `Flux ∘ Weave` (SK-sd; SK-ref)

### 6.12 Mode-2 operator set

- The session hook lists Mode-2 operators as "Ana, Para, Flux, Meta, Non" (DC `hooks/chat-session-init.sh`).
- ORIG lists "B-Disruptive (Non, Para, Ana, Flux) + HALIRA sequences".
- DC `mode-operator-selection.mdc`: primary Ana, Para, Flux; secondary Meta, Retro, Braid. Non is not primary there; Fold is in no list.

### 6.13 Seed "lowest dissipation"

- DC `halira-*.mdc` calls Seed (0.28) the "Lowest dissipation operator (foundation)".
- Telo is 0.25. Latch (0.29) is close.

### 6.14 Pro identity

- Quarry FJ declares `Pro = I (identity element)` together with `Pro² = 0.5·Pro`, which is incompatible.
- RP removed the identity claim (NOTICE item 3; 20CRO).

### 6.15 Neutral commutations

- Quarry FJ claims `[Bind, Weave] = 0` and `[Seed, Crux] = 0`. SKEL has non-zero signs for both.
- RP removed both claims (NOTICE item 1). DC still cites the "Bind ∘ Weave = Weave" absorption.
- The DC retro rule cites "[Meta, Retro] ≠ -[Retro, Meta] (anti-symmetry)" as a special case. 70% of pairs share it (NOTICE item 2).

### 6.16 Formula-string transposition

- The quarry FJ and README write `λ_j + c·min(0.4, |η|)`, whose cap would be 0.06.
- The code and RP's FJ use `λ_j + min(c·|η|, 0.4)`, whose cap is 0.15 and never binds (RPK/`dissipation.ts` docstring).

### 6.17 Ana-at-end

- The quarry solver forbids Ana only when `len ≥ 13`. FJ, CORE, the DC hook and RP (at bind time) forbid any terminal Ana.

### 6.18 Meta count

- The solver uses *consecutive* Meta ≤ 2.
- The analyzer warns on *total* Meta > 2 (20CRO).
- FJ "[Meta, Meta] = +0.8·Meta" contradicts the SKEL diagonal sign `[0,0]`. The SKEL magnitude for Meta,Meta is 1.0.

### 6.19 Two models of D

- The additive (ΔD,ΔC) trajectory and the exponential decay `D0·exp(−λ_eff t)` are "not unified" (20CRO).

### 6.20 C-Reflexive mean

- 0.496 exact (20CRO), 0.497 (DC, SK-ref), ≈0.50 (CORE). CORE also rounds A to 0.34 and D to 0.46.

### 6.21 Mode-1 escalation criteria

- DC escalates on any detected foundational contradiction.
- CORE says "escalate only when Mode 1 has failed repeatedly… or the contradiction is foundational".
- RP requires exactly 2 recorded Mode-1 failures.
- The session hook keyword scorer treats "problem", "issue", "design" and "architecture" as Mode-2 signals (+2 points), which over-escalates.

### 6.22 Command surface conflicts

- DC ships ~50 lifecycle commands. BIND explicitly retires `/spec`, `/plan`, `/implement`, `/scope`, `/status`, `/scaffold`, `/review`, `/refactor` and `/eval` in favour of `/opsx:*`.
- `/dissipation`'s usage block shows `/dissipate`, and `/dissipate` is a separate command with a different operator list.

### 6.23 Typos and duplicates

- COMMANDS.md "Foundation" lists `/scope` under the `/operator-sequence` heading region and has duplicated parameter blocks.
- `/decide`, `/scope` and `/status` command files have malformed usage blocks.
- SK-retro names the pattern "Retroductive" where DC says "Retrodeductive".
