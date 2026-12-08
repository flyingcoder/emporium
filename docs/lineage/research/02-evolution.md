# 02 — Evolution of the Λ-Engine → RecursivePraxis architecture

Scope: how the architecture changed over time and why. Operator semantics are covered elsewhere.
All paths are absolute or relative to `/Users/flyingcoder/ai-labs/` unless noted. `RP` = `RecursivePraxis/`.
Commit hashes are RP unless prefixed `RAF:` (recursive-ai-framework) or `opsx:` (opsx-store).
Sibling note `04-autopoetic-agent.md` in this folder covers the autopoetic-agent repo.

---

## 0. One-paragraph arc

The project started as a theory corpus (2025-09), grew a Python "Controlled Rupture Compiler" that actually
computed λ and searched operator sequences (2025-11), and was then turned into **Cursor rules** that only
*narrated* those operators (2025-11/12). In Aug 2026 the rules were consolidated into a portable `CORE.md`.
An OpenSpec-driven diagnosis then named the central defect: the rules are *vocabulary*, with no
attestation and no return edge ("amnesia"). RecursivePraxis (TS) began as a fail-closed CLI wedge, briefly
grew a model-host orchestrator, then pivoted to a ported **deterministic kernel** (`real-lambda-engine`)
that owns state, legality and sequence search. Over Sept 2026 it was made honest (provenance labels,
formula corrections, "read, don't enforce" algebra), then the orchestrator was deleted and enforcement
moved into **host hooks** (PreToolUse legality gate + UserPromptSubmit context injection), which the audit
showed is a closer mechanization of what the original Cursor version actually did. Current work: a
Claude Code plugin packaging spec, an outward `lambda loop`, MCP metrics, and a new plugin marketplace
(`emporium`) that does not yet carry any Λ content.

---

## 1. Dated timeline (eras)

### Era 0 — Quarry / theory corpus (2025-09-24 → 2025-11-16) — `recursive-ai-framework/` (52 commits, remote `github.com/recursionlab/recursive-ai-framework`)
- 2025-09-24: bulk "Add files via upload" commits (e.g. `RAF:269fdd6` 90 files/79,893 lines; `RAF:a521f89` 386,732 lines) — the theory corpus (~530 docs per RP README at `cd46660`). `META_INDEX.md` frames it as a "GAME_CHANGERS" collection on "0.5-charged oscillating systems that can handle contradiction" (Benchmark_game Δ-calculus, IMT, etc.).
- 2025-11-16 (single day): the compute layer.
  - `RAF:979e8a4` Recursive Extraction Engine (REE): regex-then-LLM extractors over repos.
  - `RAF:e94a66a` "Controlled Rupture Compiler – FULLY FUNCTIONAL": `formalism.json`, `dissipation_calculator.py` (`λ(i→j) = λ_j + c·|[Oi,Oj]|`), `phase_portrait.py` (3 attractors J=0/S*/∅, Lyapunov), `inverse_solver.py` (A* beam), `controlled_rupture_cli.py` (5 problem templates). 9 operators.
  - `RAF:d769174` v2.0.0 — 20-operator algebra.
  - `RAF:c1a0969`, `RAF:e8ba603` commutator magnitudes from extracted compositions; `RAF:64be8e5` J'≠0 contradiction taxonomy "from 73,949 mentions"; `RAF:0251683` torsion field.
- Status in this era: the *only* place the algebra is actually computed. It is later treated as "quarry", read-only.

### Era 1 — Cursor-rules Λ-Engine (2025-11-16 → ~2026-01) — `~/dev/lazy-dev/.cursor` (preserved verbatim in `RP/docs/inspirations/lambda-engine/`)
- `lazy-dev` repo: `805c0bd` 2025-11-16 "A start of something awesome" (Cursor boilerplate) → `.cursor` commits 2025-12-09 → `d863cc6` 2025-12-10 "comprehensive Lambda Engine system documentation". Backups `.cursor.backup.before-besai` (2025-11-16), `.cursor.backup.20251209_200506`, `.cursor.backup.v2` (2026-01-21).
- Session artifact `dot-cursor/sessions/session-1764810208.json` = 2025-12-04, prompt `"mode 2"`.
- Shape (`RP/docs/inspirations/lambda-engine/original-lambda-engine.md`, `dot-cursor/`):
  - 14 `.mdc` rules; 8 are `alwaysApply: true` (lambda-operators-unified, adversarial-collaboration, retro/forward-operators, operator-tools, mode-operator-selection, date/time-references).
  - ~57 slash commands (`/goal /plan /spec /implement /halira /attack /detect-state /dissipation …`), `COMMANDS.md`.
  - Hooks: `hooks.json` registers **only** `beforeSubmitPrompt → chat-session-init.sh`, which keyword-scores the prompt with `grep -qiE` regexes ("bug|fix|implement" → Mode 1; "contradiction|paradox|rethink" → Mode 2) and writes `.cursor/.lambda-mode`.
  - Unwired helper scripts: `operator-validation.sh` (bash check of Meta×2, Meta→Non, Non→Para, Ana-terminal; exit 1), `operator-tool-guard.sh` (per-operator tool advice — **always `exit 0`**, i.e. warn-only), `operator-feedback-loop.sh` (appends to a JSON file). None is in `hooks.json`.
  - State detection = hedge-language self-diagnosis; sequences = recipe lookup.
- Retrospective verdict (`RP/docs/FEATURE_INVENTORY.md` §1): "its real mechanism was never tool-blocking: it was a `beforeSubmitPrompt` hook injecting mode/operator guidance into every turn, plus `.mdc` rule files marked `alwaysApply: true`".

### Era 2 — Portable CORE + three-tier packaging (≤2026-08-18 → 2026-08-20) — `/Users/flyingcoder/ai-labs/.cursor/`
- `.cursor/lambda/CORE.md` (2026-08-18): "Portable Core Spec … single source of truth"; adapters (AGENTS.md, CLAUDE.md, Cursor rules) point at it. 7 steps (detect state from hedge words → mode → operators → informal λ → 5 forbidden sequences → HALIRA 7 steps → operating loop). Equation is explicitly "a mnemonic, not a computation"; "No literal arithmetic required"; Output Convention optional. Same text is the autopoetic-agent CORE (`praxis-workflow/ORIGINAL-PROMPT.md` cites `flyingcoder/autopoetic-agent/main/lambda-engine/CORE.md`).
- Packaging consolidation (`.cursor/skills/README-lambda-engine.md`): always-on budget cut to **exactly one** rule (`rules/lambda-engine-operational.mdc`); duplicate `.mdc` bodies deleted and merged into ~10 skills; 3 cognitive-control sub-agents (`.cursor/agents/halira-investigator.md`, `mode1-navigator.md`, `adversarial-reviewer.md`; mirrored as `.codex/agents/*.toml`); `.claude → .cursor` symlink so Claude Code loads the same tree; `.agents/skills/` copy for Codex. "prefer fixing the skill, not restoring always-apply."
- `.cursor/lambda/OPENSPEC-BINDING.md`: Λ-Engine steers thinking *inside* OpenSpec stages (explore/propose → Seed/Para/Ana…; apply → Pro/Kata/Ortho/Latch; foundational contradiction → HALIRA then `/opsx:update`).
- `lambda-pipeline` (a delivery control plane with `lambda init` installing "Lambda cognition pack", `.cursor/lambda/README.md`) was **retired** "because it collided with OpenSpec" (`RP` README at `cd46660`).
- `.cursor/rules/workspace-vs-recursivepraxis.mdc` (2026-08-20): disambiguates "old ai-labs lambda" (CORE, installed, in use) vs "future RecursivePraxis lambda" (not complete); OpenSpec store is delivery SoT; RP tree "is not final".

### Era 3 — Diagnosis via OpenSpec explorations (2026-08-18 → 2026-08-24) — `openspec/explorations/`, `opsx-store/openspec/changes/`
- `recursive-praxis-three-pass/` (2026-08-18, `checkpoint.md`, `findings.md`):
  - "**The cut took everything stateless and left everything stateful** — so the engine is amnesiac by construction of the extraction."
  - `formalism.json`'s "GROUND TRUTH" claim "fails its own test" → per-constant provenance `measured / authored / mnemonic`.
  - Quarry solver's S* penalty is a real inversion at terminal state: objective prefers HALIRA truncated at Step 4 (J=1.244) over full protocol (J=2.476) — "prunes the one step CORE says cannot be skipped". Guard proposed: planner admissible only if `J(HALIRA full) ≤ J(HALIRA truncated)`.
  - "Do not cut Inverse Solver as the Mode 1 planner … objective is a dissipation minimizer while Λ-Engine is a capability maximizer."
- `quarry-lambda-engine-stones/` (2026-08-18): next "stones" to cut: SRE-Φ, Inverse Solver, Δ-calculus, Koriel, TerryCore.
- `lambda-engine-cli-suggestions.md` (2026-08-19): A (vocabulary/CORE-as-commands) vs B (artifact CLI) vs C (praxis learning loop); proposed `lambda sequence` wrapping quarry CLI.
- `opsx: lambda-vocabulary-cli-first-wedge/proposal.md` (2026-08-19): a HALIRA run on that proposal "found a foundational contradiction: shipping InverseSolver output … trains sequence assertion and authored-as-measured theater before CORE's hard grammar exists. The first A-surface wedge must make **rejection** cheap." → ship only `lambda operators` + `lambda check`; defer `sequence`; Praxis verbs fail-closed.
- `opsx: recursive-praxis-problem-model/proposal.md` (2026-08-19): primary problem = **amnesia** (no return edge); secondary = attestation gap, authored-as-measured, no mechanism-eval surface. Root causes R1–R7 (R1 stateful→stateless cut; R2 algebra used as prompt not schema; R4 self-attestation only; R6 quarry S* penalty). 8 success criteria (persisted state, typed traces with a consumer, provenance-gated revision, mechanism evals, capability evals not scoring λ against itself, instruction surface and constants cannot silently disagree, works with no delivery system, reproducible tree).
- `opsx: recursive-praxis-operator-orchestrator-architecture/proposal.md` (2026-08-20): five provenance tiers (`authored, inferred, self-scored, grounded, measured`); `ModelHost`/`ToolHost` ports; first slice `plan/run/inspect/replay/eval/promote`; "Explicitly reject wrapping quarry InverseSolver … never a runtime dependency or planner oracle."
- `twenty-cro-sequence-generation/exploration.md` (2026-08-20): same 20 names, three machines — CORE (agent picks), quarry (beam search), RP (nobody; grammar check only).
- `recursive-praxis-conversation-harness/` (2026-08-20): REE is "a pattern source for cheap gatherers, not a thing to port".
- `opsx: proctor/` (2026-08-24): unrelated sibling — "machine-enforced separation of specification, implementation, and verification".

### Era 4 — RecursivePraxis Gen-1: wedge + orchestrator (2026-08-19 → 2026-08-20)
- `cd46660` (08-19) "fail-closed TypeScript lambda stub": README north-star (Thesis 1 "the operator algebra is a data type … Λ-Engine used the algebra to prompt; RecursivePraxis uses it as a schema"; Thesis 2 second-order learning; four verbs `record → validate → score → revise`, all reserved and throwing; attestation postures Reported/Derived/Enacted; "observer vs runtime" as the primary open fork).
- `5603d18` (08-19, PR #1 from branch `apply/lambda-vocabulary-cli-first-wedge-variant-b`): `src/vocab/operators.ts`, `src/vocab/grammar.ts`, `tests/fail-closed.test.ts`.
- `3ef922e` (08-20): orchestrator `plan/run/inspect/replay/eval/promote`, fake model host, trace storage, promotion flow (implements the orchestrator change).
- `25bd459` (08-20): model-host transports for Anthropic, Claude IDE, Cursor.

### Era 4b — The kernel pivot: `real-lambda-engine` (2026-08-20 → 2026-08-21) — `praxis-workflow/`
- `praxis-workflow/cursor_ai_native_instructions_engine.md` (Cursor chat export, 2026-08-20): "The current lambda-engine … sequence is generated by an LLM … self-labeling plus recipe lookup, not an engine." "A real engine already exists in this folder. Autopoetic Λ-Engine never ran it."
- `praxis-workflow/ORIGINAL-PROMPT.md`: build a "deterministic kernel plus CLI … not another prompt cookbook that self-labels `State: S*`"; port the quarry physics; autopoetic CORE is the "instruction-surface anti-pattern (do not clone as the runtime)"; TDD; two clocks.
- `praxis-workflow@41bb325` (08-20) "initial commit of real-lambda-engine scaffold": `DESIGN.md` kernel/LLM split (state, legalNext, sequence, bind owned by kernel; "Operator meaning this turn" owned by IR + LLM); `bind` fails without an anomaly artifact, `--force` rejected; Mode 2 unlocks only mechanically (`mode1FailureCount >= 2`); `AGENT.md` loop: run `lambda status`/`ir` every turn, execute only from `legalNext`.
- **Reversal worth noting:** this ports the InverseSolver that the 08-19/08-20 OpenSpec changes explicitly rejected as a planner. The S* penalty (`attractor_penalties: J=0 0.1, S* 0.3, void 1.0`) survives unchanged in `RP/src/assets/formalism.json` today, and the `J(HALIRA full) ≤ J(HALIRA truncated)` guard from the `cd46660` README is not implemented anywhere in `RP/src` or `RP/tests` (grep "truncated": no hits). No commit records why the rejection was overridden.
- `ad215b2` (08-21): "port real-lambda-engine dissipation kernel into RecursivePraxis" → `src/kernel/` + `status/sense/step/analyze/solve/diagnose/halira/bind/ir`.
- `86e14cd` (08-21): HALIRA recovery planning; **`lambda init`** generating host-native Claude Code/Cursor/Codex skill+command files "that teach agents to call this CLI".

### Era 5 — Fidelity, honesty, and install surface (2026-08-21 → 2026-09-04)
- Honesty/provenance:
  - `2381d67` align vocabulary with formalism (∅ glyph instead of "void", trace schema 1.2.0, drop "CORE" branding; NOTICE.md logs upstream inconsistencies).
  - `00b8e59` **compile operator sequences into a cognitive execution program** (`src/ir/execution.ts`): kernel authors every computable field; model fills only 3 binding slots; `evidenceRefs.min(1)`; bindings typed "inferred, never measured"; operator class → capability schedule (B/C read-only); λ band → execution budget; normalize runs (`Telo ×5`). Rejects rather than repairs illegal sequences.
  - `990f283` intent workflow: "the agent classifies and renders, and never authors the operator sequence or a D/C pair"; `none` is a valid classification; PARTIAL solve must be reported as not arriving.
  - `caa18ee` degeneracy: 62 of 190 operator pairs closer in (ΔD,ΔC) than the arrival threshold, 33 closer than 0.05 — "for roughly a third of the alphabet … 'which operator' is settled by rounding rather than by meaning"; transition-table selection filter loses on 7/9 cases → not adopted.
  - `1ac6b17` tool-host results validated at the trace boundary (tool may not claim stronger evidence kinds).
  - `db22398` reserved verbs made load-bearing (removing one fails the build).
  - `65390ad` (09-02) fold `effect_vector` into formalism.json and **retract the no-fix policy** → `RP/src/assets/NOTICE.md` "Policy: upstream is inspiration, not a constraint".
  - `2872847` read commutator magnitude |η| instead of binary sign (changes 16 of 400 pairs).
  - `1f609bd` read `algebra_relations` and *report* it — "It reads; it does not enforce" (operators are displacements, not functions; `RP/docs/ALGEBRA_DYNAMICS_SEAM.md` §1–2).
  - `aaaf9e8` attractor prose read (escape operators named in ∅ warnings).
  - `fe0bedd` λ formula correction (see §1a) + solver β/γ/threshold/max-length read from formalism instead of hardcoded.
  - `b816349` adjective table provenance pinned; caller-supplied adjectives must be labelled with a reason.
- Solver correctness: `50665a7` A* frontier ranked `J + h` (terminal distance counted twice) → `g + h`; 3 of 5 templates strictly lower J; beam width live again.
- Settings/hosts/install: `4f1d553` init-scoped settings, Ollama default (later removed); `f68b4ac` 4-step wizard (detect → hosts → scope → generate), per-host adapters, remark managed-block pipeline, **install manifest** for `doctor/sync/uninstall`; `b3c7075` SHA256-verified installers; `4ed3576` Apache-2.0, publishable; `90744f7` `WorkflowDefinition` → typed **Asset hierarchy** (Skill, Command, Agent, Rule, Hook, McpServer) because "That shape can't express a hook, an MCP server, or a rule — all of which a marketplace plugin needs".
- MCP: `1cfeb7a` derive/intentArc primitives; `8cc9cc1` `lambda mcp` stdio server (tools `derive_initial_state`, `plan_arc`, `numbers_for_label`, `verify_arc`, `compose_prompt_policy`), `strictObject` schema that *rejects* a payload carrying D or C ("the enforcement mechanism for 'a free-text intent must never be read directly into a (D, C) pair'"); `ea3069b` MCP spliced into host configs via JSON fragments.
- Rules: `f30bf9d` first always-on rule `no-invented-measurement` — "a rule binds a model even in turns where no RecursivePraxis workflow was invoked".
- Prompt policy: `d4a0cb1` `lambda meta-prompt` (operator chain composed into one prompt).

### Era 6 — Enforcement pivot: hooks replace the model-host engine (2026-09-10 → 2026-09-12)
- `e385184` (09-10): **remove** meta-prompt / prompt-policy composer and `compose_prompt_policy` MCP tool. No rationale in the commit; `FEATURE_INVENTORY.md` §5 only notes that `task`/`gate` are not replacements.
- `c454f38` (09-10): `lambda task` (task templates: commits, docs, meta-prompting, coding, review) and **`lambda gate`**, the first hook: PreToolUse (Claude/Codex) / `beforeShellExecution` (Cursor) blocking a `lambda step --op X` outside `legalNext`; hook-splicing infra (`append`/`ensure` JSON fragment strategies).
- `bf25830` (09-10): `AGENTS.md`/`CLAUDE.md`, `TERMS.md` (→ `THE_IDEA.md`, "the developer's own words"), `docs/FEATURE_INVENTORY.md` audit — headline: `src/engine/*` (named in THE_IDEA as "the lambda engine") was an agent-unreachable nested-model planner unrelated to the gate.
- `f2b4f10` (09-11): **delete** `src/engine/*`, all model transports, `plan/run/inspect/replay/eval/promote`, host/model/secret settings; **add** `lambda inject` (UserPromptSubmit → `additionalContext` briefing of mode, attractor, λ_eff, legalNext, suggested op) and `contextInjection` on/off setting; import the original Cursor corpus under `docs/inspirations/lambda-engine/` "inspiration only". Rationale (FEATURE_INVENTORY §1): the inject hook "is a deliberate, closer mechanization of what the original Cursor rules actually did than `src/engine/*` ever was".
- `0eef7af` tests (499/499 green); `10fc1d4` docs + `docs/20_CONTROLLED_RUPTURE_OPERATORS.md`; `f81666a` remove stale `lambda run` note from the shipped epistemic footer.

### Era 7 — Packaging, observability, outward loop (2026-09-22 → 2026-11-07, largely uncommitted) and emporium (2026-12-09)
- `f917249` (09-22, HEAD of main): HTTP status server (`lambda serve`). In the working tree it is **deleted** again (`D src/cli-commands/serve.ts`, `D src/cli-support/StatusServer.ts`) and replaced by `src/mcp/MetricsServer.ts` (Prometheus counters/histograms, 09-24) + `observability/` (docker-compose Prometheus/Grafana, `mcp-logger.mjs`).
- `observability/mcp-traffic.log` (2026-09-24 → 09-26): 5 Claude Code MCP sessions initialised, `tools/list` served 4 times, **0 `tools/call`**. Small sample, but the only usage evidence on disk: agents saw the tools and did not call them.
- Branch `claude/recursivepraxis-claude-code-plugin-d7d573` `8db7569` (09-26): `docs/superpowers/specs/2026-09-26-recursivepraxis-claude-code-plugin-design.md` — commit a generated `.claude-plugin/` + `skills/` + `hooks/hooks.json` + `.mcp.json` at repo root, self-hosted `marketplace.json`, byte-identical drift test, `HostAdapter.supportsScope()` to retire `lambda init --scope global` for Claude Code; plugin assumes `lambda` on PATH. Not merged.
- Worktree `claude/lambda-mcp-cleanup-d57c64` at `RP/.claude/worktrees/lambda-mcp-cleanup-d57c64`: at `f917249`, clean, zero commits — started, nothing done. Branches `feat/cognitive-stability`, `feat/mnemosyne`, `praxis/demo` have no commits beyond main.
- Uncommitted (files dated 2026-11-04 → 11-07): `lambda loop start|resume|record|integrate` (`src/loop/LoopRunner.ts`, `GitPort.ts`, `RunManifest.ts`; `docs/LOOP.md`) — worktree-per-task, exactly one commit per task, caller-supplied gate exit code, cherry-pick onto a group branch; installed as a `loop` skill/command; `src/init/commands/commit.ts`; generated `.cursor/` install in RP itself (`beforeShellExecution → lambda gate`, matcher `lambda`). `docs/LOOP.md` now calls RP "a plugin for coding agents".
- `praxis-git/` (2026-10-16): a separate Cursor plugin (`.cursor-plugin/plugin.json`, `/commit`, rule, skill, `scripts/branch-decision.sh`) — a deterministic 7-step commit workflow; contains no operator/lambda vocabulary.
- `emporium/` (2026-12-09, `b6522b3` "scaffold Operium plugin marketplace", `59d4936` rename to emporium): one repo, two catalogs (`.claude-plugin/marketplace.json`, `.cursor-plugin/marketplace.json`); only plugin is `emporium-core` (since renamed `lambda-core`) (plan-then-build skill, `/review-diff`, code-reviewer agent, `engineering-baseline.mdc`). `docs/compatibility.md` records: rules `.mdc` are Cursor-only (ignored by Claude Code); hooks formats differ → keep `hooks/claude-hooks.json` and `hooks/cursor-hooks.json`; MCP `.mcp.json` vs `mcp.json` with `${CLAUDE_PLUGIN_ROOT}`/`${CURSOR_PLUGIN_ROOT}`. **No Λ-Engine/RecursivePraxis plugin in it yet.**

### 1a. The λ formula — every stated form, in order

| Where / when | Stated pairwise λ | Notes |
|---|---|---|
| `RAF:e94a66a` commit msg (2025-11-16) | `λ(i→j) = λ_j + c·|[Oi,Oj]|` | no clamp |
| Quarry `formalism.json` `dissipation_rules.formula` | `λ_j_intrinsic + c·min(0.4, |η_ij|)` | clamp around |η| — **never read by quarry code**, whose `lambda_pairwise` implements `min(c·|η|, max)` |
| `.cursor/lambda/CORE.md` Step 4; `.cursor/skills/lambda-engine-formula/SKILL.md` (Era 2) | `λ_j_intrinsic + 0.15 · commutator(Oi, Oj)` | commutator undefined ("commutator **undefined**" — RP README `cd46660`); "No literal arithmetic required" |
| `praxis-workflow/DESIGN.md` (08-20) | `λ_j_intrinsic + 0.15 · min(0.4, |commutator_magnitude|)` | labelled "must match Python, tested for parity" — copied the transposed string |
| RP `src/kernel/dissipation.ts` code (from `ad215b2`) | `λ_j + min(c·|η|, max)` | correct side all along; until `2872847` |η| was binary (sign≠0 → 1.0), so interaction was always exactly 0.15 or 0 |
| **`fe0bedd` (2026-09-04) after** | formalism.json → `λ(i→j) = λ_j_intrinsic + min(c·|η_{ij}|, max_interaction_magnitude)`; docstring fixed | "the two cap the interaction at 0.06 and 0.15 and differ on 328 of 400 pairs. The code is the sound side." No pinned value moved; tests now pin clamp side across all 400 pairs and compare JSON string to the implementation. Also: since `c·|η| ≤ 0.15 < 0.4`, the 0.4 clamp never binds — "faithfully ported, not load-bearing". |

Also wired in `fe0bedd`: solver β=0.7, γ=1.1, distance_threshold=0.12, max_path_length=14 are now read from `formalism.json` (previously hardcoded beside a penalty table that *was* read — "a half-wired block where editing a weight in the formalism moved nothing").

Related correction — solver ranking (`50665a7`): before `frontier key = J + h` (J already includes terminal distance → double count); after `g + h` with g = paid dissipation + attractor penalty.

---

## 2. Design principles that emerged (with recorded reasoning)

1. **Fail-closed by default.** From the first commit ("fail-closed TypeScript lambda stub", `cd46660`): reserved verbs throw; later made structural (`db22398`: "deleting any of them broke nothing, so the reserved namespace … was documentation rather than enforcement"). Kernel `step()`/`bind()` reject illegal moves; `bind` has no `--force` (`praxis-workflow/AGENT.md`). Non-interactive `init` refuses to guess (`f68b4ac`). Installers fail closed on SHA mismatch (`b3c7075`). Exception, deliberately: hooks **fail open** on unparseable payloads so they never block unrelated work (`RP/src/cli-commands/gate.ts` header).
2. **Make rejection cheap before generation is flashy** — the CLI-first wedge (`opsx: lambda-vocabulary-cli-first-wedge/proposal.md`): ship `operators` + `check` (grammar) first; defer sequence generation, because generation without grammar "trains sequence assertion and authored-as-measured theater".
3. **Kernel owns state, legality and sequence; the model only interprets** (`praxis-workflow/DESIGN.md`, `README.md` "Nothing in this engine trusts a model-printed `State: S*`"). Carried through `990f283` (agent never authors the sequence), `00b8e59` (model fills 3 slots only), `8cc9cc1` (MCP rejects D/C input), `f30bf9d` (`no-invented-measurement` rule).
4. **Provenance on every number** — `measured / authored / mnemonic` (three-pass findings; `cd46660` README), later five tiers `authored, inferred, self-scored, grounded, measured` (orchestrator change). In code: bindings typed "inferred"; adjectives carry `adjectiveSource`; effect vectors documented as "generated from operator class … calibrated against nothing" (`50665a7`). "The grand equation stays a mnemonic … Forcing a number out of it is how this becomes astrology" (`cd46660`).
5. **Upstream is inspiration, not a constraint** (`65390ad`; `RP/src/assets/NOTICE.md`; `THE_IDEA.md`; `docs/inspirations/NOTICE.md` "inspirations only and not decisions nor final"). Earlier stance (`fc04ca0`) was the opposite — record contradictions but don't repair copied data "would silently move every computed λ"; retracted 2026-09-02.
6. **Single source of truth + executable consistency checks** — constants loaded from `formalism.json` rather than duplicated (`3a72475`, `65390ad`, `fe0bedd`); prose pinned to code by tests (`fe0bedd` formula string; `b816349` adjective provenance); one JSON fragment definition across install/uninstall/drift (`ea3069b`); plugin bundle byte-identity test (`8db7569`). Matches problem-model success criterion 6 ("Instruction surface and computed constants cannot silently disagree").
7. **Read vs enforce distinction** — algebra relations are read and reported with a caveat, never used to rewrite chains (`1f609bd`, `ALGEBRA_DYNAMICS_SEAM.md` §1–2: "λ is a property of transitions"; "Operators are displacements, not functions"). Three "bugs" withdrawn as category errors.
8. **Measure before adopting** — degeneracy report and selection-filter study (`caa18ee`) kept as inert research instruments; the losing filter not wired in.
9. **Governed, not autonomous** (`bba3aa4`): "The runtime initiates nothing, spawns no agents, schedules no work … A host agent … or a human at the CLI, drives every step."
10. **Not a delivery system** — RP vs OpenSpec boundary (`cd46660` README; `.cursor/rules/workspace-vs-recursivepraxis.mdc`), learned from the retired `lambda-pipeline`.
11. **Install is inert; configuring hosts is explicit** (`cee395b`, `b3c7075`, `docs/INSTALL_ARCHITECTURE.md`); detection only pre-checks boxes, never writes unasked; manifest records what was written; markers prevent clobbering user content.
12. **Mechanize what the original actually did** (`f2b4f10`, FEATURE_INVENTORY §1) — the inject hook replaces static always-on prose with a live, kernel-computed briefing.
13. **Rules for claims, skills for workflows** (`f30bf9d`): always-on rules for things that must hold even when no workflow is invoked; keep the always-on budget tiny (Era 2 README: "exactly one Cursor rule").
14. **Commands are triggered by humans but addressed to agents** (`docs/suggestions/commands-and-skills-split.md` maintainer frame): acceptance test = agent can (1) know when to ask for a sequence, (2) call the verbs, (3) execute the sequence.

---

## 3. State of the art: enforced vs only documented (as of main `f917249` + working tree)

### Actually enforced in code
- Hard sequence grammar in kernel: Meta ≤2 consecutive, Meta→Non, Non→Para, Ana not terminal, Vale must be followed by Kata/Ortho/Telo (`RP/src/kernel/constraints.ts`, `session.ts`); HALIRA Mode-2 program counter (`halira.ts`); `bind` requires non-empty sequence, legal ending and an anomaly artifact (`session.ts`).
- Attractor classification from (D,C) by the kernel, not by the model.
- `lambda compile`: rejects illegal sequences; model bindings require `evidenceRefs ≥ 1` (`src/ir/execution.ts`, `src/adapters/schemas.ts`).
- MCP `derive_initial_state` rejects D/C in input (`src/mcp/tools.ts`, strictObject).
- Host hooks:
  - `legality-gate` (`src/init/hooks/legality-gate.ts`, `src/cli-commands/gate.ts`): blocks (exit 2) **only** a shell call matching `lambda step --op X` where X ∉ legalNext or session bound. Every other tool call is allowed; parse failures allowed. Installed for Claude Code, Codex, Cursor; none for opencode.
  - `context-injection` (`src/init/hooks/context-injection.ts`, `src/cli-commands/inject.ts`, `src/cli-support/session-briefing.ts`): UserPromptSubmit `additionalContext` with mode/attractor/λ_eff/legalNext/suggested op; never blocks; Claude Code + Codex only (Cursor's `beforeSubmitPrompt` has no additive-context field — `docs/CLI_REFERENCE.md`).
- Install integrity: manifest-backed `doctor/sync/uninstall`, managed markers, JSON fragment splicing.

### Only documented / voluntary / not built
- **That the agent reasons with the operators at all.** Skills (`intent`, `derive`, `diagnose`, `task`, `analyze`, `status`, `solve`, `session`, `ir`) are opt-in; the gate only polices agents that *chose* to call `lambda step`. The attestation gap named in `cd46660` (Reported vs Derived vs Enacted) is unresolved — `THE_IDEA.md`: "without a detection mechanism I can never know if the 'AI Agent' actually uses the controlled rupture operators". Usage evidence: 0 MCP tool calls in `observability/mcp-traffic.log`.
- Session state (D,C) only changes via `lambda sense`/`step`; nothing estimates it from real work. `operator-sequence-to-execution-language.md` open Q2: the estimator may belong in the agent, not the kernel.
- Capability schedule (B/C read-only steps) from `compile` is metadata; open Q1 "advisory metadata or hard-enforced by the harness?" — not enforced. `lambda compile` has no skill (FEATURE_INVENTORY §3.9).
- "Praxis workflow step 6 — execute" is "an implicit continuation the model is trusted to do, unenforced by any hook or gate" (FEATURE_INVENTORY §2).
- `no-invented-measurement` and the epistemic footer are prose.
- `algebra_relations` read and reported only.
- Return edge / learning: `record/validate/score/revise` reserved and throwing; `lambda loop record` stores an exit code only (`docs/LOOP.md`). Problem-model success criteria 2–5 unmet.
- S* terminal penalty inversion and the `J(HALIRA full) ≤ J(HALIRA truncated)` admissibility guard: not addressed.
- Effect vectors: class-generated placeholders; ~1/3 of operator pairs indistinguishable (`caa18ee`).
- MCP surface lacks the session tools (`status/step/sense/halira/bind/ir` judged "MCP-worthy" in `docs/CLI_REFERENCE.md` but not exposed; only 5 derive/algebra tools registered in `src/mcp/server.ts`).
- Claude Code plugin packaging: spec only (`8db7569`, unmerged).
- Known debt (FEATURE_INVENTORY §3): `task.ts` clones `diagnose.ts`; duplicate `legalNext` in `constraints.ts`; dead `executionModeForClass`, `CompositeLayout`; stale "seven commands" comments; `THE_IDEA.md` still cites deleted `src/engine/`.

---

## 4. Open problems / unfinished directions (as recorded)

- Observer vs runtime; unit of learning; trace locus; CORE succession (init vector vs overwrite; drift vs decay); revision validation; grounding without delivery; exogenous evals; whether Questioning is an operator (`cd46660` README "Open questions"; `opsx: recursive-praxis-problem-model` Unknowns 1–8).
- Attestation / detection: `THE_IDEA.md` RecursivePraxis section.
- Algebra→dynamics: "What remains unspecified is a relationship from algebraic composition to displacement effects"; first operator selected with no λ signal; commutator/torsion data unevaluated for selection; per-operator effects from torsion parked (35 vs 190 pairs) (`docs/ALGEBRA_DYNAMICS_SEAM.md` §0, §2, §6).
- Upstream NOTICE items still open: skeleton 70% non-antisymmetric; 16 self-contradicting magnitude entries (`src/assets/NOTICE.md` items 2, 5).
- Execution-language: hard vs advisory capability gate; (D,C) estimator scope; run-collapse vs replay (`docs/suggestions/operator-sequence-to-execution-language.md` Open questions). Solver output is "a trajectory in (D, C) space, not a program" (`Telo ×5`); prefer interactive `sense → ir → step`.
- Content model: commands vs skills split; four proposed commands `/praxis-explore|debug|polish|commit` (`docs/suggestions/commands-and-skills-split.md`); generated-file inventory (`generated-file-inventory.md`); Commander adoption (`commander-as-cli-framework.md`).
- Upstream relationship action items A1–A16 (lineage manifest, `OperatorEvidenceRecord`, Python–TS characterization suite, candidate-algebra packages, promotion record) (`docs/explorations/recursive-ai-framework-upstream-action-items.md`).
- `docs/explorations/RecursivePraxis_Roadmap.md` phases 5–10 (observable, recursive evaluation, praxis memory, test harness, cost) — mostly unbuilt.
- `docs/suggestions/suggested-human-ai-lambda-flow.md`: the canonical scenario (zero-touch deploy vs mandatory two-person sign-off) → agent derives intent → lambda returns sequence + meanings → agent writes instructions. Note: `990f283`'s intent skill says a contradiction between two stated requirements is *not* among the diagnose templates (`none` is valid) — i.e. the flagship contradiction scenario has no template.
- Quarry stones not yet cut: SRE-Φ, Δ-calculus (attestation scorer), Koriel, TerryCore.
- Plugin packaging (`8db7569`), MCP cleanup (empty worktree), `lambda loop` (uncommitted), emporium has no Λ plugin.

---

## 5. Lessons for a Claude Code / Cursor plugin that enforces this architecture

What was tried, chronologically, and how it fared:

| Mechanism | Where tried | Outcome |
|---|---|---|
| Many always-on rules (8 `alwaysApply`) + ~57 commands | Era 1 Cursor | Worked as context priming; bloated; consolidated in Era 2 to 1 always-on rule + on-demand skills. Rules are Cursor-only (`emporium/docs/compatibility.md`). |
| Keyword-regex mode detection in `beforeSubmitPrompt` | Era 1 `chat-session-init.sh` | Shallow heuristic; replaced by kernel-computed state. |
| Bash validators/tool-guards | Era 1 scripts | Never wired into `hooks.json`; tool-guard was warn-only (`exit 0`). Lesson: unwired enforcement = documentation. |
| Sub-agents per mode (halira-investigator, mode1-navigator, adversarial-reviewer) | Era 2 | Kept thin ("load skills, do not paste tables"); useful isolation for heavy Mode 2; RP `AGENTS` registry is empty today. |
| Nested model-host orchestrator (`plan/run/…`) | `3ef922e` → deleted `f2b4f10` | Unreachable from agent surface; not a port of anything the original did; deleted. Lesson: don't run a second model inside the plugin; govern the host agent instead. |
| Deterministic kernel CLI + skills that tell the agent to call it | `ad215b2`, `86e14cd` | Works when invoked; invocation is voluntary. |
| MCP server | `8cc9cc1` | Good for typed, schema-rejecting inputs (strictObject; pass the whole schema, not `.shape`, or unknown keys are stripped before rejection). Observed 0 calls in captured sessions. MCP cannot inject before a turn or block a tool. |
| Always-on rule for claims | `f30bf9d` | Right tool for "must hold even when no skill is loaded"; still prose. |
| Prompt composer (meta-prompt) | `d4a0cb1` → removed `e385184` | Removed without recorded rationale. |
| PreToolUse legality gate | `c454f38` | Real blocking (exit 2) but scoped to `lambda step` only; fails open. Same body serves Claude/Codex (`tool_input.command`) and Cursor (`command` at root) — must parse both or Cursor silently passes everything. |
| UserPromptSubmit context injection | `f2b4f10` | Closest match to original mechanism; live kernel briefing every turn; Claude Code/Codex only (Cursor lacks additive context). |

Takeaways:
1. **Hooks are the only non-voluntary surface.** Skills, commands, MCP and rules all depend on the model choosing to comply. Enforcement that should hold must live in `UserPromptSubmit` (inject state) and `PreToolUse` (block), with the kernel as the authority. Extend the gate beyond `lambda step` if the goal is to constrain real work (e.g. the read-only capability schedule for B/C operators — currently open Q1).
2. **Inject computed state, not static doctrine.** The progression always-on prose → single stub + skills → kernel-computed briefing is the clearest win in the history.
3. **Keep the kernel authoritative and the plugin thin.** The plugin spec (`8db7569`) keeps the `lambda` binary on PATH and generates plugin files from one placement definition with a byte-identity test — a good pattern for emporium.
4. **Per-host divergence is real:** Claude Code (plugin `hooks/hooks.json`, `.mcp.json`, skills auto-discovered; manifest need not list them per `8db7569`), Cursor (`beforeShellExecution`, `beforeSubmitPrompt` can't add context, `.mdc` rules, `mcp.json`), Codex (`.codex/hooks.json`, `~/.agents/skills/`), opencode (JS plugin, no config hook). Keep separate hook files per host.
5. **Reject inputs that would let the model invent measurements** (D/C, operator sequences) at the schema level; label everything else's provenance.
6. **Make rejection cheap first** (grammar check / gate) before shipping generators.
7. **Measure usage.** The metrics server + traffic log revealed non-use; a plugin should log whether the hook-injected guidance is followed (the attestation problem), otherwise the architecture is unfalsifiable.
8. **Watch the planner objective.** If the ported solver is used to recommend sequences, the S* penalty inversion and the HALIRA-truncation issue (three-pass findings) are still live and contradict the "contradiction-as-fuel" thesis (the objective penalises S* 3× more than J=0 at the terminal state).
9. **Don't let a delivery workflow and the cognition layer collide** (lambda-pipeline vs OpenSpec); bind Λ stages to the host workflow (OPENSPEC-BINDING pattern) rather than replacing it.
