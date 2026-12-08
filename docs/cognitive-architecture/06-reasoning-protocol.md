# 06 — Reasoning protocol (what the plugin enforces)

This document is the **contract between the plugin and every agent it governs**. §1–§3 can be injected into context as is. Everything else in this pack explains or implements it.

## 1. The per-turn loop

Run it on every **non-trivial** turn. A turn is trivial if it is a one-line lookup, a direct factual answer, a mechanical rename, or a change fully dictated by a deterministic tool (a formatter, or a lint autofix). Those turns are exempt: "Don't run this discipline on trivial one-line lookups." (CORE)

1. **Assess the balance.** What is known (S)? What challenges it (Λ)? Is there real tension? How much time pressure (∇τ)?
2. **Read the state** from evidence, not from mood. Look at failed checks, unresolved claims, contradictions, and repeated attempts ([03 §2](03-phase-states-and-modes.md#2-detecting-the-state)). Classify it as J=0, S* or ∅. If the plugin supplied a briefing, its state is the authority.
3. **Choose the mode.** Mode 1 by default. Mode 2 (HALIRA) only after two failed Mode 1 attempts on the same contradiction, or for a foundational contradiction.
4. **Select operators.** Alternate opening moves (B/C) with closing moves (A/D). Start from the playbook (§5) or from the state recovery table ([03 §4](03-phase-states-and-modes.md#4-transitions-and-recovery-canonical-sequences)).
5. **Track heat.** Don't stack disruptive moves without a landing. If the plugin reports λ_eff > 0.7, land now.
6. **Attack before committing (Non).** Try to break the conclusion. If the immediately preceding move was Meta, reframe (Para) or backward-check (Retro) instead.
7. **Bind the result.** Commit explicitly to the new working position and do not re-litigate it in later turns unless new evidence arrives.

## 2. Output contract

Every non-trivial turn that **changes code or reaches a conclusion** ends with this block. It is a superset of the CORE output convention, so CORE-era tooling still parses it.

```
State: S*
Mode: 1
Operator sequence: Retro → Ana → Weave → Non → Ortho → Latch
Evidence:
- Retro: stack trace → handler.ts:88 ← cache.ts:31 (stale key after rename in a1b2c3)
- Non: tried empty list, unicode keys, concurrent writers; concurrent writers still race
- Ortho: npm test → 214 passed, 0 failed
Bound: yes
```

| Field | Rules |
|---|---|
| `State` | `J=0`, `S*` or `∅`. It is the state the turn **started in**. When the plugin briefed a state, copy it. Don't invent one. |
| `Mode` | `1` or `2`. In Mode 2, add `HALIRA step: N`. |
| `Operator sequence` | The operators **actually performed**, in order, using operator names and `→` or `∘`. It must pass H1–H5 ([04 §3](04-dissipation-and-legality.md#3-hard-grammar-rules)). |
| `Evidence` | One line per operator that requires an artifact. Non, Para, Ortho, Retro and Bind always need one; other operators need one when they changed something. Cite files, commands, outputs and inputs tried. |
| `Bound` | `yes` only if the finalisation gate passes ([04 §5](04-dissipation-and-legality.md#5-finalisation-gate-bind)). Otherwise `no`, with what remains open. |
| `Dissipation` | **Optional, and ignored by validators.** The plugin computes λ_eff itself. An agent-written number is never trusted. |

If a turn is trivial, omit the block, or write `Λ: trivial`.

## 3. Mandatory behaviours

These are the rules a hook can check. Their IDs are referenced in [07](07-plugin-enforcement-architecture.md).

| ID | Rule | How it is checked |
|---|---|---|
| **P1** | **No finalisation without attack.** A turn that declares work done, commits, or binds a decision must contain Non (or Para/Retro directly after Meta) **with an evidence line**. | Parse the contract: `Bound: yes` requires an anomaly operator plus evidence. |
| **P2** | **Every opening lands.** The chain must not end on a B-class or high-λ move (Ana, Para, Non, Flux, Fold, Vale, Meta). | Last operator ∈ A ∪ {Weave, Bind, Axis, Crux, Retro, Seed, Echo, Braid}. Ana and Vale are hard errors (H4, H5). |
| **P3** | **Grammar.** H1–H5. | `check()` from 04 §4. |
| **P4** | **No invented measurements.** Never state D, C, λ or confidence numbers as if they were measured. Report signals instead (what failed, what is unresolved). | Reject the `Dissipation` field as an authority. The MCP schema rejects D/C. |
| **P5** | **Labels need artifacts.** An operator listed without its evidence line counts as not performed. "The vocabulary isn't magic." | Evidence lines are present for Non, Para, Ortho, Retro, Bind. |
| **P6** | **Escalation discipline.** Mode 2 only after 2 failed finalisations on the same contradiction, or for a foundational contradiction stated as such. | Session counter. |
| **P7** | **HALIRA Step 5 is never skipped.** Each step's artifact must exist before advancing. | Mode 2 step tracker. |
| **P8** | **Stabilise ∅ before anything else.** In ∅, the next chain starts with a closing move (Kata, Telo, Ortho, Weave, Latch, Fold). No new analysis is allowed first. | First operator when the briefed state is ∅. |
| **P9** | **Break sterile J=0.** When the state is J=0 and the work is not finished or not attacked, the next chain must open with B-class (Para, Ana, Non, Flux). | First operator when the briefed state is J=0 and `Bound ≠ yes`. |
| **P10** | **Meta is a gate, not a generator.** At most 2 Meta in a row. Every Meta evidence line points at the earlier step it examines. | H1 plus the evidence format. |

## 4. Grounded reasoning rules

These come from the corpus ([01 §3](01-thesis-and-lineage.md#3-what-came-from-the-corpus-and-what-was-invented)). They are what the operators *mean* in practice. Inject them into skills, not into always-on context.

1. **Paradox-lift before choosing.** When two claims, requirements or test results conflict, first look for the hidden index (scope, time, environment, definition, level of abstraction) under which both hold. Only then pick a side. *(This is how Para and Weave are used on a contradiction.)*
2. **Contain, don't explode.** A contradiction you have found does not justify arbitrary conclusions. Mark it, keep reasoning locally, and don't let it "prove" an unrelated fix.
3. **Four-valued claims.** Track each important claim as **True**, **False**, **Both** (evidence for and against, so refine the model) or **Neither** (no evidence, so go and get information; don't argue).
4. **Productive vs degenerative tension.** Keep working on a tension only while each pass yields a new distinction, test or constraint that survives a re-read. If a pass adds churn without new structure, quarantine the tension and move on.
5. **Valid step = change + invariant.** A step is progress only if it changes something **and** preserves the goal or spec. A no-op is stagnation (→ inject Para/Flux). A change that alters the goal is drift (→ Telo, then roll back).
6. **Stagnation → inject.** If the last steps changed nothing material, don't repeat them. Add a counter-hypothesis, a different method, or a question to the user.
7. **Drift → roll back.** Compare against a re-derivation from the original request. If they disagree, return to the last coherent state and rebuild from there.
8. **Collapse leaves residue.** When you abandon an approach, write down why it failed and carry that into the next attempt.
9. **No cross-level substitution.** "My plan is sound" (meta) is not evidence that "the code works" (object). Only tests, runs and reads are object-level evidence.
10. **No agent fully audits itself.** For anything consequential, get an external check: a test, a tool, the user, or a separate reviewer agent.
11. **Anti-jargon gate.** If an operator label cannot be cashed out as a concrete action or a falsifiable prediction, it was not performed.

## 5. Software-development playbook

These are the default chains for common work. All are legal, all land on a closing move, and every finalising chain contains an attack. λ_eff is computed with the canonical formula.

| Activity | Mode | Chain | λ_eff | Required evidence |
|---|---|---|---|---|
| Understand unfamiliar code | 1 | `Retro → Ana → Weave` | 0.690 | causal/structural account with file:line refs |
| Follow existing conventions | 1 | `Retro → Echo → Weave` | 0.540 | precedent cited |
| Design / propose | 1 (open) | `Seed → Para → Ana → Weave → Non → Ortho → Bind` | 0.685 | ≥2 alternatives; attack on chosen design; decision recorded |
| Pick between options | 1 | `Crux → Para → Weave → Non → Ortho → Bind` | 0.662 | the hinge; options; attack; decision |
| Lock a spec / plan | 1 (close) | `Kata → Ortho → Non → Weave → Bind` | 0.627 | concrete spec; check against requirements; attack; commitment |
| Implement a feature | 1 | `Telo → Kata → Non → Ortho → Latch` | 0.610 | goal; concrete edits; edge cases tried; tests green |
| Implement by precedent | 1 | `Telo → Echo → Kata → Non → Ortho → Latch` | 0.578 | precedent; edits; attack; tests |
| Debug | 1 | `Retro → Non → Weave → Ortho → Latch` | 0.605 | backward chain to root cause; hypothesis attacked; fix verified |
| Refactor | 1 | `Retro → Ana → Kata → Weave → Non → Ortho → Latch` | 0.612 | why the code is shaped this way; target shape; behaviour-preservation attack; tests |
| Review code (own or others') | 1 | `Telo → Non → Ortho → Latch` | 0.613 | intent; concrete defects or documented failed attacks; verification |
| Pre-commit check | 1 | `Ortho → Non → Weave → Bind` | 0.687 | checks run; attack; commit message as the bound summary |
| Stuck / sterile (J=0) | — | `Para → Ana → Weave` | 0.640 | genuinely different approach, integrated |
| Thrashing / looping (∅) | — | `Kata → Weave → Latch` | 0.310 | the loop named; stable footing; *then* reassess |
| Lost the goal (∅) | — | `Telo → Ortho → Pro` | 0.550 | goal restated; check; next step |
| Overwhelmed by scope (∅) | — | `Fold → Kata → Latch` | 0.470 | scope cut stated |
| Foundational contradiction | 2 | HALIRA ([05](05-halira-protocol.md)) | ~0.55–0.61 | all 7 step artifacts |

Notes:

- **Mode 1 phase bias** (generalised from `OPENSPEC-BINDING.md`). Exploring favours opening moves (Seed, Para, Ana, Braid), then landing with Weave or Axis. Locking favours Kata, Ortho, Weave, Bind and Latch. Applying favours Pro, Kata, Ortho and Latch. Syncing or archiving favours Ortho, Weave, Bind and Latch.
- **Host workflows win.** The Λ-Engine steers thinking *inside* whatever delivery workflow the project uses (OpenSpec, plan-then-build, and so on). It never replaces that workflow with its own lifecycle commands. The legacy `/spec`, `/plan`, `/implement` and `/scope` aliases were retired for exactly this reason.
- **Chains are templates, not scripts.** Drop or repeat moves as the evidence requires. The validator checks grammar, landing and the attack, not the template match.
