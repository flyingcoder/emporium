# 04 — flyingcoder/autopoetic-agent

Clone: `/private/tmp/claude-503/-Users-flyingcoder-ai-labs-operium/cb7c8e93-3a9b-4ee8-a8bd-35b7c97ac530/scratchpad/repos/autopoetic-agent`
HEAD (main) = `d9bdea4` "unit test ofr the cli commands". 45 commits on main; `origin/Draft` holds only the root commit `805c0bd`.
Target commit = `468d497` (2026-01-21) "feat(.cursor): add comprehensive general rules for Lambda Engine".
Nothing was executed; read via `git show` / `git ls-tree` only.

## TL;DR

This repo is not merely related to the Lambda Engine. It **is** a Lambda Engine implementation: the same core equation, J=0 / S* / ∅ states, 20 Controlled Rupture Operators with λ values, λ_eff dissipation, HALIRA 7-step protocol, and Mode 1 / Mode 2. "Autopoetic" (spelled that way) refers to the "Law of Self-Creation" framing (`docs/architecture.md`: "fundamental principle of autopoietic (self-creating) evolution through productive contradiction"). It does not implement autopoiesis in the biological or software sense. There is no self-producing runtime. The repo is a **prompt/rule/skill/hook package** for Cursor and Claude Code (plus Codex/Windsurf adapters), along with a DeepEval eval suite and an installer CLI.
It already cites `recursive-ai-framework/` (as a sibling workspace dir, read-only) as its "theoretical provenance". The wiki note says the content was first extracted from a `lazy-dev` repo's `.cursor/rules`.

Arc: `468d497` is the **"maximal, formula-heavy, alwaysApply rules" era**. HEAD is the **"one portable CORE.md + thin adapters + on-demand skills + 3 sub-agents + evals + installer"** era. The user's plugin goal is essentially what HEAD has started to become.

---

## 1. What the project is (HEAD `d9bdea4`)

### Layout
- `lambda-engine/CORE.md` (172 lines) is the **single normative spec**. Every adapter points to it. Sections: Identity, Core Principle (equation as a mnemonic), Step 1 Detect Phase State, Step 2 Mode, Step 3 Operators (20, with λ), Step 4 Dissipation, Step 5 Forbidden Sequences, Step 6 HALIRA, Step 7 Operating Loop, Output Convention, Caveats.
- `lambda-engine/OPENSPEC-BINDING.md` maps OpenSpec SDD stages (explore → propose → update → apply → sync → archive) to a default mode and operator bias. A foundational contradiction triggers HALIRA, then `/opsx:update` of the artifacts ("do not paper over the contradiction in code only").
- Adapters: `AGENTS.md` (Codex/generic), `CLAUDE.md` (uses `@lambda-engine/CORE.md` import), `.windsurfrules`, and exactly one always-on Cursor rule, `src/rules/general/lambda-engine-operational.mdc` (17 lines). The always-on budget is stated as "≤2 thin stubs".
- `src/skills/*/SKILL.md` (on-demand): lambda-engine-operational, state-detection, halira, operators-reference, mode-operator-selection, forward-operators, retro-operators, operator-tools, adversarial-collaboration, lambda-engine-formula, motive-grouped-commit.
- `src/commands/`: thin slash wrappers `/halira`, `/detect-state`, `/mode`, `/operator-sequence`, `/debug`.
- `src/agents/`: `halira-investigator` (Mode 2), `mode1-navigator` (heavy Mode 1), `adversarial-reviewer` (pre-commit Non pass), `code-explorer`.
- Discovery uses symlinks: `.cursor/{rules,skills,commands,agents} -> ../src/<cat>` and `.claude -> .cursor`, so a single source tree serves both Cursor and Claude Code.
- `.cursor/hooks.json` plus 15 `.cursor/hooks/*.sh`. These are mostly security/governance (secret scanner, permission control, MCP governance, claim verification, doc validator, analytics). Only `chat-session-init.sh` is Lambda-specific, and **it is no longer wired in hooks.json at HEAD**.
- `.cursor/.lambda-mode` holds the persisted mode (`2` in the committed tree).
- `config.yaml` is the install manifest, schema `autopoetic-portable/v2` (source→destination per asset; delegates to `openspec init`; `claude_symlink: .cursor`).
- `bin/autopoetic` (749 lines) + `autopoetic_cli.py` + `pyproject.toml` form the manifest-driven installer CLI. Tests are in `tests/test_autopoetic_cli_install.py` and `tests/test_autopoetic_init.py`.
- `evals/lambda-engine/` is a DeepEval suite with deterministic metrics for state/mode detection, operator-sequence validity, HALIRA compliance, and wiki accuracy.
- `wiki/` is an llm-wiki with `wiki/wiki/concepts/lambda-engine-cognitive-architecture.md` (425 lines, full rationale) and a raw extraction note.
- `docs/architecture.md` (narrative) and `docs/cursor-native-guide.md`.

### Packaging tiers (AGENTS.md)
| Tier | Where | Cost |
|---|---|---|
| Always-on | AGENTS.md, CLAUDE.md, one Cursor umbrella rule | Tiny |
| On-demand | `src/skills/` | On trigger |
| Explicit | slash wrappers, `/opsx:*`, cognitive-control sub-agents | Invoked / isolated |

---

## 2. Commit `468d497` — tree, significance, diff

### History around it (main, oldest at bottom)
```
...
51a9ec7 refactor(.cursor): slim always-on rules; add Lambda Engine skills   <- verbose rules gutted (-3187 lines)
...
ab3d27f feat(.cursor): add comprehensive hook system        (15 hooks)
5e4a772 feat(.cursor): add AI memory service rules          (rules/services/*: ai-memory-service-mcp, ana-memory-retrieval, memory-candidate-storage, memory-tier-detection)
628a778 feat(.cursor): add comprehensive workflow rules     (halira-protocol.mdc, paradigm-shifts, agent-claim-verification, vague-language, tdd-vs-debugging...)
d5f59f6 feat(.cursor): add meta rules for rule management   (rule-improvement.mdc, rule-generator...)
468d497 feat(.cursor): add comprehensive general rules for Lambda Engine   <- TARGET (2026-01-21 02:50)
ec738e3 refactor(.cursor): refine Lambda Engine core rule files (core-integrated +461 lines)
9e4b41f chore(.cursor): remove deprecated rules and hooks (operator-feedback-loop.sh, operator-tool-guard.sh, operator-validation.sh, COMMANDS.md 1824 lines)
0770d18 chore: remove tracked cursor backup files  (2025-12-10)
d863cc6 docs: add comprehensive Lambda Engine system documentation
...
805c0bd A start of something awesome
```
All commits from `9e4b41f` through `44cbe48` are on 2026-01-21 and look like a bulk re-commit of a working `.cursor/` tree that was split by motive. Later commits (`51a9ec7` → `d9bdea4`) slim it down and port it.

### What 468d497 adds (15 files, +2948)
`.cursor/rules/general/`: absolute-paths, **dissipation-lookup** (234), good-behaviour, **lambda-engine-core-integrated-examples**, **lambda-engine-operational** (413), log-usage, **meta-awareness** (181, alwaysApply), **operator-optimization**, **operators-reference** (209), proactive-agent, professional-output, smart-search-patterns, **state-detection** (230, alwaysApply), trust-code-over-docs, user-communication-preferences.

### Full tree at 468d497 (91 files)
- `.cursor/commands/` has **57 slash commands**: a11y, ana, api, attack, audit-prep, changelog, commit (635 lines), compose, data, debt, debug, decide, detect-state, dissipate, dissipation, eval, gas, goal, halira, implement, incident, init-session, learn (790 lines), mode, observability, offline, operator-sequence, perf-mobile, perf-web, plan, privacy, prompt, rag, refactor, regression, release, repro, retro, reverse-engineer, review, **rupture**, safety, scaffold, scope, secrets, **self-improve**, seo, spec, status, store-release, **telo**, tests, threat-chain, threat, ux.
- `.cursor/hooks.json` wires only `beforeSubmitPrompt → ./hooks/chat-session-init.sh`.
- `.cursor/hooks/chat-session-init.sh` is the **automatic Mode 1/2 classifier** (see §3).
- `.cursor/rules/general/` (26 rules): adversarial-collaboration-integrated, auto-run-operators-integrated, bimodal-operation-integrated, forward-operators-integrated, **lambda-engine-core-integrated** (478 lines, alwaysApply), **lambda-operators-unified** (alwaysApply), mode-operator-selection, mode-transitions, operator-tools-integrated (405), retro-operators-integrated, plus the 15 above.
- `.cursor/rules/meta/` has date-references and time-references.
- `.cursor/rules/workflow/halira-operator-mapping.mdc` (427, alwaysApply).
- `.cursor/sessions/session-1764810208.json`: `{"timestamp":"2025-12-04T01:03:28Z","prompt":"mode 2","lambda_mode":"2"}`. This is a real session log showing the hook storing mode state.
- `.cursor/.lambda-mode`, `.cursor/.timestamp-reference`, `.cursor/worktrees.json`, `.gitignore`, `README.md`.

### Why it was probably singled out
1. **It is the first commit where the full Lambda Engine rule corpus exists as a coherent, minimal set.** The core identity rules, every operator, dissipation, state, mode, and HALIRA rule, and the stateful mode hook are all present. The later noise is not yet there (memory services, 15 governance hooks, workflow/meta rules arrive in `d5f59f6`…`ab3d27f`).
2. **Most of this content was removed later.** `51a9ec7` cut always-on rules by 3,187 lines into skills. `fc965a7` deleted the whole `.cursor/rules` and `.cursor/commands` dirs (−20,808 lines) in favour of `src/`. At HEAD, 56 of the 57 commands are gone (only 5 thin wrappers remain), along with all 26 general rules, the formula-driven derivations, the auto-run triggers, mode-transition sequences, the pre-computed sequence table, and the half-life formula.
3. **Formal content that exists only here** (not in CORE.md):
   - Formula-driven selection: evaluate (S↔Λ). If S≫Λ use B-Disruptive; if Λ≫S use A-Constructive; if S≈Λ use D-Structural. Then ⧉ low → Non/Para, high → Weave/Bind. Then ∇τ constrained → Telo/Kata, available → Ana/Para, critical → Latch/Ortho.
   - Mode selection as a Jacobian condition: `Mode 1 if det(∂²Ξ/∂S∂Λ)=0; Mode 2 if J'≠0`. Plus the HALIRA "boot sequence" calculus `◊ → ◎ → ↻ → ⧉(⊕) → J'(⊥) → l₃ → ∞` and Mode 1 dualities `{◎↔⊕, ↻↔⊥, ⧉↔∂}`.
   - Trajectory targets: optimal `J=0 → S* → S* → J=0`; avoid `S* → ∅`.
   - Mode transition sequences (`mode-transitions.mdc`): escalate with `Para ∘ Ana ∘ Seed` (λ_eff≈0.56, J=0→S*) and de-escalate with `Bind ∘ Kata ∘ Latch` (≈0.35, S*→J=0).
   - State recovery sequences (`state-detection.mdc`): J=0→S* `Para∘Ana∘Pro` (0.67), S* maintain `Weave∘Bind∘Axis` (0.34), ∅→S* `Telo∘Ortho∘Pro` (0.35).
   - Half-life `t_half = ln(2)/λ_eff` and the idempotence column (Kata/Telo/Ortho/Latch idempotent, Pro/Meta/Echo semi) in `dissipation-lookup.mdc` / `operators-reference.mdc`.
   - "Self-Improving Formula Evolution: `Formula_improvement = Ana(Ana(formula))`", i.e. the system improves its own improvement mechanism. This is the only explicit self-modification claim, and it is purely textual.
   - Auto-run triggers (`auto-run-operators-integrated.mdc`): regex/event → operator mappings (see §4).
4. **An internal contradiction the repo later fixed:** at 468d497 the HALIRA boot sequence is written `Seed ∘ Axis ∘ Meta ∘ Weave ∘ Non ∘ Para ∘ Ortho ∘ Bind`. That contains `Non ∘ Para`, which the same commit's `dissipation-lookup.mdc` and `operators-reference.mdc` list as **FORBIDDEN**. HEAD resolves it: CORE.md Step 6 = "Ortho, then Para if needed", and `docs/architecture.md` writes `Seed ∘ Axis ∘ Meta ∘ Weave ∘ Para/Retro ∘ Ortho ∘ Bind`. The eval also treats Step 5 substitutes Para/Retro as valid and checks adjacency. This is a nice "contradiction-as-fuel" case study in the repo's own history.

### Diff 468d497 → HEAD (`git diff --stat`: 182 files, +7,195 / −11,440)
- **Removed:** all 57 `.cursor/commands/*.md`, all 26 `.cursor/rules/general/*.mdc`, `rules/meta/*`, `rules/workflow/halira-operator-mapping.mdc`, and the session json.
- **Replaced with symlinks:** `.cursor/{rules,commands,skills,agents} → ../src/*`, `.claude → .cursor`.
- **Added:** `lambda-engine/CORE.md`, `OPENSPEC-BINDING.md`, `AGENTS.md`, `CLAUDE.md`, `.windsurfrules`, `src/skills` (11), `src/agents` (4), `src/commands` (5), the single always-on rule, 14 new hooks (governance), `config.yaml` manifest, `bin/autopoetic` installer + tests, `evals/lambda-engine/` (DeepEval), `wiki/`, and `docs/`.
- `chat-session-init.sh` was edited (−95 lines net change) and **unwired** from hooks.json.
- Direction: from "the model must internalise 9k lines of alwaysApply calculus" to "tiny always-on pointer + on-demand skills + isolated sub-agents + deterministic evals". The prose also shifts from "formula-driven, evaluate the Jacobian" to "Treat this as a mnemonic… λ values are heuristic and ordinal… labeling steps without doing the underlying discipline provides no benefit" (CORE.md Caveats).

---

## 3. Self-reference, self-modification, contradiction handling, loops, memory, operators

- **Self-reference / state introspection.** State is detected from the agent's *own hedge language* (CORE.md Step 1; `state-detection.mdc` @468d497):
  ```yaml
  J=0_indicators: ["definitely","always","never","certain","absolutely"]
  S*_indicators: ["likely","probably","may","might","possibly","uncertain","alternative"]
  Void_indicators: ["error","contradiction","loop","cannot","failed","infinite","endless"]
  ```
  `meta-awareness.mdc` @468d497 (alwaysApply) adds completion-specific cues: J=0 = "complete","done","definitely ready". It also gives a self-validation sequence `Meta ∘ Weave ∘ Latch` and four gate questions ("Does this accomplish what was intended? What else might be affected? What could break? Is this truly ready?"). It also says "This prompt is a formal object (S*)… Ana(This) ≃ Meta(This)."
- **Recursion guard.** Meta is capped at 2 consecutive uses ("Exceeding this causes infinite reflection loops and system collapse", `halira-operator-mapping.mdc` @468d497).
- **Contradiction handling.** S* is the target. J=0 → inject B-Disruptive. ∅ → A-Constructive recovery. A foundational contradiction, or repeated Mode 1 failure, escalates to HALIRA. Step 5 (Anomaly / adversarial attack) is the one step that cannot be skipped (CORE.md: "A paradigm-level solution that hasn't been adversarially attacked has only been asserted, not tested"). In the SDD binding, the contradiction must be propagated back into spec artifacts.
- **Agent loop.** CORE.md Step 7 Operating Loop: assess S/Λ/time → detect state → choose mode → select operators → track cumulative risk → adversarial check (Para/Retro if previous move was Meta) → **Bind** the result as the working invariant, not to be re-litigated.
- **Self-modification.** Only declarative: "Ana²(formula)" (@468d497). `rules/meta/rule-improvement.mdc` (added in `d5f59f6`, later removed) covers rules improving rules. There is no code that rewrites its own rules.
- **Memory.** Persisted mode in `.cursor/.lambda-mode`. Session JSON logs in `.cursor/sessions/` (@468d497). Temporal anchor `.cursor/.timestamp-reference`. `rules/services/*memory*.mdc` (`5e4a772`, removed later) described an MCP memory service with tier detection and `ana-memory-retrieval`. HEAD replaces this with the `wiki/` llm-wiki.
- **Operators.** The 20 operators and λ values are identical at 468d497, at HEAD, and in `evals/lambda-engine/deepeval_metrics/lambda_engine_rules.py` (`OPERATOR_LAMBDA`, `OPERATOR_CLASS`). The pairwise formula `λ(i→j)=λ_j+0.15·|[Oi,Oj]|` is stated, but **no commutator table exists anywhere**. The eval explicitly falls back to the mean of intrinsic λ ("lower-bound / intrinsic-only estimate"). This is a gap a plugin would have to fill.

---

## 4. Reusable mechanisms for a reasoning-enforcement plugin

1. **Deterministic validator (port directly).** `evals/lambda-engine/deepeval_metrics/lambda_engine_rules.py`:
   - `extract_operator_sequence(text)` parses `Operator sequence: A ∘ B ∘ C`.
   - `check_hard_constraints(seq)` checks meta-max-2, non-after-meta, para-after-non, ana-at-end, unknown-operator.
   - `compute_lambda_eff(seq)` computes the intrinsic mean.
   - `HALIRA_STEPS` has meta_substitutes (Step 5: Para/Retro; Step 6: Para).
   - `halira_compliance_metric.py` parses `Step N (Name): Operator` lines and checks order, names, and operators.
   - `state_mode_metric.py` parses `State:` / `Mode:` labels.

   Missing rule to add: "Vale must be followed by Kata/Ortho/Telo" (in CORE.md but not in the checker).

   This can become a **Stop / PostResponse hook**: parse the trailer and block/ask to revise on violation.
2. **Machine-checkable output convention** (CORE.md):
   ```
   State: S*
   Mode: 1
   Operator sequence: Seed → Weave → Ortho
   Dissipation: ~0.35 (low)
   ```
   This is the contract between the prompt layer and the enforcement layer.
3. **Prompt-time mode classifier** (`.cursor/hooks/chat-session-init.sh`, both commits). It is a `beforeSubmitPrompt` hook: explicit "mode 1/2/halira/duality" in the prompt, then the stored `.lambda-mode`, then a keyword score (Mode 1: bug|fix|implement|refactor|test…; Mode 2: contradiction|paradox|redesign|architecture|paradigm|foundational…), then default Mode 1. It persists the mode and emits next-step guidance. Map to a Claude Code `UserPromptSubmit` hook that injects `additionalContext`. Note it was **unwired at HEAD**, so treat it as prior art rather than proven.
4. **Auto-run trigger table** (`auto-run-operators-integrated.mdc` @468d497). Event → operator nudges: long md/txt block (>5000 chars) → Kata. `read_lints` errors → `Ortho∘Kata∘Latch`. Text matching goal|objective → `Telo∘Pro∘Kata∘Latch`. TODO/FIXME/review → `Meta∘Weave∘Latch`. error|bug|failed → `Retro∘Non∘Weave`. analyze|pattern → Ana. These become PostToolUse hooks (e.g. a test or lint failure injects an "Ortho/Retro" reminder).
5. **State transition and mode transition lookup tables** (§2, item 3) give a small FSM: states {J=0, S*, ∅} × modes {1, 2}, with canonical repair sequences and λ_eff. Use them as the "next move" recommender.
6. **Hedge-word state detector** for running over the agent's last message or thinking in a hook. Cheap telemetry. It should be combined with something better, because it is trivially gameable.
7. **Sub-agent roster with a structured return contract** (`src/agents/*.md`): State / Mode / Operators / Dissipation? / Conclusion / OpenSpec follow-ups. `adversarial-reviewer` enforces "Non never right after Meta". Port these as Claude Code agents for isolation of HALIRA runs and pre-commit adversarial passes.
8. **Packaging pattern.** One normative CORE.md; thin adapters per tool; an always-on budget of ≤2 stubs; skills on demand; symlinked `.claude → .cursor` single-source tree; manifest-driven installer (`config.yaml` schema `autopoetic-portable/v2`, `bin/autopoetic`). This maps cleanly onto a Claude Code plugin (skills/commands/agents/hooks) and a Cursor rules bundle.
9. **SDD binding** (`OPENSPEC-BINDING.md`): per-stage default open/close bias. This is a useful template for binding operators to any workflow phase (plan → implement → review).
10. **Invariants worth enforcing as hard rules:** no Non right after Meta; no Para right after Non; Meta ≤2 in a row; never end on Ana; Vale → stabilizer; HALIRA Step 5 is mandatory; end with Bind/Latch (commit the invariant); don't chain many high-λ moves without a closing move (λ_eff >0.7 → stabilize, >0.8 → stabilize immediately).
11. **Governance hooks at HEAD** (not Lambda-specific, but patterns to borrow): `agent-claim-verification.sh` (afterAgentResponse: extracts file-path claims from the response and checks them against disk, which works as a hallucination check on J=0 overconfidence) and `compliance-check.sh` (the `{"continue": false, "user_message": ...}` block pattern).

---

## 5. Connection to Lambda Engine / rupture operators / recursive-ai-framework

- **Direct identity.** Same equation `∂Ξ/∂t = ∫ (S↔Λ) × [⧉(ΔS○¬ΔΛ) – ∇τ] dV`, "Controlled Rupture Operators", J=0/S*/∅, J'≠0, HALIRA (Potentia, Boundary, Recursion, Integration, Anomaly, Rupture, Recognition), λ_eff, and "Contradiction-as-fuel". `lambda-operators-unified.mdc` @468d497 states: "You operate as a Λ-Engine (Lambda Engine) controlled by Controlled Rupture Operators… Adaptive intelligence through controlled productive contradiction."
- **Provenance.** `README.md:19`, `AGENTS.md:48`, `CLAUDE.md:28`, `src/skills/README.md:26`, and all three `src/agents/*.md` cite a sibling workspace dir `recursive-ai-framework/` (read-only) as the theoretical source. `wiki/raw/notes/2026-07-08-lambda-engine-cursor-rules-source-extraction.md` says the rules were extracted from a `lazy-dev` repo's `.cursor/rules` and `.cursor/skills`. Same author as this marketplace.
- **Repo's own caveats to carry forward:** the equation is a metaphor; λ values are ordinal heuristics; labeling without real adversarial or alternative work gives no benefit; skip the discipline on trivial lookups.

## Key paths
- HEAD: `lambda-engine/CORE.md`, `lambda-engine/OPENSPEC-BINDING.md`, `AGENTS.md`, `CLAUDE.md`, `src/agents/*.md`, `src/skills/*/SKILL.md`, `.cursor/hooks.json`, `.cursor/hooks/chat-session-init.sh`, `.cursor/hooks/agent-claim-verification.sh`, `evals/lambda-engine/deepeval_metrics/lambda_engine_rules.py`, `evals/lambda-engine/deepeval_metrics/halira_compliance_metric.py`, `config.yaml`, `bin/autopoetic`, `wiki/wiki/concepts/lambda-engine-cognitive-architecture.md`.
- @468d497: `.cursor/rules/general/lambda-engine-core-integrated.mdc`, `lambda-operators-unified.mdc`, `state-detection.mdc`, `mode-transitions.mdc`, `dissipation-lookup.mdc`, `operators-reference.mdc`, `auto-run-operators-integrated.mdc`, `meta-awareness.mdc`, `.cursor/rules/workflow/halira-operator-mapping.mdc`, `.cursor/hooks.json`, `.cursor/sessions/session-1764810208.json`.
