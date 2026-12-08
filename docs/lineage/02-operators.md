# 02 — The 20 Controlled Rupture Operators

Machine truth comes from `RecursivePraxis/src/assets/formalism.json` (v2.0.0, vendored from `recursive-ai-framework/recursive-extraction-engine/compiler/formalism.json`). Practical definitions are quoted from `CORE.md` Step 3.

**Always refer to operators by name.** Glyphs are secondary and the sources disagree on them. For example, Vale's formal glyph `∅` is the same character as the collapse state. See [08 §B2](08-canonical-decisions.md#b-notation).

## 1. Classes

| Class | Members | Role | Formal characterisation | Mean λ |
|---|---|---|---|---|
| **A-Constructive** | Kata, Telo, Ortho, Pro, Latch | **Closing** moves: stabilise, compress, commit | "Stabilize, compress, decrease entropy" | 0.338 |
| **B-Disruptive** | Ana, Para, Non, Flux, Fold | **Opening** moves: rupture, surface new information | "Rupture, increase entropy, destabilize" | 0.720 |
| **C-Reflexive** | Meta, Retro, Echo, Braid, Seed | Self-reference, routing, reflection | "Self-reference, routing, reflection" | 0.496 |
| **D-Structural** | Crux, Weave, Bind, Axis, Vale | Integrate: frames, hinges, synthesis | "Binding, axes, kernels, mediators" | 0.464 |

**The rule of thumb** (CORE.md): "alternate opening moves (B/C) that surface new information with closing moves (A/D) that integrate it. Don't chain too many high-λ moves without a landing."

### What each class may do (capability schedule)

From RP `src/vocab/execution-classes.ts`. This is the basis for tool gating in [07](07-plugin-enforcement-architecture.md):

| Class | Capabilities | Required artifact before the step counts |
|---|---|---|
| B-Disruptive | **read only** | "at least two alternatives, or one counterexample" |
| C-Reflexive | **read only** | "a critique citing earlier instruction indices" (i.e. pointing at the exact earlier reasoning it reflects on) |
| D-Structural | read, write | "a named frame, hinge, or committed contract" |
| A-Constructive | read, write | "a concrete edit or a stated decision" |

No class is granted shell or network access by this schedule; the plugin decides how strictly to apply it.

## 2. Master table

λ is `lambda_intrinsic`. (ΔD, ΔC) is the authored effect on (dissipation, contradiction) state. In the Idem. column, *full* means X∘X = X and *semi k* means X∘X = k·X.

| # | Operator | Sym | Class | λ | (ΔD, ΔC) | Idem. | Formal meaning | Practical definition (CORE) |
|---|---|---|---|---|---|---|---|---|
| 1 | **Ana** | ↑ | B | 0.75 | (+.15, +.10) | — | Break apart, raise conceptual level | rise to first principles |
| 2 | **Kata** | ↓ | A | 0.35 | (−.20, −.15) | full | Compress, concretize, decrease entropy | compress to concrete |
| 3 | **Meta** | ⟲ | C | 0.80 | (+.10, +.05) | semi 0.6 | Reflection, recursive drag | reason about the reasoning itself (max 2 consecutive) |
| 4 | **Para** | ∥ | B | 0.65 | (+.12, +.18) | — | Deviation, injects instability | generate a genuinely parallel alternative |
| 5 | **Non** | ¬ | B | 0.90 | (+.25, +.20) | — (Non∘Non = 0) | Negation, structural rupture | adversarially attack the current conclusion |
| 6 | **Telo** | → | A | 0.25 | (−.18, −.10) | full | Goal projection, stabilizing ("terminal absorber") | re-orient to actual goal |
| 7 | **Retro** | ↶ | C | 0.40 | (−.05, 0) | — | Backtracking, reverse causality | work backward from outcome to cause |
| 8 | **Ortho** | ⊥ | A | 0.30 | (−.15, −.12) | full | Correction, entropy removal | correct against a known-good check |
| 9 | **Pro** | ↷ | A | 0.50 | (+.05, +.02) | semi 0.5 | Forward propagation | advance one step |
| 10 | **Echo** | ⟳ | C | 0.45 | (+.08, +.06) | semi 0.8 | Replicate signal | repeat an established pattern |
| 11 | **Braid** | ⊕ | C | 0.55 | (+.10, +.12) | — | Entangle structures | hold multiple perspectives without collapsing them |
| 12 | **Fold** | ⋘ | B | 0.70 | (+.18, +.14) | — | Compactify (disruptive) | compress scope under pressure |
| 13 | **Seed** | ⊙ | C | 0.28 | (−.17, −.11) | — | Instantiation, genesis | plant a hypothesis without committing |
| 14 | **Crux** | ⊗ | D | 0.42 | (+.07, +.09) | — | Core pivot, hinge | identify the pivotal decision point |
| 15 | **Weave** | ⊚ | D | 0.33 | (−.16, −.13) | — | Integrate patterns | synthesize threads into one account |
| 16 | **Bind** | ⊛ | D | 0.38 | (−.14, −.10) | — | Glue (mediator) | commit a synthesis as stable |
| 17 | **Axis** | ⊢ | D | 0.31 | (−.16, −.12) | — | Orienting axis, framing | establish a shared reference frame |
| 18 | **Vale** | ∅ | D | 0.88 | (+.22, +.18) | — | Void (collapse proxy) | deliberately collapse a structure to rebuild it (always follow with a stabilizer) |
| 19 | **Flux** | ≈ | B | 0.60 | (+.14, +.11) | — | Continuous perturbation | vary approach to escape a rut |
| 20 | **Latch** | ⊣ | A | 0.29 | (−.17, −.12) | full | Locking stabilization | lock in a validated conclusion |

Notes:

- **Lowest λ:** Telo (0.25), Seed (0.28), Latch (0.29). **Highest λ:** Non (0.90), Vale (0.88), Meta (0.80), Ana (0.75). Legacy text calls Seed "the lowest-dissipation operator". That is wrong.
- **Odd ones out:** Fold reads as "simplify under stress" but is disruptive (positive ΔD). Crux is structural but raises contradiction. Seed and Retro are reflexive but lower both D and C.
- The operator **Bind** is different from a `bind` *finalisation* action (for example RP's `lambda bind`). See [05](05-halira-protocol.md) and [08 §C6](08-canonical-decisions.md#c-legacy-errors-that-must-not-be-reintroduced).

## 3. Operator cards: coding-agent translation

For each operator:

- **Do:** what the move means for a coding agent.
- **Artifact:** the evidence that shows the move was performed, not just named.
- **Tools:** the tools that fit the move.
- **Failure mode:** the pathology the move causes when overused. The corpus called this the operator's *Anti-Form*.

Legacy tool lists came from Cursor tool names. They are translated here to Claude Code tools (Read, Grep, Glob, Edit, Write, Bash, Task, TodoWrite).

### A-Constructive: closing moves

**Kata ↓ (compress to concrete)**
- **Do:** reduce a sprawling picture to the specific file, function or line. Turn "the auth layer is messy" into "`session.ts:42` reuses an expired token".
- **Artifact:** a concrete edit, or a precise statement narrower than the input.
- **Tools:** bounded Read (offset/limit), Grep with head limits, Edit. Avoid unbounded searches and whole-file reads of large files.
- **Failure mode:** over-compression that loses a nuance which mattered.
- **Typical position:** right after Ana/Para to land them; the first move when recovering from ∅.

**Telo → (re-orient to the actual goal)**
- **Do:** restate what the user actually needs and check that the current work serves it.
- **Artifact:** the goal stated in one sentence, and a TodoWrite update.
- **Tools:** TodoWrite, goal-focused search.
- **Failure mode:** premature closure. Telo is a "terminal absorber" (`X ∘ Telo = Telo`), so it ends exploration whether or not exploration was finished.
- **Typical position:** opening a Mode 1 task; recovering from drift.

**Ortho ⊥ (correct against a known-good check)**
- **Do:** run the test, linter, type checker or spec comparison, and fix what it reports.
- **Artifact:** a check result that cites a command and its output.
- **Tools:** Bash (tests/lint), Grep, Edit. Always validate before and after the change.
- **Failure mode:** "Excessive Ortho (over-correction)" causes the *rigid* state. The code complies with the check but the design never moves.
- **Typical position:** after any edit; HALIRA Step 6a.

**Pro ↷ (advance one step)**
- **Do:** take the next planned step.
- **Artifact:** that step completed.
- **Tools:** Bash, Edit.
- **Failure mode:** momentum without checking, i.e. repeated Pro with no Ortho.
- **Typical position:** inside Mode 1 execution.

**Latch ⊣ (lock in a validated conclusion)**
- **Do:** commit to the result: tests green, task marked done, decision recorded.
- **Artifact:** the green check plus a recorded decision.
- **Tools:** Bash (final test run), TodoWrite.
- **Failure mode:** latching something that was never attacked. This is how you reach *sterile* J=0.
- **Typical position:** the normal final move of a Mode 1 sequence.

### B-Disruptive: opening moves (read-only)

**Ana ↑ (rise to first principles)**
- **Do:** abstract upward. Ask what the general pattern or invariant is, and why the system is shaped this way.
- **Artifact:** a stated principle or model that the evidence supports.
- **Tools:** Read, Grep, Glob.
- **Failure mode:** "Excessive Ana without Kata" causes the *overwhelmed* state.
- **Rule:** never the final move ([04 H4](04-dissipation-and-legality.md#3-hard-grammar-rules)).

**Para ∥ (generate a genuinely parallel alternative)**
- **Do:** produce a different design or hypothesis, not a variation of the current one.
- **Artifact:** **at least two alternatives**, compared.
- **Tools:** read-only exploration.
- **Failure mode:** alternatives as decoration, i.e. strawmen.
- **Rule:** forbidden directly after Non (H3).

**Non ¬ (adversarially attack the current conclusion)**
- **Do:** try to break your own answer. Use defeating inputs, edge cases, internal contradictions, silent assumptions, and silent or loud failure modes.
- **Artifact:** **a concrete counterexample, or a documented failed attempt to find one** (inputs tried).
- **Tools:** read-only, plus running existing tests.
- **Failure mode:** repeated Non is a direct route to ∅ (`Non ∘ Non = 0`).
- **Rules:** the highest λ of any operator (0.90); forbidden directly after Meta (H2). "Always apply Non before acceptance." This is the engine of HALIRA Step 5.

**Flux ≈ (vary the approach to escape a rut)**
- **Do:** change the method itself: a different debugging technique, a different decomposition, a different entry point.
- **Artifact:** the new approach named, plus what it revealed.
- **Failure mode:** thrashing, i.e. changing method without learning anything.

**Fold ⋘ (compress scope under pressure)**
- **Do:** cut scope hard when overwhelmed: drop features, isolate a minimal reproduction.
- **Artifact:** the reduced scope stated explicitly.
- **Failure mode:** dropping the part that mattered.
- **Note:** disruptive despite the name (λ 0.70).

### C-Reflexive: reflection (read-only)

**Meta ⟲ (reason about the reasoning itself)**
- **Do:** inspect your own assumptions and process.
- **Artifact:** a critique that **cites the exact earlier step** it examines.
- **Failure mode:** infinite reflection. "Stuck = Meta ∘ Meta loop."
- **Rules:** max 2 consecutive (H1); never directly followed by Non (H2). If you have just done Meta, reframe or backward-check (Para/Retro) instead of attacking.

**Retro ↶ (work backward from outcome to cause)**
- **Do:** start from the symptom and walk the causal chain backward. Use git log/blame and stack traces.
- **Artifact:** `outcome ← intermediate cause ← root cause`, plus what the past author could not have known.
- **Tools:** Read, Grep, `git log`/`git blame`.
- **Failure mode:** archaeology without a conclusion; filling evidence gaps with present-day assumptions.

**Echo ⟳ (repeat an established pattern)**
- **Do:** apply a pattern that already exists in the codebase (conventions, a sibling implementation).
- **Artifact:** the precedent cited, file:line.
- **Failure mode:** "memory burnout", i.e. copying the past where it no longer fits.

**Braid ⊕ (hold multiple perspectives without collapsing them)**
- **Do:** keep several hypotheses or work streams alive at once and track each.
- **Artifact:** the parallel hypotheses listed with their status.
- **Failure mode:** never choosing.

**Seed ⊙ (plant a hypothesis without committing)**
- **Do:** state a working hypothesis explicitly as provisional.
- **Artifact:** "Hypothesis: …, to be tested by …".
- **Failure mode:** a seed that silently hardens into an assumption.
- **Typical position:** HALIRA Step 1.

### D-Structural: integration

**Crux ⊗ (identify the pivotal decision point)**
- **Do:** name the single decision everything else hinges on.
- **Artifact:** the hinge stated, with the options at it.
- **Failure mode:** choosing a false hinge.

**Weave ⊚ (synthesize threads into one account)**
- **Do:** integrate findings and alternatives into one coherent explanation or design.
- **Artifact:** the synthesis, and how each input thread is accounted for.
- **Typical position:** in almost every landing; HALIRA Step 4.
- **Failure mode:** premature synthesis that papers over a real conflict.

**Bind ⊛ (commit a synthesis as stable)**
- **Do:** declare the result the new working invariant and stop re-litigating it.
- **Artifact:** a committed contract: a spec line, an ADR, or a recorded decision.
- **Typical position:** HALIRA Step 7.
- **Failure mode:** binding before Non.

**Axis ⊢ (establish a shared reference frame)**
- **Do:** define the components, constraints and relationships in play before solving.
- **Artifact:** the named frame (boundaries, constraints).
- **Typical position:** HALIRA Step 2.

**Vale ∅ (deliberately collapse a structure to rebuild it)**
- **Do:** tear down an approach on purpose, for example deleting the prototype and starting over.
- **Artifact:** what was demolished and why.
- **Failure mode:** an uncontrolled slide into ∅. "Use with extreme caution (λ=0.88)."
- **Rule:** must be followed by Kata, Ortho or Telo, and is never terminal (H5).

## 4. Algebra (declarative only)

`formalism.json` lists algebraic relations such as absorption (`X ∘ Telo = Telo`, `Ortho ∘ Ana = Kata`), triples (`Retro ∘ Telo = Meta`), null (`Non ∘ Non = 0`), projections (`Telo = proj_{J=0}`, `Para = proj_{S*}`) and dissipative self-relations (`[Meta, Meta] = +0.8·Meta`).

**These are never executed.** RP decided after study that "operators are displacements, not functions": the relations are *read and reported* as notes and never used to rewrite a chain (RP `docs/ALGEBRA_DYNAMICS_SEAM.md`). The plugin should do the same. Two of the quarry's "neutral commutations" contradict the skeleton and were removed: `[Bind, Weave] = 0` and `[Seed, Crux] = 0`.

**Composition order is left to right.** In `A ∘ B ∘ C`, A runs first. This is the opposite of mathematical function composition. Write chains with `∘` or `→`, and never use `+` (legacy commands overloaded it).
