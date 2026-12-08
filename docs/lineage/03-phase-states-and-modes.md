# 03 — Phase states and modes

## 1. The three states

| State | Name | Formal (`formalism.json`) | Agent signature | Required action |
|---|---|---|---|---|
| **J=0** | Sterile coherence | "Low-dissipation, stable, coherent — but sterile"; reached by Kata, Ortho, Telo, Latch | Over-confidence, a single perspective, no open questions: "definitely", "always", "never", "certain", "absolutely", "done" | **Seek a competing view before proceeding.** Apply B-Disruptive. |
| **S\*** | Productive contradiction | "J′≠0 region — generative tension, adaptive"; reached by Ana + Pro + Para combinations | Moderate confidence, explicit uncertainty, several perspectives: "likely", "probably", "might", "however", "alternatively" | **Maintain it. Don't resolve prematurely.** Apply D-Structural. |
| **∅** | Collapse (Void) | "Deep collapse, system failure, absorbing"; reached by repeated Meta, repeated Non, Vale; escape requires Telo, Ortho, Pro | Loops, failure, self-contradiction: "error", "cannot", "failed", "loop", "impossible", "endless". Repeated retries without new information. | **Stabilise immediately. Don't add more analysis.** Apply closing moves. |

**J and J′.** J is defined loosely as `det(∂²Ξ/∂S∂Λ)`, the coupling between the known and the unknown. J=0 means "no productive coupling". J′≠0 is the "Jacobi Anomaly": live, productive contradiction. These are mnemonics and nothing computes them. Note that "J" is also, separately, the name of the inverse solver's objective function.

**Label overloading.** "J=0" names both a *state* and *Mode 1* ("Mode 1 (J=0)"). This pack uses **J=0 only for the state**, and **Mode 1 / Mode 2** for modes.

## 2. Detecting the state

There are three detectors, each with a different level of authority.

### 2a. Kernel classifier: authoritative, but only as good as its inputs

State is a point `(D, C) ∈ [0,1]²`, where D is dissipation and C is contradiction curvature. Implementation: RP `src/kernel/phasePortrait.ts`.

```
V = D + 0.4·C
if V < 0.3              → J=0
elif D > 0.8 or C > 0.9 → ∅
else                    → S*
```

Each operator applied adds its (ΔD, ΔC) to the state, and the result is clamped to [0,1].

**Where (D, C) come from** is the weak point. RP's `derive_initial_state` maps evidence signals to a starting point. It is the only derivation that does not let the model write the numbers itself:

```
D = clamp01(0.2 + 0.4·uncertainty + 0.06·|failedChecks|)
C = clamp01(0.15 + 0.04·|unresolvedClaims| + (contradictionDetected ? 0.25 : 0))
```

The MCP schema **rejects any payload containing D or C**. The model supplies signals (failed checks, unresolved claims, a contradiction flag, and an uncertainty estimate) and the formula produces the state. The plugin must keep this property ([08 §D4](08-canonical-decisions.md#d4-state-is-derived-from-evidence-never-self-asserted)).

Representative points for each label: J=0 → (0.1, 0.1), S* → (0.55, 0.45), ∅ → (0.82, 0.45).

### 2b. Evidence signals: what a plugin can observe without trusting the model

These come from hooks ([07](07-plugin-enforcement-architecture.md)) and should feed the signals in 2a:

| Observable | Signal |
|---|---|
| Test, lint or build command exits non-zero | `failedChecks += 1` |
| The same command fails again with the same error | strong ∅ indicator (retry without new information) |
| The same file is edited repeatedly with reverts | ∅ / thrash |
| The agent states two incompatible claims, or a user correction contradicts the agent | `contradictionDetected` |
| Open questions the agent lists but does not resolve | `unresolvedClaims` |
| The agent declares "done" with no test run and no Non artifact this turn | J=0 (sterile) |
| Successive steps produce no material change (identical diffs or outputs) | stagnation, which reads as J=0 if the goal is unmet |

### 2c. Hedge-language telemetry: advisory only

CORE's word lists are listed in the table in §1. Apply the **multi-signal rule**: "Don't rely on single keywords."

- J=0 requires over-confidence **and** no uncertainty markers **and** a single perspective.
- S* requires moderate confidence **and** uncertainty **and** several perspectives.
- ∅ requires error patterns **and** contradiction loops **and** failure indicators.

Confidence bands: high (>80%, several strong indicators), medium (50–80%), low (<50%, recommend the conservative mode).

Hedge words are trivially gameable. Use them as a **cross-check against 2b, never as authority**.

## 3. Modes

### Mode 1: Duality Navigation (default)

- **When:** the problem is well defined and the contradictions are manageable within the current frame. This covers most coding work.
- **Operators:** mainly A-Constructive (Telo, Kata, Ortho, Pro, Latch); D-Structural (Weave, Bind, Axis) as secondary; B-Disruptive only to break out of stuck patterns or to attack before committing.
- **Goal:** keep the work productive and avoid ∅. Every landing has to pass a Non check (see [06](06-reasoning-protocol.md)).

### Mode 2: HALIRA protocol

- **When:** escalate **only** in one of these cases. This is the CORE rule, adopted here ([08 §D3](08-canonical-decisions.md#d3-mode-2-escalation)).
  1. Mode 1 has **failed twice on the same contradiction**. RP's kernel uses the same gate: `mode1FailureCount ≥ 2`.
  2. The contradiction is **foundational**: it would falsify the whole current approach, not just a detail. Examples are mutually exclusive requirements, a design premise proven false, or a paradigm that no longer fits.
- **∅ does not mean Mode 2 straight away.** Stabilise first (§4), then decide.
- **Do not escalate on keywords.** The legacy keyword scorer treated "problem", "issue", "design" and "architecture" as Mode 2 signals, which over-escalates ordinary work.
- **Procedure:** [05-halira-protocol.md](05-halira-protocol.md).

## 4. Transitions and recovery: canonical sequences

The legacy sources give 3–4 conflicting sequences for each transition. This pack picks one canonical sequence per transition, using these criteria in order:

1. Legal under H1–H5.
2. Ends on a closing (A/D) move.
3. Moves the state in the right direction when replayed through the kernel.
4. Lowest λ_eff among the candidates.

All values were computed with the RP kernel formula (pairwise, skeleton magnitude). The "From (0.5,0.5)" column is the state the kernel reaches when the sequence is replayed from the neutral point.

| Transition | Canonical sequence | λ_eff | From (0.5,0.5) | Why it was chosen | Rejected variants |
|---|---|---|---|---|---|
| **Break J=0 → S\*** | `Para ∘ Ana ∘ Weave` | 0.640 | S* (0.61, 0.65) | Opens with an alternative, abstracts, then **lands** | `Para ∘ Ana ∘ Pro` (legacy; 0.725, ends on Pro and reaches **∅**); `Para ∘ Ana ∘ Flux` (ends on a disruptive move) |
| **Maintain S\*** | `Braid ∘ Weave` | 0.480 | S* (0.44, 0.49) | Keeps perspectives alive, then integrates without forcing closure | `Weave ∘ Bind` (0.530, drifts toward closure); `Weave ∘ Bind ∘ Axis` |
| **Recover from ∅** | `Kata ∘ Weave ∘ Latch` | 0.310 | J=0 (0.00, 0.10) | Lowest λ of all candidates; compresses the loop, integrates fragments, commits a stable footing | `Telo ∘ Ortho ∘ Pro` (0.550): **use it instead when the cause is a lost goal**, since it matches the formalism's `escape_requires`; `Fold ∘ Kata ∘ Latch` (0.470) when the cause is scope overload |
| **Escalate Mode 1 → Mode 2** | `Para ∘ Ana ∘ Seed` | 0.540 | S* (0.60, 0.67) | Deviate, rise to first principles, then seed HALIRA Step 1 | — |
| **De-escalate Mode 2 → Mode 1** | `Bind ∘ Kata ∘ Latch` | 0.470 | J=0 | Commit the new invariant, then compress it into concrete next actions | — |

**Recovering from ∅ into J=0 is intended.** Collapse is escaped by stabilising. The next turn's state check then re-opens tension (break J=0) if the work is not finished. This two-step rhythm, *stabilise → re-open*, is the core control loop.

## 5. The thesis as a control law

Read the three states as a thermostat:

```
           too little tension                     too much tension
   J=0  ◄──────────────────────  S*  ──────────────────────►  ∅
   inject: Para / Ana / Non      hold: Braid / Weave          stabilise: Kata / Weave / Latch
```

Only the target band matters. The corpus phrase is "just enough self-contradiction to prevent collapse into static identity". The exact thresholds (0.3, 0.8, 0.9) are tunable parameters, not discoveries.
