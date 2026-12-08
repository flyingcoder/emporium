# 08 — Canonical decisions

The sources contradict one another. This file records each conflict and the resolution this pack adopts. **In this pack, the decisions below override every other source.** Items in §E are open and need the maintainer's call.

Status key:
- **Adopted:** settled for this pack.
- **Proposed:** this pack's recommendation; it changes existing behaviour somewhere.
- **Open:** needs a decision.

## A. Sources and authority

| # | Decision | Status |
|---|---|---|
| A1 | Authority order: this pack → `formalism.json`/skeleton/RP kernel (math) → CORE.md (agent behaviour) → everything else (inspiration only). | Adopted |
| A2 | The recursive-ai-framework corpus is a source of **ideas**, not of numbers. Its "validation" (73,949 contradictions, basin percentages) is circular and must not be cited as evidence. | Adopted |

## B. Notation

| # | Conflict | Resolution | Status |
|---|---|---|---|
| B1 | `∘` order: is it mathematical (right-to-left) or execution (left-to-right)? | **Left to right.** The first operator listed runs first. Use `∘` or `→` as separators, never `+`. | Adopted |
| B2 | Glyphs: formal (⊚, ⊛, ⊢, ∅, ≈, ⊣ …) vs Cursor emoji (🕸️, 🔗, 📍, ⬇️, ⚡, 🔒 …). Crux and Flux both use ⚡. Vale `∅` collides with the collapse state. | **Names are canonical.** The formal glyphs are secondary, and Cursor emoji are not used. The collapse state is written `∅` and the operator is always written `Vale`. | Adopted |
| B3 | "J=0" names both a state and Mode 1. | J=0 is used only for the state. Modes are "Mode 1" and "Mode 2". | Adopted |
| B4 | Operator Bind vs `bind` finalisation. | "Bind" (capitalised) is the operator. The finalisation gate is called "finalise" or "Bound". | Adopted |

## C. Legacy errors that must not be reintroduced

| # | Error | Where | Correct form |
|---|---|---|---|
| C1 | **λ_eff formula.** Legacy numbers use the intrinsic mean. CORE writes a signed commutator. The quarry JSON string is transposed (`c·min(0.4,|η|)`). The legacy text says "geometric mean". | Cursor rule pack, CORE, quarry | `λ(i→j) = λ_j + min(0.15·|η_ij|, 0.4)`; λ_eff = mean over pairs ([04 §1](04-dissipation-and-legality.md#1-dissipation-λ)) |
| C2 | Complete HALIRA `Seed∘Axis∘Meta∘Weave∘Non∘Para∘Ortho∘Bind` contains **Non→Para** (H3) | Legacy pack, autopoetic `468d497` | Step 6 = Ortho, then Para ([05](05-halira-protocol.md)) |
| C3 | `Meta ∘ Non` recommended as "Anomaly Detection" (H2) | Legacy pack, session hook | Meta → Para or Meta → Retro |
| C4 | Adversarial "Standard" `Seed∘Non∘Weave∘Non∘Para∘Ana` (H3, H4) | Legacy pack | `Seed∘Non∘Weave∘Non∘Ortho∘Para∘Ana∘Weave∘Bind` (λ 0.705) or the playbook chains |
| C5 | `/scope` ends on Vale (H5); `/safety` has Non→Para; the `/dissipation` example `Vale∘Non∘Para` | Legacy commands | Retired. Do not port the legacy command catalog. |
| C6 | Step 7 Bind: counted in λ_eff (CORE) vs a non-operator finaliser (RP) | — | Bind is an operator and is counted. Finalisation is a separate gate. |
| C7 | "Skip Step 5" option | Legacy HALIRA rules | Step 5 is never skipped |
| C8 | Seed called the "lowest dissipation operator" | Legacy HALIRA rules | Telo (0.25) is the lowest |
| C9 | `Pro = I` (identity) together with `Pro² = 0.5·Pro` | Quarry formalism | No identity claim (RP NOTICE item 3) |
| C10 | `[Bind, Weave] = 0` and `[Seed, Crux] = 0` | Quarry formalism | Removed; they contradict the skeleton |
| C11 | Legacy λ_eff values (e.g. "Telo∘Pro∘Latch 0.35") | Everywhere | Recompute. Never copy. |

## D. Architecture decisions

### D1. Thesis vs landing: "earned coherence"

**Conflict.** The thesis says S* is where intelligence lives and J=0 is sterile. Yet every landing sequence (Latch, Bind) drives the state toward J=0. The RP solver targets a J=0 point (0.1, 0.1), and its attractor penalties rank J=0 (0.1) cheaper than S* (0.3). A full HALIRA run in the kernel ends at D=0, C=0.

**Resolution (Proposed).** The difference is **how J=0 was reached**, not J=0 itself:

- **Sterile coherence** is J=0 reached *without* passing an attack: confidence that was never tested.
- **Earned coherence** is a closing move reached *after* an anomaly artifact (Non, or a reframed attack) and an external check.

S* is the **working state**: where the agent should be while a problem is open. A bound result is a temporary, earned rest point. The next turn's state check re-opens tension if new information arrives.

This matches the RP finalisation gate, which already requires an anomaly artifact, and the HALIRA trajectory `∅ → S* → J=0 → S* → S*`.

**Consequences.**
- P1 (no finalisation without attack) is the most important rule.
- A J=0 briefing triggers P9 (break J=0) **only if** the chain is unbound or unattacked.
- Any planner used to *suggest* chains must target S* during open work and must not prefer truncated HALIRA. The 2026-08-18 three-pass finding showed the quarry objective scores HALIRA truncated at Step 4 (J=1.244) better than the full protocol (J=2.476). The guard `J(full HALIRA) ≤ J(truncated)` was proposed and never implemented.

### D2. Canonical recovery sequences

Break J=0: `Para∘Ana∘Weave`. Maintain S*: `Braid∘Weave`. Recover from ∅: `Kata∘Weave∘Latch`. Lost goal: `Telo∘Ortho∘Pro`. Overload: `Fold∘Kata∘Latch`. Rationale is in [03 §4](03-phase-states-and-modes.md#4-transitions-and-recovery-canonical-sequences). The legacy `Para∘Ana∘Pro` is demoted because it ends on Pro and, replayed from (0.5, 0.5), lands in ∅.

Status: **Proposed**, because it replaces the legacy J=0 break.

### D3. Mode 2 escalation

Escalate only after 2 failed finalisations on the same contradiction (the RP gate), **or** when the contradiction is foundational and stated as such (CORE). Keyword escalation is dropped. ∅ is stabilised first and does not escalate automatically.

Status: **Adopted**.

### D4. State is derived from evidence, never self-asserted

The plugin computes (D, C) from observed signals: tool exit codes, repeated failures, edit churn, and declared unresolved claims. The model may report signals but never numbers. Hedge-word detection is telemetry only.

Status: **Adopted**.

### D5. Labels need artifacts

An operator in a chain counts only if its evidence exists, using the per-class artifact requirements from RP `execution-classes.ts`.

Status: **Adopted**.

### D6. The algebra is read, not executed

Absorption, triple and projection laws are informational only.

Status: **Adopted** (matches RP).

### D7. No parallel lifecycle

Λ steers thinking inside host workflows (plan-then-build, OpenSpec). Legacy lifecycle commands are not ported.

Status: **Adopted** (matches OPENSPEC-BINDING).

### D8. Self-contained plugin

The kernel and its data are vendored and pinned. The RecursivePraxis `lambda` binary is optional, used only through delegation.

Status: **Adopted**, because Emporium forbids files outside the plugin.

## E. Open questions for the maintainer

1. ~~**Home.**~~ **Decided:** the Λ-Engine lives in the core plugin, **`lambda-core`** (formerly `emporium-core`). Hooks are still governed by the strictness level (question 3), so enforcement stays opt-in per project.
2. **HALIRA Step 5 substitution.** CORE/RP substitute Para or Retro for Non whenever Meta ran at Step 3, even though Weave separates them. The consequence is that canonical HALIRA never uses Non at its "Non" step. The alternative is to apply only the adjacency rule, so Step 5 uses Non. Recommendation: **adopt adjacency-only**, keep Para/Retro as allowed alternatives, and require the attack artifact either way. That deviates from CORE and RP, so it needs your call.
3. **Default strictness.** Should the default be `advise` (proposed) or `enforce`?
4. **λ band thresholds.** The bands (0.4 / 0.7 / 0.8) were set against the intrinsic-mean formula. Under the correct formula, typical Mode 1 work sits at 0.46–0.61. Should they be recalibrated from the attestation log (proposed), or kept as they are?
5. **Kernel penalties upstream.** Should the D1 resolution be pushed back into RecursivePraxis by retargeting the solver's standing target to S* during open work and adding the HALIRA-truncation guard?
6. **What counts as trivial.** The proposed definition is in [06 §1](06-reasoning-protocol.md#1-the-per-turn-loop). Should it be made configurable by tool pattern?
