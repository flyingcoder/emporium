# 05 — HALIRA protocol (Mode 2)

HALIRA is the procedure for **foundational contradictions**: contradictions that would falsify the whole current approach. It does not patch the contradiction. It builds a higher-order frame that absorbs it.

> "Don't patch, transcend." — legacy rule pack
> "**The one rule that cannot be skipped: Step 5.** A paradigm-level solution that hasn't been adversarially attacked has only been asserted, not tested." — CORE.md

**Entry conditions** ([03 §3](03-phase-states-and-modes.md#mode-2-halira-protocol)): Mode 1 has failed twice on the same contradiction, **or** the contradiction is foundational. Enter with `Para ∘ Ana ∘ Seed`; Seed doubles as Step 1.

## The seven steps (canonical)

This is the CORE / RecursivePraxis kernel form, with the legacy illegal variants removed.

| Step | Name | Operator | What to do | Artifact |
|---|---|---|---|---|
| 1 | ◊ **Potentia** | Seed | Frame the contradiction as pure potential. State both sides precisely. **Resist jumping to a solution.** | Both poles stated, each with its evidence |
| 2 | ◎ **Boundary** | Axis | Define the components, constraints and relationships, i.e. the shared frame both sides live in | A named frame: what's in scope, what's fixed, what may change |
| 3 | ↻ **Recursion** | Meta (max 2×) | Examine the assumptions the current approach makes. "Model the model." | A list of assumptions, each pointing at where it entered |
| 4 | ⧉ **Integration** | Weave | Weave the competing models into the best solution available **within the current paradigm** | Candidate synthesis S₄ |
| 5 | J′ **Anomaly** | **Non**, or **Para / Retro** if Meta ran in Step 3 | **Adversarially attack S₄. Find the ONE irreducible flaw (the Jacobi Anomaly).** "This is the engine of the entire process." **Cannot be skipped.** | The irreducible flaw: a concrete case S₄ cannot handle, or a documented failed attack |
| 6 | l₃ **Rupture** | **Ortho, then Para if needed** | 6a: try duality / correction (Ortho). If that resolves the anomaly, go to Step 7. 6b: otherwise construct the **paradigm shift** (Para), a new, higher-order logic that absorbs the paradox. "Output must be first utterance from NEW, higher-order logic." | Either the corrected S₄, or the new frame plus a demonstration that it handles the anomaly |
| 7 | ∞ **Recognition** | Bind | Present the result as the **new working invariant**. It is not a "solution". It is a new foundation that is more complex than before and absorbs the contradiction. | A committed invariant (spec/ADR/decision), plus follow-ups to upstream artifacts |

**Canonical chains** (all legal):

| Variant | Chain | λ_eff |
|---|---|---|
| Standard (Meta at 3, Para substitute at 5, Ortho resolves) | `Seed ∘ Axis ∘ Meta ∘ Weave ∘ Para ∘ Ortho ∘ Bind` | 0.612 |
| Standard with paradigm shift | `Seed ∘ Axis ∘ Meta ∘ Weave ∘ Retro ∘ Ortho ∘ Para ∘ Bind` | 0.603 |
| Meta-safe (no reflection loop risk) | `Seed ∘ Axis ∘ Retro ∘ Weave ∘ Para ∘ Ortho ∘ Bind` | 0.545 |

**Exit:** `Bind ∘ Kata ∘ Latch` de-escalates to Mode 1, which turns the new invariant into concrete next actions.

## Rules

1. **Step 5 is mandatory.** Legacy text offering "Option 1: Skip Step 5" is void.
2. **Meta at Step 3 is capped at 2 consecutive uses.** If reflection loops, stop and go straight to Step 4 (Weave).
3. **Step 5 substitution.** If Step 3 used Meta, Step 5 uses Para (reframe-attack) or Retro (backward-attack) instead of Non. This is the CORE/RP rule. It is stricter than the adjacency grammar, because Weave sits between Steps 3 and 5. Whether to relax it is an open question ([08 §E](08-canonical-decisions.md#e-open-questions-for-the-maintainer)). Whichever operator is used, **the step must produce an attack artifact**.
4. **Step 6 order is Ortho first, then Para.** Legacy `Para ∘ Ortho` notation is wrong under left-to-right composition. Running Non → Para directly (legacy Complete HALIRA) breaks H3.
5. **Each step must actually be performed before advancing.** RP's `halira next` advances the counter without checking, which is a known bug. The plugin must require the step's operator **and** its artifact before moving on.
6. **Propagate upstream.** If a spec, plan or design document drove the failed approach, revise it. "Do not paper over the contradiction in code only." The OpenSpec binding requires this, via `/opsx:update`.

## Worked example (software)

The flagship scenario, from `RecursivePraxis/docs/suggestions/suggested-human-ai-lambda-flow.md`:

> Requirement A: deployments must be 100% automated, zero-touch, under five minutes.
> Requirement B: a senior engineer and a security specialist must sign off on every change.

1. **Potentia (Seed).** A demands no humans in the deploy path. B demands two humans per change. Both come from real stakeholders and both are stated as absolute.
2. **Boundary (Axis).** Frame: change → review → merge → build → deploy. Fixed: both stakeholders' underlying goals (speed; risk control). Free to change: *where* in the pipeline each requirement applies.
3. **Recursion (Meta).** Hidden assumption: "sign-off" happens at deploy time. Second hidden assumption: "every change" means every deployment.
4. **Integration (Weave).** S₄: sign-off happens at merge (PR review), and deploy is zero-touch after merge.
5. **Anomaly (Para, because Meta ran at Step 3).** Attack S₄: a dependency bump or config change can reach production without a PR, for example through a renovate auto-merge or a feature-flag service. The irreducible flaw is that "change" is wider than "code diff".
6. **Rupture (Ortho → Para).**
   - 6a, Ortho: require PRs for config too. This fails for runtime flags.
   - 6b, Para: new frame. Make *approval a property of the artifact*, not of the deploy event: signed, policy-checked artifacts plus pre-approved change classes, so the deploy gate verifies signatures automatically. A and B now both hold in the same pipeline.
7. **Recognition (Bind).** New invariant: "Every deployable artifact carries a verifiable approval attestation; deployment verifies attestations and is otherwise zero-touch." Then update the spec.

This scenario is the paradox-lift rule from the corpus ([01 §3](01-thesis-and-lineage.md#3-what-came-from-the-corpus-and-what-was-invented)) in practice. The hidden index *k* is "approval of what, when". Under that index, A and B are both locally true.
