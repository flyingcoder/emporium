# 04 — Dissipation and legality

This is the computable part of the architecture: a plugin validator or hook implements exactly this. Constants come from `RecursivePraxis/src/assets/formalism.json`, and the reference implementation is `RecursivePraxis/src/kernel/{dissipation,constraints,phasePortrait,session}.ts`.

## 1. Dissipation (λ)

λ measures how much "heat" a move adds: how far it pulls reasoning away from a stable footing. It is **authored and ordinal**, not measured.

### Formula (canonical, matches the RP kernel)

```
λ(i→j)  = λ_j_intrinsic + min(c · |η_ij|, max_interaction)     c = 0.15, max_interaction = 0.4
λ_eff   = mean over adjacent pairs of λ(k_t → k_{t+1})            (0 if length < 2)
total   = Σ λ(k_t → k_{t+1})
decay   D(t) = D0 · exp(−λ_eff · t)                                half-life = ln 2 / λ_eff
```

- `|η_ij|` is the **magnitude** field of `commutator_skeleton.json` `commutator_matrix[i][j] = [sign, resultant, magnitude]`. For 384 of the 400 pairs it equals 1 when sign ≠ 0 and 0 otherwise. 16 pairs carry extraction magnitudes, for example Meta→Non = 0.335 and Meta→Telo = 0.668.
- Because `|η| ≤ 1`, the interaction term is at most 0.15 and **the 0.4 clamp never binds**.
- The first operator's own λ is not counted. λ is a property of *transitions*.

**Other forms in circulation, all wrong:**
- Legacy `mean(λ_i)` (intrinsic mean). Nearly every λ_eff printed in the legacy rule pack uses this.
- CORE's signed `λ_j + 0.15·commutator`.
- The quarry string `λ_j + c·min(0.4, |η|)`, which is transposed and caps at 0.06.

Details are in [08 §C1](08-canonical-decisions.md#c-legacy-errors-that-must-not-be-reintroduced).

### Bands

| λ_eff | Band | Meaning | Execution budget (RP) |
|---|---|---|---|
| < 0.4 | low | stable, low risk | fan-out 1, verify optional |
| 0.4 – 0.7 | moderate | **productive tension, the target zone** | fan-out 3, single verification |
| > 0.7 | high | collapse risk, land soon | fan-out 5, adversarial verification |
| > 0.8 | very high | stabilise immediately | — |

**Note:** under the correct pairwise formula, most "low" Mode 1 sequences in the legacy docs actually sit at about 0.46–0.50 (moderate). `Kata ∘ Weave ∘ Latch` (0.31) is the only common sequence that is truly low. Thresholds that were calibrated by eye against the wrong formula should be re-tuned (an open question, [08 §E](08-canonical-decisions.md#e-open-questions-for-the-maintainer)).

**For agents:** "No literal arithmetic required — keep an informal running sense of how many disruptive moves you've made in a row without consolidating." The **plugin** computes λ_eff. Agents never quote a number they computed themselves.

## 2. Reference values

Computed with the canonical formula, from the vendored RP data, on 2026-12-09.

| Sequence | λ_eff | Legacy claimed |
|---|---|---|
| Kata ∘ Weave ∘ Latch | 0.310 | 0.32 |
| Ortho ∘ Kata ∘ Latch | 0.470 | 0.31 |
| Telo ∘ Pro ∘ Kata ∘ Latch | 0.480 | 0.35 |
| Telo ∘ Kata ∘ Ortho ∘ Pro ∘ Latch | 0.472 | — |
| Retro ∘ Ortho ∘ Kata ∘ Latch | 0.463 | — |
| Telo ∘ Non ∘ Ortho ∘ Latch | 0.613 | — |
| Telo ∘ Kata ∘ Non ∘ Ortho ∘ Latch | 0.610 | — |
| Retro ∘ Ana ∘ Weave | 0.690 | 0.49 |
| Retro ∘ Non ∘ Weave ∘ Ortho ∘ Latch | 0.605 | — |
| Para ∘ Ana ∘ Weave | 0.640 | — |
| Para ∘ Ana ∘ Pro | 0.725 | 0.67 |
| Braid ∘ Weave | 0.480 | — |
| Para ∘ Ana ∘ Seed | 0.540 | 0.56 |
| Bind ∘ Kata ∘ Latch | 0.470 | 0.35 |
| HALIRA `Seed∘Axis∘Meta∘Weave∘Para∘Ortho∘Bind` | 0.612 | 0.52 (illegal legacy form) |
| HALIRA Meta-safe `Seed∘Axis∘Retro∘Weave∘Para∘Ortho∘Bind` | 0.545 | — |

To reproduce, run `RecursivePraxis: lambda analyze "<A,B,C>"` or re-implement §1.

## 3. Hard grammar rules

A chain is **legal** iff no rule fires. These rules are the union of `formalism.json` `inverse_solver.hard_constraints`, CORE Step 5 and RP `constraints.ts`.

| ID | Rule | Rationale | Repair hint |
|---|---|---|---|
| **H1** | No more than **2 consecutive Meta** | "prevents infinite reflection" | Switch to Weave to integrate |
| **H2** | Never **Non immediately after Meta** | "catastrophic collapse": attacking while self-reflecting | Use **Para or Retro** instead (reframe or backward-check) |
| **H3** | Never **Para immediately after Non** | "chaotic instability": deviating before the flaw is handled | **Address the flaw first** (Ortho / Weave), then deviate |
| **H4** | Never **end on Ana** | "must end concrete": rising to first principles has to land | Append a closing move (Kata / Weave) |
| **H5** | **Vale must be followed by Kata, Ortho or Telo**, and Vale is never terminal | Controlled demolition needs an immediate stabiliser | Insert Kata / Ortho / Telo |

**Soft rules.** These produce warnings, not rejections:
- **S1:** don't end on any high-λ move (Non, Vale, Meta, Ana).
- **S2:** don't chain 3 or more B-class moves without an A/D landing.
- **S3:** λ_eff above 0.8 → stabilise.
- **S4:** more than 2 Meta in total in one chain → warn.

**Adjacency.** H1–H3 and H5 apply to **adjacent** operators only. HALIRA adds a non-adjacent rule of its own (Step 5 substitutes Para/Retro if Meta ran at Step 3). That rule lives in HALIRA, not in the grammar. See [05](05-halira-protocol.md).

## 4. Legality algorithm (implementable)

```ts
type Op = "Ana"|"Kata"|"Meta"|"Para"|"Non"|"Telo"|"Retro"|"Ortho"|"Pro"|"Echo"|
          "Braid"|"Fold"|"Seed"|"Crux"|"Weave"|"Bind"|"Axis"|"Vale"|"Flux"|"Latch";

const STABILISERS_AFTER_VALE = new Set<Op>(["Kata","Ortho","Telo"]);

/** Would appending `next` to `seq` violate H1, H2, H3 or H5? Returns the rule id or null. */
function violatesOnAppend(seq: Op[], next: Op): string | null {
  const last = seq[seq.length - 1];
  if (next === "Meta" && last === "Meta" && seq[seq.length - 2] === "Meta") return "H1";
  if (last === "Meta" && next === "Non")  return "H2";
  if (last === "Non"  && next === "Para") return "H3";
  if (last === "Vale" && !STABILISERS_AFTER_VALE.has(next)) return "H5";
  return null;
}

/** End-of-chain rules, checked when a chain is finalised (bound / committed). */
function violatesOnFinalise(seq: Op[]): string | null {
  if (seq.length === 0) return "EMPTY";
  const last = seq[seq.length - 1];
  if (last === "Ana")  return "H4";
  if (last === "Vale") return "H5";
  return null;
}

function check(seq: Op[]): string[] {
  const errs: string[] = [];
  seq.forEach((op, i) => { const v = violatesOnAppend(seq.slice(0, i), op); if (v) errs.push(`${v}@${i}`); });
  const f = violatesOnFinalise(seq); if (f) errs.push(f);
  return errs;
}

const legalNext = (seq: Op[], candidates: Op[]) => candidates.filter(op => !violatesOnAppend(seq, op));
```

**Parsing operator chains out of agent text.** Accept `∘`, `→`, `->` and `,` as separators. Matching is case-insensitive and canonicalises to the names above. Reject unknown names, and treat `+` as an error rather than silently allowing it. The autopoetic-agent `evals/lambda-engine/deepeval_metrics/lambda_engine_rules.py` (`extract_operator_sequence`, `check_hard_constraints`) is a working Python precedent. It is missing H5.

## 5. Finalisation gate ("bind")

Adopted from the RP kernel (`session.ts:bind`). A chain may be **finalised** (work declared done or committed) only if all of these hold:

1. It is non-empty and passes H1–H5.
2. It does not end on Ana or Vale.
3. **An anomaly artifact exists.** The chain contains a Non, or a Para/Retro placed directly after Meta (a reframed attack). In other words, the conclusion was attacked.
4. In Mode 2, HALIRA reached Step 7.

A failed finalisation in Mode 1 increments the Mode 1 failure count. At **2 failures**, Mode 2 unlocks.

Rule 3 is how this architecture tells **earned coherence** apart from **sterile coherence** ([08 §D1](08-canonical-decisions.md#d1-thesis-vs-landing-earned-coherence)). It is the most important single rule for the plugin to enforce.

## 6. Data the plugin must vendor

Emporium plugins may not reference files outside their own folder (`AGENTS.md` rule 3). The plugin therefore ships its own copy of:

- the λ table and class table (§2 of [02](02-operators.md))
- the 20×20 skeleton magnitudes, or at minimum the 16 non-binary pairs plus the sign matrix
- the effect vectors and the classifier constants (α 0.4, threshold 0.3, ∅ thresholds D 0.8 / C 0.9)

Pin the source version (formalism v2.0.0 / skeleton v2.1.0, RP `f917249`). Add a test that compares the vendored copy against the upstream JSON when it is available, so the two cannot silently disagree.
