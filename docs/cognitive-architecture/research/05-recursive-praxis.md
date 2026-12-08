# 05 — RecursivePraxis: current implementation and how it operationalizes the Lambda Engine

Repo: /Users/flyingcoder/ai-labs/RecursivePraxis (origin github.com/flyingcoder/RecursivePraxis)

**Repo state (2026-12-09):** `git fetch` done; local `main` = `origin/main` = `f917249` (0 commits behind). The working tree carries **uncommitted** work that is therefore not on origin: `lambda loop` (src/loop/*, src/cli-commands/loop.ts, docs/LOOP.md, tests/loop/*), `src/mcp/MetricsServer.ts` + Prometheus wiring in `src/mcp/server.ts`, `observability/` (Prometheus/Grafana compose, stdio traffic-logger proxy), a human-only `commit` command, removal of `lambda serve`/StatusServer, and an untracked `.cursor/` install. Below, "committed" = origin, "WT" = working tree. `dist/` is stale (still contains deleted `meta-prompt.js`, `serve.js`).

**Worktrees:** `.claude/worktrees/lambda-mcp-cleanup-d57c64` (branch `claude/lambda-mcp-cleanup-d57c64`) sits at `f917249` with **no commits and no working-tree changes vs main**, so it is identical to main HEAD. Nothing to report beyond that. `.claude/worktrees/recursivepraxis-claude-code-plugin-d7d573` has one commit, `8db7569`, which adds `docs/superpowers/specs/2026-09-26-recursivepraxis-claude-code-plugin-design.md` (a marketplace plugin design, summarized in §6).

---

## 1. The idea (THE_IDEA.md), in its own words

THE_IDEA.md is a human-authored vocabulary note. Line 3 says it is "not AI-generated" and that agents should not rewrite it. Key quotes:

- Goal: "The main goal was to develop a cognitive architecture through the 20 controlled rupture operators." (THE_IDEA.md:19)
- Lambda Engine: "a cognitive architecture that the AI agent to used as a reasoning guide. It was a dynamic approach to force AI agent to think or to reason with, by using the 20 controlled rupture operators … The original version was just a set of AI agent rules or `.cursor` rules … non-deterministic, vocabulary only implementation." (:25)
- Two modes. **Mode 1 Duality Navigation (J=0)** is for stable, well-defined problems and uses the A-Constructive operators (Kata, Telo, Ortho, Pro, Latch). **Mode 2 HALIRA (J'≠0)** is for "contradictions, paradoxes, or paradigm shifts" and uses the B-Disruptive operators (Non, Para, Ana, Flux) plus HALIRA sequences. (:31-39)
- Phase states (:45-49):
  - "J=0 (Sterile Coherence): Over-stabilized, avoid over-confidence"
  - "S* (Productive Contradiction): Optimal state with moderate confidence and uncertainty"
  - "∅ (System Collapse): Prevent"
- Foundation operators (:53-57): detect-state, operator-sequence (`Seed ∘ Ana ∘ Non ∘ Weave`), and dissipation λ_eff.
- Praxis workflow: "intent, diagnose, analyze and execute (… step 6 where the llm … will execute the intent using the operators as a cognitive reasoning)." (:64)
- The core problem it names (:72): "'AI Agent' does not or will not or cannot tell its current state … So without a detection mechanism I can never know if the 'AI Agent' actually uses the controlled rupture operators or not."
- Enforcement split (:76-79): "The praxis workflow idea was through intent processing. Lambda engine is through state transition. Intent processing is through slash command invocation or AI agent choose to use it. State transition is setting a default state enforced through always true AI rules."
- Stale citation: THE_IDEA.md:60 points to `src/engine/`, which was deleted in `f2b4f10` (docs/FEATURE_INVENTORY.md §1).

README framing (README.md:15-43): "an agentic cognitive runtime … represents execution as legal sequences of named cognitive operators over an explicit abstract state". It is explicit that it is "governed, not autonomous" and that it "does **not** claim to expose hidden model chain-of-thought". The "contradiction-as-fuel" thesis appears in THE_IDEA only as "S* = Optimal". The code does not encode it (see §6, tension T1).

---

## 2. Module-by-module architecture of src/

The layering is `assets/*.json` → `kernel/` (pure, immutable, fail-closed) → `vocab/` + `ir/` (presentation/compile) → `cli-commands/` + `cli-support/` + `mcp/` (surfaces) → `init/` + `hosts/` + `render/` + `manifest/` (install into agent hosts). `loop/` (WT) is an orthogonal git build loop.

### 2.1 Formalism / operator metadata
- `src/assets/formalism.json` (420 lines) is the "single source of truth". It holds `operators` (index, name, class, `lambda_intrinsic`, `effect_vector [ΔD,ΔC]`, meaning, effect, symbol, idempotence), `operator_classes`, `algebra_relations`, `dissipation_rules`, `phase_portrait`, and `inverse_solver`. Its metadata status reads "GROUND TRUTH - COGNITIVE BOOTLOADER SPECIFICATION".
- `src/assets/commutator_skeleton.json` is the vendored v2.1.0 20×20 matrix of `[sign, resultant_index, magnitude]`.
- `src/kernel/types.ts:3-24` is the `OPERATORS` tuple (canonical order Ana…Latch). `Session` (:58-71) has: `sequence`, `state{D,C}`, `mode 1|2`, `haliraStep 0..7`, `mode1FailureCount`, `anomalyArtifact`, `metaUsedInStep3`, `orthoUsedInStep6`, `bound`, and optional `effects`.
- `src/kernel/formalism.ts` provides typed accessors. Solver constants are read from JSON (`SOLVER_BETA/GAMMA/DISTANCE_THRESHOLD/MAX_PATH_LENGTH`, :101-104) and so are the phase-portrait α and threshold (:108-110).
- Provenance caveat in the code itself (`phasePortrait.ts:36-49`): effect vectors are "**generated from operator class, not measured** … No value here is calibrated against an observed agent outcome".
- `src/kernel/algebra.ts` parses `algebra_relations` into `OperatorRelation`s. It is "**Not enforced, and must not become enforcement**" (:8-16). Parsing fails closed at module load.

### 2.2 Dissipation (exact code) — `src/kernel/dissipation.ts`
```ts
// :42-49
export function lambdaPairwise(opI: Operator, opJ: Operator): number {
  const base = lambdaIntrinsic(opJ);
  const interaction = Math.min(
    DISSIPATION_PAIRWISE_COEFFICIENT * Math.abs(commutatorMagnitude(opI, opJ)),
    DISSIPATION_MAX_INTERACTION,
  );
  return base + interaction;
}
// :59-63  λ_eff = mean of pairwise λ; 0 if length < 2
// :65-68  totalDissipationCost = sum of pairwise λ
// :70-81  predictDecay: D_initial * exp(-λ_eff * t)
// :97     halfLife = ln2 / λ_eff (Infinity if 0)
```
- Constants come from formalism.json `dissipation_rules`: c = **0.15** and max_interaction = **0.4**. The clamp is inert because |η| ≤ 1, so c·|η| ≤ 0.15 (:38-40).
- `|η|` is read directly from the skeleton magnitude (`commutator.ts:32-35`). 384 of the 400 pairs equal the binary sign mapping.
- Formula string in JSON: `λ(i→j) = λ_j_intrinsic + min(c·|η_ij|, max)`; `D(t+1)=D(t)·exp(-λ_eff)`.
- Example run: `lambda analyze "Seed,Ana,Non,Weave"` gives λ_eff 0.760, half-life 0.91 steps, trajectory starting from the default (0.5, 0.5).

### 2.3 Phase detection — `src/kernel/phasePortrait.ts`
```ts
// :12-15  LYAPUNOV_ALPHA=0.4 (json), STABILITY_THRESHOLD=0.3 (json), VOID_D_THRESHOLD=0.8, VOID_C_THRESHOLD=0.9 (hardcoded)
export function lyapunov(D, C) { return D + LYAPUNOV_ALPHA * C; }          // :62
export function classifyAttractor(D, C): AttractorLabel {                   // :69-74
  const V = lyapunov(D, C);
  if (V < STABILITY_THRESHOLD) return "J=0";
  if (D > VOID_D_THRESHOLD || C > VOID_C_THRESHOLD) return "∅";
  return "S*";
}
// applyOperator :80-90 = clamp01(state + effect_vector)
```
- `TRANSITION_SUGGESTIONS` (:211-223) is advisory only:

  | From → to | Suggested operators |
  |---|---|
  | S*→J=0 | Kata, Telo, Seed, Latch |
  | ∅→J=0 | Telo, Kata, Axis, Bind |
  | J=0→S* | Para, Ana, Crux, Echo |
  | ∅→S* | Pro, Ortho, Weave, Seed |
  | S*→∅ | Non, Meta, Vale, Fold |
  | J=0→∅ | Non, Vale, Flux |

- `canTransition` (:101-108) uses the smaller formalism.json `transitions` table.
- **"Detection" is only classification of the abstract (D,C).** Nothing observes the agent. D/C come from (a) `lambda sense` (direct set), (b) templates, (c) `derive_initial_state` signals, or (d) authored effect vectors as you `step`.

### 2.4 Intent → state — `src/kernel/derive.ts`, `src/kernel/intentArc.ts`
```ts
// derive.ts:62-68, 109-122
D = clamp01(0.2 + uncertainty*0.4 + failedChecks.length*0.06)
C = clamp01(0.15 + unresolvedClaims.length*0.04 + (contradictionDetected ? 0.25 : 0))
STABLE_TARGET_DISSIPATION = { D: 0.1, C: 0.1 }   // :133 — a J=0 point
```
- `numbersForLabel` (intentArc.ts:71-96) gives the representative point for each label:
  - J=0 → (0.1, 0.1)
  - S* → (0.55, 0.45)
  - ∅ → (0.82, 0.45)
- `BAND_MARGIN` = 0.02.
- `planArc` (:107-131) returns `sameLabel` and `towardCostlierAttractor`.
- `verifyArc` (:185-220) throws on a wrong label claim, solves at beam 10, and reports `alreadyWithinRadius` and `unusedDiagnosisOperators`.

### 2.5 Solver — `src/kernel/solver.ts`
- Beam/A* search. `DEFAULT_BEAM_WIDTH=5`, `MAX_ITERATIONS=1000`. Ranking key is `g + h`, where g = β·Σλ + γ·penalty(attractor of node state) and h = Euclidean distance to the target (:132-143).
- Reported J = distance + β·dissipation + γ·penalty (:145-164). Values: β = **0.7**, γ = **1.1**, penalties J=0 **0.1** / S* **0.3** / ∅ **1.0**, distance_threshold **0.12**, max_path_length **14**.
- Solver-only constraint (:97-101): no Ana when `length >= 13`.
- Outputs are degenerate in practice (run on the shipped templates):

  | Template | Solver sequence |
  |---|---|
  | stuck | Axis∘Telo∘Telo |
  | overwhelmed / spiraling | Axis∘Telo×6∘Flux |
  | collapsed | Kata∘Weave∘Latch |
  | rigid / defensive | Non∘Crux |
  | code-review | Bind∘Telo×7∘Flux |

  `docs/ALGEBRA_DYNAMICS_SEAM.md` §4: 62 of 190 operator pairs are closer than the 0.12 arrival threshold, so "which operator" is often "settled by rounding rather than by meaning".

### 2.6 Legality rules — `src/kernel/constraints.ts`, `src/vocab/grammar.ts`
```ts
// constraints.ts:23-40  violatesHardConstraint(sequence, next)
next==="Meta" && trailingRun(Meta) >= 2        // MAX_CONSECUTIVE_META=2
last==="Meta" && next==="Non"
last==="Non"  && next==="Para"
last==="Vale" && next ∉ {Kata, Ortho, Telo}    // RecursivePraxis addition, not in Python
// :43-46 violatesSequenceEndConstraint: last === "Ana" (checked at bind/compile, not in legalNext)
```
- grammar.ts names these rules: `meta-max-two-consecutive`, `non-immediately-after-meta`, `para-immediately-after-non`, `end-on-ana`, `vale-requires-stabilizer`.
- `checkForbiddenSequence` rejects an empty sequence. It reports this under the `end-on-ana` id, which is a mislabel.
- Duplicate: `constraints.ts:49 legalNext(sequence)` has no callers.

### 2.7 Session / HALIRA — `src/kernel/session.ts`, `src/kernel/halira.ts`
```ts
// session.ts:12-15
export function legalNext(session) {
  const candidates = session.mode === 2 ? haliraCandidateOps(session) : OPERATORS;
  return candidates.filter((op) => !violatesHardConstraint(session.sequence, op));
}
```
- `step` (:40-65) has two fail-closed checks: bound, or op not in legalNext. Otherwise it applies the effect vector, appends to the sequence, and updates the anomaly artifact and the step-3/step-6 flags.
- Anomaly artifact (:17-38) is recorded on `Non`, or on `Para`/`Retro` directly after `Meta` (or at HALIRA step 5 when Meta was used at step 3).
- `bind` (:70-88) requires all of:
  - a non-empty sequence
  - not ending on Ana
  - an anomaly artifact
  - Mode 2 → haliraStep === 7
- The CLI's `bind` rejects `--force` (bind.ts:11-14). A failed Mode-1 bind increments `mode1FailureCount`. `haliraStart` requires a count ≥ `MODE2_GATE_THRESHOLD = 2` (halira.ts:3, session.ts:94-115).
- HALIRA program counter (halira.ts:5-44):
  1. Potentia → Seed
  2. Boundary → Axis
  3. Recursion → Meta
  4. Integration → Weave
  5. Anomaly → Non, or Para/Retro if Meta was used at step 3
  6. Rupture → Ortho, then Ortho/Para
  7. Recognition → (none; bind only)
- `haliraNext` (session.ts:117-129) **just increments the counter**. It does not require that step's operator to have been applied.

### 2.8 Sequence compiler → "cognitive execution program" — `src/ir/execution.ts`, `src/ir/normalize.ts`, `src/vocab/execution-classes.ts`
- `compileExecutionProgram(seq)` (execution.ts:111-132) rejects grammar violations, normalizes runs (iterations), computes coverage (degenerate if length ≥ 6 and distinct/length < 0.5), and builds one `CognitiveInstruction` per run.
- Each instruction carries kernel-computed fields (op, symbol, class, λ, meaning, cognitiveMove, capabilities, requiredArtifact, budget) and a model-authored `binding` that starts null.
- Class → capabilities (execution-classes.ts:43-64):

  | Class | Capabilities | Required artifact |
  |---|---|---|
  | B-Disruptive | read | "at least two alternatives, or one counterexample" |
  | C-Reflexive | read | "a critique citing earlier instruction indices" |
  | D-Structural | read, write | "a named frame, hinge, or committed contract" |
  | A-Constructive | read, write | "a concrete edit or a stated decision" |

  No class is granted shell or network.
- λ band (`lambdaBandFor`, compile.ts:21-25: <0.4 low, ≤0.7 mid, else high) maps to a budget (execution-classes.ts:91-95):
  - low: fanOut 1, verify optional, tier cheap
  - mid: fanOut 3, verify single, tier standard
  - high: fanOut 5, verify adversarial, tier strongest
- Binding schema (`src/adapters/schemas.ts:32-36`, zod): `{domainBinding: string≥1, evidenceRefs: [{id, kind∈input|validator|tool-result|test|human-acceptance|domain-check, hash}]≥1, exitTest: string≥1}`. `bindExecutionProgram` fails closed on an unknown index or invalid binding.
- **These capabilities and budgets are only printed.** No host or hook enforces them.
- `compileIR` (compile.ts:27-44) is the per-turn surface: attractor, mode, HALIRA step, legalNext + meaning, λ band, constraint "do not invent operators outside legalNext".

### 2.9 Prompt-policy / meta-prompt
- **Removed.** `src/ir/promptPolicy.ts` and its `.psuedo` were deleted (added in `d4a0cb1`, then removed). FEATURE_INVENTORY.md §3.4 and §5 record this. The only leftover is a dangling comment at `src/ir/chainReading.ts:24-26`. The stale `dist/cli-commands/meta-prompt.js` remains in the build output.
- The closest current equivalents:
  - the `intent`/`derive` skills' "render the sequence as instructions via `lambda operators show`" step
  - `lambda compile`
  - `ChainReading` (`src/ir/chainReading.ts`), which reports algebra notes with a CAVEAT that it never rewrites the chain.

### 2.10 MCP server (`lambda mcp`) — `src/mcp/tools.ts`, `src/mcp/server.ts`
Five tools. All are stateless, take zod `strictObject` inputs, and the whole schema is passed so `additionalProperties:false` is kept (server.ts:42-48).

| Tool | Input schema | Returns |
|---|---|---|
| `derive_initial_state` | `{uncertainty: 0..1, failedChecks: string[], unresolvedClaims: string[], contradictionDetected: bool}`. Rejects D/C keys (tools.ts:45-62). | `{initial, initialLabel, signalsRead}` |
| `plan_arc` | `{initial:{D,C∈[0,1]}, targetLabel?: "J=0"\|"S*"\|"∅"}` | ArcPlan |
| `numbers_for_label` | `{label}` | `{label, state, classifiesAs}` |
| `verify_arc` | `{initial, target, initialLabel?, targetLabel?, diagnosis?}` | ArcVerification. A label mismatch → `isError` result. |
| `read_chain_algebra` | `{chain: Operator[] ≥1}` | ChainReading summary |

- **There is no session-mutating or session-reading MCP tool** (no status/step/bind/halira/ir). `docs/CLI_REFERENCE.md:305-354` labels these "MCP-worthy" but they are not implemented.
- WT addition: every tool call is wrapped by `MetricsServer.observe`, and `lambda mcp` binds **127.0.0.1:9100** (`MCP_METRICS_PORT`). If the bind fails, `runMcp` exits 1 (server.ts:69-77, mcp.ts). So two concurrent MCP clients (e.g., Claude Code + Cursor), or anything else on 9100, will kill the second `lambda mcp`. This is a WT regression risk.

### 2.11 CLI commands — `src/cli.ts:295-462`
| Group | Commands |
|---|---|
| Vocabulary | `operators list\|show`, `check` |
| Session (`.recursive-praxis/session.json` under cwd, cli.ts:39) | `status`, `sense --d --c\|--from`, `step [--op]` (no op → `pickPolicyOperator`, the greedy lowest pairwise λ, suggest-operator.ts:20-37), `halira start\|next\|status`, `bind`, `ir` |
| Stateless | `analyze`, `compile [--bindings]`, `solve --initial --target [--beam-width]`, `diagnose [key]` (8 problem templates), `task [key]` (5 task templates; structural clone of diagnose) |
| Hooks | `gate`, `inject` |
| Server | `mcp` |
| Install | `init`, `doctor`, `sync\|update`, `uninstall` |
| WT | `loop start\|resume\|record\|integrate` |
| Reserved (fail-closed: they throw and exit 1) | `record`, `validate`, `score`, `revise` |

Missing:
- No `reset`/`new session` command. The briefing says "Start a new arc" but you must delete session.json by hand.
- Session load is `JSON.parse(...) as Session` with no runtime validation (session-store.ts:12-22), against CONTRIBUTING rule 3.

### 2.12 Hooks
- **legality-gate** (`src/init/hooks/legality-gate.ts`): `{event: "PreToolUse", matcher: "Bash", command: "lambda gate"}`. Body is `src/cli-commands/gate.ts:58-95`.
  - It reads stdin JSON and accepts `tool_input.command` (Claude/Codex) or root `command` (Cursor `beforeShellExecution`).
  - It only examines commands containing the tokens `step` and `--op <X>`.
  - Exits 0 (allow) for: everything else, unparseable payloads (fail open), and unknown operator names.
  - Exits **2** with a stderr message for: a bound session ("legality-gate: session already bound…"), or an op not in `legalNext` ("legality-gate: X is not in legalNext … Legal now: …").
  - It describes itself as a "latency optimization" over `step()`'s own fail-closed check (README.md:222-226).
- **context-injection** (`src/init/hooks/context-injection.ts`): `{event: "UserPromptSubmit", command: "lambda inject"}`. Body is `src/cli-commands/inject.ts:39-70`.
  - It never blocks and always exits 0.
  - It is silent if the payload is unparseable, the config/session is unreadable, or `contextInjection=off`.
  - It prints:
```json
{"continue":true,"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"<briefing>"}}
```
  - The briefing (`session-briefing.ts:23-58`) contains: `RecursivePraxis session: mode N, applied: …`, `attractor <glyph> <name> — <characteristics>`, `λ_eff x (band)`, escape advice if ∅, `legal next: …`, `suggested: <Op> — <meaning>`, and "Advance with `lambda step --op <Op>`; finalize with `lambda bind`."
  - When bound, it says "No further `lambda step` calls are legal."
- Placement per host:
  - **Claude Code project:** spliced into `.claude/settings.json` `hooks` (verified in a sandbox).
  - **Claude Code global:** `~/.claude/skills/recursive-praxis/hooks/hooks.json` as a "plugin" (ClaudeCodeAdapter.ts:44-70).
  - **Codex:** both hooks.
  - **Cursor:** gate only, as `beforeShellExecution` with matcher `lambda` (CursorAdapter.ts:46-71). Context injection is omitted because `beforeSubmitPrompt` has no additive-context field.
  - **opencode:** no hooks.

### 2.13 Install-time assets — `src/init/`
- `SKILLS` (9 committed, +`loop` in WT): status, analyze, solve, diagnose, task, intent, derive, session, ir. They are mirrored 1:1 as `COMMANDS` (+`commit` human-only and `loop` in WT).
- `RULES`: `no-invented-measurement` ("signals in, formula out").
- `AGENTS`: empty.
- `MCP_SERVERS`: `recursive-praxis` → `lambda mcp`.
- Every kernel skill appends `EPISTEMIC_FOOTER` (`src/init/shared/epistemic-footer.ts`): λ values are authored, not measured; do not invoke or narrate reserved verbs; "not a planning or delivery workflow".

---

## 3. Operator data as encoded in code (machine truth: src/assets/formalism.json)

λ = `lambda_intrinsic`. effect = `[ΔD, ΔC]` (class-generated placeholder). Idem = idempotence. Legality constraints come from constraints.ts. The other HALIRA roles are covered in §2.7.

| # | Op | Sym | Class | λ | effect | Idem | Legality / role |
|---|---|---|---|---|---|---|---|
| 1 | Ana | ↑ | B-Disruptive | 0.75 | [+0.15,+0.10] | no | cannot end a bound/compiled sequence; solver: not at position ≥13 |
| 2 | Kata | ↓ | A-Constructive | 0.35 | [−0.20,−0.15] | Kata²=Kata | allowed after Vale |
| 3 | Meta | ⟲ | C-Reflexive | 0.80 | [+0.10,+0.05] | semi 0.6 | max 2 consecutive; HALIRA step 3; Para/Retro right after it records an anomaly artifact |
| 4 | Para | ∥ | B-Disruptive | 0.65 | [+0.12,+0.18] | no | forbidden right after Non; HALIRA 5 (if Meta@3), 6 (after Ortho) |
| 5 | Non | ¬ | B-Disruptive | 0.90 | [+0.25,+0.20] | no | forbidden right after Meta; always records an anomaly artifact; HALIRA 5 (no Meta@3) |
| 6 | Telo | → | A-Constructive | 0.25 | [−0.18,−0.10] | Telo²=Telo | allowed after Vale; the solver's favourite |
| 7 | Retro | ↶ | C-Reflexive | 0.40 | [−0.05, 0.00] | no | anomaly artifact if right after Meta; HALIRA 5 |
| 8 | Ortho | ⊥ | A-Constructive | 0.30 | [−0.15,−0.12] | Ortho²=Ortho | allowed after Vale; HALIRA 6 |
| 9 | Pro | ↷ | A-Constructive | 0.50 | [+0.05,+0.02] | semi 0.5 | — |
| 10 | Echo | ⟳ | C-Reflexive | 0.45 | [+0.08,+0.06] | semi 0.8 | — |
| 11 | Braid | ⊕ | C-Reflexive | 0.55 | [+0.10,+0.12] | no | — |
| 12 | Fold | ⋘ | B-Disruptive | 0.70 | [+0.18,+0.14] | no | — |
| 13 | Seed | ⊙ | C-Reflexive | 0.28 | [−0.17,−0.11] | no | HALIRA 1 |
| 14 | Crux | ⊗ | D-Structural | 0.42 | [+0.07,+0.09] | no | — |
| 15 | Weave | ⊚ | D-Structural | 0.33 | [−0.16,−0.13] | no | HALIRA 4 |
| 16 | Bind | ⊛ | D-Structural | 0.38 | [−0.14,−0.10] | no | (operator ≠ `lambda bind` command) |
| 17 | Axis | ⊢ | D-Structural | 0.31 | [−0.16,−0.12] | no | HALIRA 2 |
| 18 | Vale | ∅ | D-Structural | 0.88 | [+0.22,+0.18] | no | next must be Kata/Ortho/Telo; never terminal (glyph collides with the ∅ attractor) |
| 19 | Flux | ≈ | B-Disruptive | 0.60 | [+0.14,+0.11] | no | — |
| 20 | Latch | ⊣ | A-Constructive | 0.29 | [−0.17,−0.12] | Latch²=Latch | — |

Note: the formalism puts Seed in C-Reflexive. THE_IDEA's Mode-1 list matches the A-Constructive members. Its Mode-2 list (Non, Para, Ana, Flux) omits Fold, which is also B-Disruptive.

Other machine constants:
- Lyapunov `V = D + 0.4·C`. J=0 if V < 0.3. ∅ if D > 0.8 or C > 0.9. Otherwise S*.
- Attractor penalties: J=0 0.1, S* 0.3, ∅ 1.0.
- Solver: β 0.7, γ 1.1, arrival 0.12, max length 14, beam 5 (CLI diagnose/task/verify use 10).
- Dissipation: c 0.15, max_interaction 0.4.
- Mode-2 gate: 2 failed Mode-1 binds.
- Basins as stated in the formalism: J=0 10.6%, S* 60.6%, ∅ 28.8%.

---

## 4. Intended end-to-end flow

- **docs/suggestions/suggested-human-ai-lambda-flow.md** is the whole file (5 lines, marked "suggestions only"). The human gives a contradictory deployment requirement ("100% automated zero-touch … under five minutes" vs "senior engineer and security specialist sign off on every change"). Then:
  1. The LLM "process[es] human input and generate[s] intent then ask[s] lambda for operators sequence".
  2. Lambda "run[s] calculations then returns the operators sequence with meanings".
  3. The LLM "use[s] operators sequence meanings to write a clear prompt like instructions based on human intent."
- **Intent workflow** (`src/init/skills/intent.ts`, installed by `lambda init` as `/praxis:intent` or skill `recursive-praxis-intent`). The rule is "You never author the operator sequence, and you never author a D/C pair".
  1. Read the request as tension: unresolved claims, failing checks, mutual exclusion.
  2. Classify into one of 8 `lambda diagnose` keys, or `none` (preferred over forcing a fit; abstain if unsure).
  3. Run `lambda diagnose <key> --json`.
  4. Verify with `lambda check …` and `lambda analyze …`. Report PARTIAL plainly.
  5. Render with `lambda operators show <seq>`: one section per operator, with the user's nouns.
  - If the key is `none`, use the **derive** skill: MCP `derive_initial_state` → `plan_arc` (targetLabel is the "one irreducible judgment") → `verify_arc` (check `alreadyWithinRadius`, `partial`, `unusedDiagnosisOperators`) → write a diagnosis naming a failure mode → render. The pseudocode behind it is `praxis/protaseis/derive-state-from-intent.psuedo`. It is stale: it still imports `../engine/core.js` and uses old weights (0.1 per failed check instead of 0.06).
- **Session workflow** (`src/init/skills/session.ts`): `lambda sense` → `lambda step [--op]` (driven through a solved sequence) → `lambda bind`. On a failed bind, read `mode1FailureCount`; after 2 failures run `lambda halira start/next` and finish with bind at Recognition.
- **Per-turn loop:** the `inject` hook briefs mode/attractor/legalNext/suggested before each **user prompt**, and the `gate` hook blocks illegal `lambda step` shell calls.
- **Task templates** (`src/assets/task_templates.json`, `lambda task`): git-commit, documentation, meta-prompting, mindset, code-review. Each has an authored initial/target (D,C) and a rationale. The WT `commit` command is explicitly *not* tied to `lambda task git-commit` ("a cognitive exercise, not a git operation").
- **Executed in a sandbox** (cwd in the scratchpad, `stuck` template numbers):
  - `sense 0.85 0.75` → steps Axis, Telo, Telo (the solver's plan) → `bind` fails "no anomaly artifact" (1/2) → `bind` fails (2/2) → `halira start` → steps + `next` ×6 (Seed, Axis, Meta, Weave, Retro, Ortho) → `bind` succeeds.
  - Final state D=0, C=0, **J=0**. `inject` then emits the bound briefing, and `gate` blocks with exit 2.

---

## 5. Test coverage (vitest; 35 files, 522 tests)

Run without rebuilding: **520 pass, 2 fail.** The failures are `tests/install-commands.test.ts` "lambda doctor exits zero on a clean install" and "--json report healthy". They are likely caused by the stale `dist/`. In a fresh sandbox, `init` + `doctor` exits 0. Not verified after a rebuild.

Invariants asserted:
- **Kernel/session** (tests/kernel/session.test.ts):
  - a fresh legalNext has all 20 operators
  - an illegal step is rejected without mutation
  - Non always records an anomaly artifact; Para/Retro only right after Meta
  - bind fails on empty, Ana-ending, or no-artifact sequences
  - the Mode-2 gate is at 2
  - the full HALIRA lifecycle Seed→Axis→Meta→Weave→Retro→Ortho→bind is gated at each step
  - you cannot jump to bind before step 7
- **Constraints:** the third Meta, Meta→Non, Non→Para, and Vale→{Kata,Ortho,Telo} rules; the end-on-Ana rule.
- **Dissipation:** 20 operators; a full 400-pair skeleton; the clamped-scaled reading (not the transposed one) over all pairs; the formula string matches the code; the clamp never binds; magnitude-specific pairs (Telo→Para, Meta→Non); λ_eff = mean; half-life ∞ at λ=0.
- **Solver:** β/γ/thresholds come from JSON; Python parity on (0.6,0.6)→(0.2,0.2); never violates hard constraints; length ≤ 14; characterization of the g+h ranking per template; beam width changes `stuck`.
- **Phase portrait:**
  - V formula and classification boundaries
  - clamping
  - penalties sourced from the formalism
  - injected effects threaded end to end
  - suggestion table: 6 pairs, empty for same-label pairs, only real operators
- **Derive:** the clamp; each signal moves only its own axis; the calibration sweep distribution (J=0 5 / S* 3273 / ∅ 880); C alone can never reach ∅; ∅ requires ≥ 4 failed checks.
- **intentArc/MCP tools:**
  - exactly 4 derive tools + 1 algebra tool
  - D/C rejected, including smuggled alongside signals
  - same-label arcs are reported, not re-rolled
  - label-claim rejection
  - `alreadyWithinRadius` vs a real plan
  - unused-diagnosis-operator flags
- **IR/compile:** meaning verbatim from the formalism; B-Disruptive is read-only and no class gets shell/network; high-λ → fan-out 5 / adversarial; degenerate coverage is flagged; rejects rather than repairs; bindings need ≥1 evidence ref; the program is not mutated.
- **Algebra:** every statement is parsed; wildcards work; the parser fails closed on unreadable statements.
- **Gate** (tests/cli-commands/gate.test.ts): non-step commands are allowed; legal ops are allowed; Meta→Non and a third Meta are blocked; anything after bound is blocked; unknown ops are allowed; unparseable payloads fail open; the Cursor root `command` form works in both directions.
- **Inject** (tests/cli.test.ts:44): emits the UserPromptSubmit envelope for a fresh session.
- **Install** (hooks-install, init, hosts, render, manifest, wizard): hook placement per host; non-clobbering splices; idempotent re-runs; the render fixed point `render(w) === restringify(render(w))`; a gate install the built CLI actually honours.
- **Fail-closed:** reserved verbs exit non-zero and emit no scores; unknown commands fail.
- **Loop (WT):** tests/loop/*.

Not covered or thin:
- `halira next` without stepping
- `sense` provenance
- session-file validation
- an MCP stdio round trip (tool handlers are driven directly)
- MetricsServer port collision
- `diagnose constructor` (crashes: prototype-key lookup → "Cannot read properties of undefined (reading 'D')")

---

## 6. Gaps, bugs, and what a plugin would need

### 6.1 Thesis vs code tensions
- **T1. "Contradiction-as-fuel / S* optimal" is not what the optimizer does.**
  - Standing target `STABLE_TARGET_DISSIPATION = (0.1, 0.1)` is J=0 (derive.ts:133).
  - Penalties rank J=0 (0.1) below S* (0.3), so the solver is pulled toward J=0.
  - The HALIRA recovery run lands at D=0, C=0 (J=0, "sterile").
  - Only an explicit `targetLabel:"S*"` (derive path) or templates like `rigid`/`mindset` aim at S*.
- **T2. "Detection" does not exist.** THE_IDEA:72 names the core problem: the agent cannot report its state.
  - The state is simulated from hand-authored effect vectors.
  - `lambda sense` lets any caller set D/C directly. That contradicts "never self-label state" (compile.ts:63) and the no-invented-measurement rule; the session skill only asks politely.
  - Nothing ties D/C to transcript signals, test results, or tool outcomes. `record/validate/score/revise` are reserved precisely because "measurement authority" is missing (cli.ts:41-50, CONTRIBUTING.md:7).
- **T3. Solver plans usually cannot bind.** Solver sequences rarely contain Non, or Para/Retro after Meta. Following `diagnose stuck` exactly fails bind twice and forces HALIRA, so Mode 2 becomes the normal path rather than the exception for contradictions.
- **T4. Enforcement covers only the `lambda` CLI, not agent decisions.**
  - The gate blocks only `lambda step --op X` calls inside Bash.
  - Inject fires only on **UserPromptSubmit**, so many tool calls between user prompts get no briefing.
  - Nothing forces the agent to call `lambda` at all, or to map its real actions to operators.
  - Nothing prevents editing `.recursive-praxis/session.json` directly with Write/Edit (not gated, and not schema-validated on load).
- **T5. Execution-program capabilities and budgets are unenforced metadata.** For example, B-Disruptive is "read-only", yet no hook restricts Write/Edit during a disruptive step. Model tier and fan-out are never applied.

### 6.2 Documented but unimplemented, stale, or dead
- THE_IDEA.md:60 cites `src/engine/` (deleted). Phase-6 "execute" step has no asset (FEATURE_INVENTORY §2).
- Prompt-policy / meta-prompt was removed. Dangling comment at chainReading.ts:24-26; stale dist file.
- `praxis/…/derive-state-from-intent.psuedo` is stale (engine/core import, old weights).
- `docs/CLI_REFERENCE.md:305-354` marks status/sense/step/halira/bind/ir/analyze/compile/solve/diagnose/check/operators show as "MCP-worthy". None of these are MCP tools.
- `lambda compile` has no skill (FEATURE_INVENTORY §3.9).
- Dead code: `executionModeForClass`, `CompositeLayout`, `constraints.legalNext`. The `toolCallSchema` referenced at execution-classes.ts:19 does not exist in schemas.ts.
- ProseAsset.ts:69 and init/README.md:66 say "seven" commands. There are 9, or 11 in WT.
- Unused dependencies: `@anthropic-ai/sdk`, `@anthropic-ai/claude-agent-sdk`, `@cursor/sdk` (no imports in src/).
- Roadmap (docs/explorations/RecursivePraxis_Roadmap.md:332-336): no cross-run memory (Phase 7) and no learning/promotion loop. It references the deleted `src/engine/evaluation.ts`.
- ALGEBRA_DYNAMICS_SEAM.md §6 open items:
  - the first operator is chosen with no λ signal
  - selection from relational data is unresolved
  - torsion-derived effects are parked
  - sequence length is not in the objective
  - NOTICE.md upstream inconsistencies are uncorrected

### 6.3 Concrete bugs found
1. **The Claude Code project-scope MCP config is written to `.claude/.mcp.json`** (StandaloneLayout `mcp: ".mcp.json"` relative to `.claude`, ClaudeCodeAdapter.ts:68; verified in a sandbox). Claude Code reads project MCP servers from `<root>/.mcp.json`, so the derive tools that the `derive` skill and the rule depend on are most likely not loaded. The code's own comments (layouts.ts:146-150, 436-437) say root `.mcp.json` needs `mcpFragment`/`CompositeLayout`.
2. **The `no-invented-measurement` RULE is never installed.** No host adapter defines a `rule` placement (grep of src/hosts), so the one "always-on" constraint never reaches any host.
3. **WT: `lambda mcp` hard-binds the metrics port 9100** and exits 1 on EADDRINUSE. A second concurrent client loses MCP.
4. `haliraNext` advances without the step's operator having been applied, so HALIRA can be "walked" by counter. Bind still requires an artifact, which a Mode-1 Non can supply.
5. `lambda diagnose constructor` / `toString` crash, because the template lookup indexes a plain object by user key (diagnose.ts:25-27; same in task.ts).
6. Session file is unvalidated JSON. There is no reset command.
7. The gate tokenizer is naive (`split(/\s+/)`, any `step` token). This is harmless because `step()` re-checks.

### 6.4 What a Claude Code / Cursor plugin needs to enforce this reasoning on every agent decision
The existing design spec (worktree `recursivepraxis-claude-code-plugin-d7d573`, docs/superpowers/specs/2026-09-26-…-design.md) covers **distribution only**:
- a committed `.claude-plugin/plugin.json` + `marketplace.json` (`source:"./"`), `skills/*`, `hooks/hooks.json`, and `.mcp.json` generated by `scripts/build-plugin.mjs` from `buildPluginBundleFiles()`
- a byte-identical drift test
- `HostAdapter.supportsScope()` to stop `lambda init --scope global` for Claude

Explicit non-goals: bundling the `lambda` binary and changing content. Enforcement needs more:
1. **MCP-first session tools.** Expose `status`, `step`, `bind`, `halira_*`, `ir`, `check`, `solve`, `diagnose`, `compile` as tools, as CLI_REFERENCE already recommends. Then legality is enforced inside `step()` for every host, including opencode, and the hook no longer needs shell parsing. Fix the MCP placement first (bug 1), and make the metrics port optional or ephemeral (bug 3).
2. **Per-decision hooks, not per-prompt.**
   - **PreToolUse on all tools** (`matcher: "*"`, or Write|Edit|Bash|Task): read the current instruction from the compiled program and refuse tools outside its class capabilities (for example, deny Write/Edit while the current op is B-Disruptive or C-Reflexive). Return the JSON `permissionDecision: "deny"` with a reason that names legalNext.
   - Also deny Write/Edit to `.recursive-praxis/session.json`.
   - **PostToolUse**: emit `additionalContext` with the refreshed briefing after each tool. Optionally derive signals (failed test exit codes → `failedChecks`) so D/C move from evidence rather than `sense`.
   - **Stop / SubagentStop**: block ending a turn (exit 2 / `decision:"block"`) while a session is open and unbound, or while the program is unbound (missing `exitTest`/evidence). That makes `bind` the completion gate.
   - **SessionStart**: inject the briefing and initialize or reset a per-conversation session keyed by `session_id`, instead of one `session.json` per cwd.
3. **Rules / always-on context.** Ship the `no-invented-measurement` rule plus a short "operator protocol" via CLAUDE.md import or `.claude/rules/` (project) and `.cursor/rules/*.mdc alwaysApply:true` (Cursor). Today neither is installed.
4. **Commands/skills.** Add `/praxis:compile` (skill missing) and an explicit `/praxis:execute` for the THE_IDEA step 6 that walks instructions one at a time: `ir` → act within capabilities → attach binding with `evidenceRefs` → `step`. Remove the `sense` free-set from the agent-facing surface, or require human attribution.
5. **Agents.** `AGENTS` is empty. Candidates:
   - a read-only "rupture" subagent (tools: Read/Grep only) for B-Disruptive steps, producing the required "two alternatives / counterexample" artifact
   - an "adversarial verifier" subagent for high-λ steps (budget `verify: adversarial`)
   - a "binder" for A-Constructive/D-Structural steps with write access
6. **Cursor specifics.** `beforeShellExecution` can gate. `beforeSubmitPrompt` cannot inject context, so per-turn briefing must come from `alwaysApply` rules plus MCP `status` calls. Cursor `.cursor/mcp.json` already exists in WT.
7. **Kernel decisions the plugin would force.**
   - Decide whether the standing target should be S* (thesis) or J=0 (current code), and align the penalties.
   - Make solver plans bind-feasible: add an anomaly-artifact requirement to the solver's termination, or append Non/Para-after-Meta.
   - Require that HALIRA steps were actually applied before `next`.
   - Validate session.json with zod.
