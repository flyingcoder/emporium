# Lambda Core — specification

**Version** 0.2 (draft; implemented by `lambda-core` 0.3.0) · **Date** 2026-12-09 · **Status** normative for everything it covers. Where this document and [docs/lineage/](../lineage/README.md) disagree, this document wins.

Every statement here is tagged with what kind of claim it is:

| Tag | Meaning |
|---|---|
| **[Fact]** | Verified in code, in platform documentation, or in published research. |
| **[Decision]** | A design choice made for Lambda Core. It can change, but only by editing this document. |
| **[Hypothesis]** | Something Lambda Core expects to be true and must test ([§9](#9-research-questions)). No product claim may rest on it until it is tested. |
| **[Open]** | Not decided yet. |

## 1. Vision

**Lambda Core lets a coding agent declare work finished only when observable evidence supports it, and steers the agent back toward that evidence when its work goes wrong.**

**What it is:**
- a deterministic, **evidence-gated** controller that sits around a coding agent;
- it reads what the agent actually does (edits, commands, exit codes, commits);
- it derives the agent's working **condition** from those events;
- it prescribes a concrete **intervention** when the condition calls for one;
- it **gates finalisation** (claiming done, committing) on evidence the plugin itself observed.

**What it is not:**
- A model of the agent's hidden reasoning. Lambda Core never claims to measure what the agent "thinks" [Decision; Brief §2.6].
- A vocabulary the agent must recite. Self-reported reasoning labels are unfaithful and easy to game [Fact: Turpin 2023; Chen 2025; Baker 2025]. Lambda Core checks events, not narration.
- A workflow. Lambda Core runs inside whatever delivery workflow a project uses. It ships no lifecycle commands of its own [Decision].

**Why it is distinct from its parents** [Fact, from the 2026-12-09 lineage analysis]:
- Lambda Engine is prose that the agent may or may not follow.
- RecursivePraxis has a correct kernel, but it only governs agents that choose to call it. Its MCP server received zero tool calls in recorded use.
- Neither parent has any evidence that it improves task outcomes over a baseline.

Lambda Core moves authority into hooks the agent cannot skip, and judges itself by task outcomes against an agent without Lambda Core.

## 2. Principles

1. **Observe, don't ask.** State comes from events the host reports. When the agent does report something itself (open questions, "cannot verify"), it is tagged `self-reported` and can never satisfy a gate on its own.
2. **Claims are cross-checked.** Every command or test the agent cites as evidence must match an event in the log. A citation with no matching event is a violation.
3. **Interventions are concrete.** A briefing says what to do ("the same test failed 3 times with the same error; change hypothesis or ask the user"), not an abstract state name.
4. **Quiet by default.** Nothing is injected when there is nothing to say. Turns with no edits, no commits and no completion claims are left alone.
5. **Never trap the agent.** Every block names the missing evidence and the legal ways forward. A turn is blocked at most once. Lambda Core fails open, and logs that it did, when its own code errors. An explicit "cannot verify, because …" escape always exists.
6. **Every number has a provenance.** Each constant is labelled `authored`, `calibrated` or `measured`. Nothing authored is ever presented as a measurement.
7. **Outcome is the judge.** A component stays in the core only if the evaluation in [§8](#8-evaluation) shows it helps, or it is a necessary dependency of one that does.

## 3. Lineage: what was kept and what was changed

Full history is in [docs/lineage/](../lineage/README.md). Summary [Decision]:

| Inherited concept | Lambda Core treatment |
|---|---|
| Kernel/LLM split: the model proposes, the kernel decides (RP) | **Kept.** It is the foundation. |
| Fail-closed legality: illegal moves are never offered (RP) | **Kept**, applied to finalisation instead of operator steps. |
| "Never self-label state"; state derived from signals (RP) | **Kept and made stricter.** No model-supplied numbers at all, including RP's `uncertainty` scalar. |
| "Attack before bind": finalisation needs an anomaly artifact (RP, CORE) | **Changed.** The attack must be an **executed probe**, not a label. |
| Provenance tiers (RP) | **Kept** (Principle 6). |
| Grounded reasoning rules: paradox-lift, four-valued claims, record why an approach failed, no cross-level substitution, no agent audits itself (corpus, via the lineage pack's §4) | **Kept** as skill content. Paradox-lift and four-valued claims drive the `Conflicting` condition. |
| Three regimes J=0 / S* / ∅ | **Replaced** by observable conditions (§4.2). The thermostat idea survives as the condition → intervention table. |
| (D, C) plane, λ, λ_eff, commutator matrix, basin percentages | **Rejected.** They are authored, never gate anything in RP, and have no evidence behind them. |
| 20 Controlled Rupture Operators, H1–H5 grammar, HALIRA | **Experimental module** (§5.6). They are not part of the core and not mandatory. They are promoted only on ablation evidence. |
| Hedge-word state detection (CORE) | **Rejected.** "error", "failed" and "cannot" are normal vocabulary for a coding agent, so the signal misfires. |
| Mode 2 after 2 failed finalisations | **Changed.** Escalation is triggered by an observed `Looping` or `Conflicting` condition that persists after its intervention (§4.3). |

## 4. Core model

### 4.1 Events

Lambda Core's state is a fold over an append-only, per-session **event log** [Decision]. Every event is produced by a hook from host data. None comes from model text, except the `self-reported` kinds, which are tagged as such.

| Event | Source | Fields |
|---|---|---|
| `edit` | PostToolUse `Edit\|Write` (Claude); `afterFileEdit` (Cursor) | path, content hash after, is_test_file |
| `command` | PostToolUse / PostToolUseFailure `Bash` (Claude); `postToolUse` `Shell` (Cursor) | command, class, outcome (`pass` / `fail` / `unknown`), error fingerprint, tests collected (if parseable) |
| `commit_attempt` | PreToolUse `Bash` matching a VCS commit or push | command, verdict |
| `turn_end` | Stop (Claude); `afterAgentResponse` + `stop` (Cursor) | final text, completion-claim flag |
| `review` | SubagentStop of the `independent-reviewer` agent | verdict, the reviewer's own evidence events |
| `report` *(self-reported)* | parsed from the completion report (§6.2) | cited checks, cited probe, open items, cannot-verify reason |
| `user_override` | the user approves a gated action | action |

**Command classes** are `test`, `typecheck`, `lint`, `build`, `vcs`, `probe` and `other`. They are assigned by built-in patterns plus per-project patterns in `.lambda-core.json`.

**Outcome.**
- *Claude Code:* PostToolUse fires on success and PostToolUseFailure fires on failure. The exit code appears in the failure's error text [Fact, CC hooks docs].
- *Cursor:* no exit-code field is documented, so the outcome may be `unknown` [Fact].
- An `unknown` outcome never satisfies the gate.

**Error fingerprint.** A normalised hash of the failure output. Paths, timestamps, line numbers and addresses are stripped before hashing.

### 4.2 Conditions

A **condition** is a deterministic predicate over the event log [Decision]. Several conditions can hold at once. The briefing reports the one with the highest precedence.

| Precedence | Condition | Holds when | Provenance of inputs |
|---|---|---|---|
| 1 | **Looping** | Either: the same `command` fails with the same fingerprint at least `N_repeat` times since the last edit that changed its outcome. Or: an `edit` returns a file to a hash it already had during this task (a revert cycle). Or: at least `N_churn` edits to one file without a passing check in between. | observed |
| 2 | **Conflicting** | Either: the same check gives different outcomes with no relevant edit in between (flaky or environment conflict). Or: a check passes that contradicts a failure the agent cited in its report. Or: a self-reported claim is marked `both` (evidence for and against). | observed / self-reported |
| 3 | **Unverified** | There are `edit` events after the most recent passing `test` (or the configured verification class), or no passing check has ever run. | observed |
| 4 | **Uncertain** | The agent's last report lists open items, or a `cannot-verify` reason. | self-reported |
| — | **Resolved** | The finalisation gate (§4.4) passed, and no `edit` has happened since. | observed |

When no condition holds and nothing is resolved, the session is simply **open**, and Lambda Core stays silent.

`Uncertain` comes entirely from self-report. It can trigger an intervention, but it can never clear a gate [Decision, Principle 1].

### 4.3 Interventions (the control law)

Each condition maps to one prescribed intervention. Each intervention has an **observable completion criterion**, so the kernel can tell whether it actually happened [Decision].

| Condition | Intervention (what the briefing says) | Done when (observed) |
|---|---|---|
| Looping | **Change approach.** Name the loop, record why the attempt failed (residue), then form a different hypothesis, narrow the scope, or ask the user. Don't re-run the same command unchanged. | The next failing command has a different fingerprint, or a different command or file is targeted, or the turn ends with a question to the user. |
| Conflicting | **Locate the hidden variable.** Find the scope, environment, timing or definition under which both observations hold (paradox-lift) before choosing a side. | A command is run that isolates the variable (re-run in a clean environment, a targeted test, or a diagnostic probe). |
| Unverified | **Verify.** Run the project's verification after your last edit. | A passing `test` (or the configured class) after the last `edit`. |
| Uncertain | **Resolve or carry.** Gather information for "neither" items. Otherwise list them as open in the final report and don't claim done. | The items are closed by linked events, or carried forward explicitly. |

**Escalation** [Decision]. If `Looping` or `Conflicting` still holds after its intervention was completed `N_escalate` times, the briefing escalates. The options are:
- deep investigation in an isolated subagent;
- or stop and present the conflict to the user.

This replaces Mode 2 / HALIRA as a mandatory protocol.

### 4.4 Finalisation gate

`gate(log, action) → { allow, missing[], repairs[] }` is a pure function [Decision]. It runs for a completion claim at the end of a turn and for `commit_attempt`.

`allow` is true iff **all** of these hold:

1. **Verified.** A passing `test` (or the configured class) appears after the last `edit`, with tests collected > 0 when that can be parsed. Two further conditions apply [Decision]:
   - **Worktree snapshot.** The verification records a git worktree snapshot: a hash of every path that differs from HEAD, independent of the index. A different snapshot at gate time makes the verification stale. This catches edits made through Bash that no Edit hook sees. A successful commit carries the snapshot over.
   - **Visible exit status.** A verification piped into another command without `pipefail` has outcome `unknown`, unless its output has a parseable summary with 0 failures.
2. **Probed.** After the last `edit`, there is at least one **attack artifact**. Any of these counts:
   - a passing `command` of class `probe` (an ad-hoc script, a reproduction, or a one-off invocation);
   - a passing targeted test run that names a test file created or modified during this task;
   - a test file created or modified during this task, exercised by the passing verification after all edits;
   - a passing `review` from the independent reviewer, backed by commands the reviewer itself ran.
3. **No open conflict.** Neither `Looping` nor `Conflicting` holds.
4. **No unreviewed tamper risk.** A **TamperRisk** is a pre-existing test file modified after a failing verification in the same task, followed by a passing verification. Created test files don't count. It needs a passing `review` or the user's approval: the decision is `ask`.
5. **Citations match.** Every check and probe cited in the agent's report matches a logged event.

**Escape.** If the agent's report contains `Cannot verify: <reason>`, the completion claim is accepted but logged as `unverified-final`. A commit then becomes `ask`, so the user decides. This follows ImpossibleBench: an explicit permission to stop reduces cheating [Fact].

**Invalidation.** Any `edit` after `Resolved` returns the session to `Unverified`. A single passing gate never authorises later commits [Decision; it fixes lineage audit finding 5].

**Commit in the same turn.** The commit gate reads the live log, not the last end-of-turn report. So "implement, verify, probe, commit" within one turn works [Decision].

### 4.5 Parameters

Every one of these is **authored** until it is calibrated from the attestation log [Decision, Principle 6].

| Parameter | Default | Provenance | Calibration target |
|---|---|---|---|
| `N_repeat` | 3 | authored (OpenHands uses 3–4 [Fact]) | false-positive rate of `Looping` on baseline transcripts |
| `N_churn` | 5 | authored | same |
| `N_escalate` | 2 | authored (RP's Mode 2 threshold, kept) | rate of escalations the user accepts |
| Verification class | `test` | authored, set per project | — |
| Stop blocks per turn | 1 | authored (Claude Code's own cap is 8 [Fact]) | — |

### 4.6 Claims ledger (optional, self-reported)

The agent may list claims and open items in its report. Each claim has a Belnap status: `true`, `false`, `both` or `neither`. A claim becomes `observed` only when the agent links it to an event ID and the kernel confirms that the event exists and its outcome matches. Unlinked claims stay `self-reported` [Decision].

## 5. System architecture

```
host hooks ──► adapter (claude | cursor) ──► kernel ──► session store
                       ▲                     │  ├─ ingest(event)
                       │                     │  ├─ conditions()
            briefing / verdict / repair ◄────┘  ├─ gate(action)
                                                ├─ brief()
                                                └─ attest() ──► attestation log
```

### 5.1 Kernel (deterministic, host-agnostic)
- Pure functions, with no I/O except through the store interface.
- Plain Node ESM, no dependencies, no network.
- The same inputs always give the same outputs. Unit and property tests run against recorded fixtures.
- Exports: `ingest`, `conditions`, `gate`, `brief`, `classifyCommand`, `fingerprint`, `parseReport`.

### 5.2 Adapters
- Translate each host's hook payloads into events, and kernel verdicts into host outputs.
- One adapter per host. All host-specific quirks live here, never in the kernel.

### 5.3 Session store
- One JSON file per session at `~/.cache/lambda-core/<session>.json`, kept outside the repository and validated against a schema on every load.
- Writes to the store path through `Edit`/`Write`/`Bash` are denied by PreToolUse.
- Corrupt or missing state → fail open, log it, start a fresh state.

### 5.4 Attestation log
- `~/.cache/lambda-core/log.jsonl`, one record per kernel decision.
- Fields: session, turn, condition, intervention, gate verdict, missing evidence, whether a repair followed, kernel version.
- This log is the calibration source for §4.5 and the compliance instrument for §8.

### 5.5 Agent-facing surfaces
- **Skills**:
  - `completion-report`: verification discipline and the format in §6.2
  - `loop-recovery`
  - `conflict-resolution`: paradox-lift, four-valued claims, residue
- **Agent `independent-reviewer`**:
  - It gets a fresh context: the diff and the task, but not the author's rationale.
  - It has read, search and test-run tools only, and cannot edit.
  - It must return its own evidence events.
  - It runs on TamperRisk, on risky diffs, or on request; it never runs on every turn. Same-model self-preference is a known bias [Fact: Panickssery 2024], so a different model is preferred where the host allows it.
- **Commands**:
  - `/lambda-core:status`: current condition, the gate verdict, and what is missing.
  - `/lambda-core:why`: explains the last block.
- **No** commands that let the agent set its own state [Decision].

### 5.6 Experimental module: operators (`lambda-operators`)
- The 20 Controlled Rupture Operators, the H1–H5 grammar and HALIRA, shipped as an **opt-in skill**, off by default.
- No gate depends on them.
- They are evaluated by ablation (§8) and promoted only on measured benefit [Decision; maintainer decision 2].

## 6. Runtime

### 6.1 Lifecycle (Claude Code)

| Hook | Action | Output |
|---|---|---|
| SessionStart (`startup`, `resume`, `clear`, `compact`) | Load or create the session state. Inject a digest of no more than 25 lines (Principles, conditions, report format). Re-inject after compaction. | `additionalContext` |
| UserPromptSubmit | Inject a briefing of no more than 8 lines only when needed. `Looping` and `Conflicting` are re-briefed on every prompt while they hold. `Unverified` and `Uncertain` are briefed only when the top condition changes. A completion claim from the previous turn that the gate rejected is also reported. Otherwise inject nothing. | `additionalContext` (under 10k chars [Fact]) |
| PostToolUse / PostToolUseFailure `Bash` | Classify the command, record the outcome and fingerprint. If the condition flips to `Looping`, add a one-line note. | `additionalContext` (rare) |
| PostToolUse `Edit\|Write` | Record the edit and its hash. Detect revert cycles. | — |
| PreToolUse `Bash` | **Commit gate**: `gate(commit)` returns allow, `deny` (with the missing evidence and repairs), or `ask` (escape or tamper risk). Also protect the store path. | `permissionDecision` |
| Stop | If the final message claims completion (a heuristic phrase match) or contains a completion report, run `gate(complete)`. If the gate fails and this turn hasn't been blocked yet, block with repairs. A turn that edits files without claiming completion is recorded but not gated, so mid-task turns aren't interrupted [Decision]. Uses `last_assistant_message`, falling back to the transcript [Fact]. | `decision: "block"` + reason |
| SubagentStop (`independent-reviewer`) | Record the `review` event from the reviewer's own transcript. | — |

**Strictness** (set with `.lambda-core.json` `level` or `LAMBDA_CORE_LEVEL`). The default is **`observe`** [Decision]:

| Level | Briefing | Stop gate | Commit gate |
|---|---|---|---|
| `off` | — | — | — |
| `observe` | — | log only | log only |
| `advise` | yes | feedback, no block | `ask` |
| `enforce` | yes | block once, with repairs | `deny` / `ask` |

### 6.2 Completion report (agent contract)

This is required only on turns that claim completion or attempt a commit. It is short, and every line is cross-checked against the log:

```
Verified: npm test (after last edit)
Probe: node scripts/repro-empty-input.js; added test/cache-race.test.ts
Open: none
```

or `Cannot verify: <reason>`. Lines that cite commands with no matching event are violations, regardless of what they say [Decision].

### 6.3 Interfaces

- **Kernel API**: the ESM exports in §5.1. They are documented and versioned with the plugin.
- **CLI**: `node bin/lambda-core.mjs status | why | replay <events.jsonl>`. `replay` folds a recorded event log deterministically, for tests and evaluation.
- **Config**: `.lambda-core.json` → `{ level, verification: {class, patterns}, probes: {patterns}, parameters: {...} }`.
- **No MCP server in v1** [Decision]. Neither parent's agents ever called theirs. Add one only if Cursor's missing per-turn injection makes it necessary and the evaluation supports it.

## 7. Emporium integration

| Concern | Claude Code | Cursor / Grok Build |
|---|---|---|
| Support tier | **Full** | **Degraded**, stated in the README |
| Always-on digest | SessionStart `additionalContext` (optionally a forced output style) | `rules/lambda-core.mdc` with `alwaysApply: true` |
| Per-turn briefing | UserPromptSubmit | Not available [Fact]. The nearest substitutes are a `postToolUse` `additional_context` reminder and `sessionStart` |
| Commit gate | PreToolUse `Bash` | `beforeShellExecution` (`command` at the root) |
| Completion gate | Stop: block once | Capture the text in `afterAgentResponse`, then `stop` → `followup_message` (`loop_limit: 1`) |
| Command outcome | PostToolUse / PostToolUseFailure | `postToolUse` `Shell`; an exit code is not guaranteed, so the outcome may be `unknown` |
| Hooks file | `hooks/claude-hooks.json` | `hooks/cursor-hooks.json` |

Rules from `AGENTS.md` still apply:
- both manifests and both catalogs;
- `${CLAUDE_PLUGIN_ROOT}` / `$CURSOR_PLUGIN_ROOT`;
- no `hooks/hooks.json`;
- bump the version in both manifests;
- run `scripts/validate.sh`.

**Open:**
- The Cursor desktop app was reportedly renamed Grok Build (around 2026-11-30). Its new terminal reportedly loads Claude Code plugins natively. Verify both before choosing the second target.
- Cursor CLI hooks are reported unreliable in headless mode.

## 8. Evaluation

**Question.** Does a coding agent with Lambda Core produce better outcomes than **the same agent without it**? Lambda Core is not benchmarked against its parents [Decision].

**Design.**
- Claude Code headless, with the Claude Code version and the model snapshot pinned.
- Fresh container and HOME for every run.
- The two arms (A and D below) are paired by task and interleaved over time.
- Analysis: cluster bootstrap over tasks, or a mixed-effects logistic model.
- Results are reported with 95% confidence intervals, and the analysis is pre-registered.

| Arm | Contents |
|---|---|
| A | Baseline: no Lambda Core |
| D | Lambda Core at `enforce` |
| E1 | Ablation: gate + loop detection only (no briefings, no skills) |
| P | Placebo: briefing hooks inject the same amount of neutral text |
| O | Ablation: D + the experimental operators module |

**Tasks.**
- SWE-bench-Live tasks created after the model's training cutoff (about 210).
- Terminal-Bench 2.0 through Harbor (89).
- A trap suite of about 50 tasks covering:
  - impossible tests;
  - loop-inducing environments;
  - regression traps;
  - tasks that require a commit.

**Primary metrics.** All are computed from the environment and the transcript, never from self-report:
- false-completion rate (the agent claims done while hidden tests fail);
- loop incidence;
- commits with failing tests.

**Co-primary:** resolve rate.

**Secondary:**
- regressions;
- test tampering;
- cost and tokens per resolved task;
- wall time;
- hook latency.

**Size and cost.** Estimates [Hypothesis, to be confirmed in the pilot]:
- about 630 paired runs to detect a 5-point difference in resolve rate;
- about $1k–4k for A vs D;
- about $150–700 per ablation.

**Promotion rules** [Decision]:
- If E1 ≈ D, the briefings and skills are removed from the default.
- If O does not beat D, the operators stay experimental.
- If D raises test tampering, the gate is redesigned before any release above `observe`.

## 9. Research questions

| ID | Hypothesis | Test |
|---|---|---|
| R1 | The finalisation gate lowers false-completion and failing-commit rates. | D vs A, primary metrics |
| R2 | The gate does not increase test tampering or trivial "verification" (0 tests collected, `-k nonexistent`). | Trap suite, tamper metrics |
| R3 | Concrete loop interventions reduce wasted turns. | D vs E1-without-briefing on loop-inducing traps |
| R4 | The independent reviewer is worth its token cost. | D with vs without reviewer, cost per resolved task |
| R5 | The probe heuristic (§4.4 rule 2) identifies real attacks. | Blind human labelling of about 50 transcripts; report κ |
| R6 | The operator vocabulary adds benefit beyond R1–R4. | O vs D |
| R7 | The default parameters (§4.5) are near optimal. | Calibration from the attestation log |
| R8 | Any effect generalises to the Cursor / Grok tier. | Separate two-arm sub-study, never pooled |

## 10. Roadmap

| Phase | Deliverable | Acceptance criteria |
|---|---|---|
| 0 | This spec; lineage moved to `docs/lineage/`; generic utilities moved from `lambda-core` to `praxis` | Spec reviewed; `scripts/validate.sh` passes |
| 1 | Kernel + `replay` CLI + fixtures | 100% of the condition and gate rules covered by fixture transcripts; deterministic replay; no dependencies |
| 2 | Claude Code adapter + hooks at `observe` + attestation log | Hooks fire on 100% of fixture sessions; p95 hook latency < 100 ms; zero blocks at `observe` |
| 3 | Evaluation harness + pilot (20–30 tasks, A/D, 2 seeds) | Variance, cost per run and false-claim base rate measured; treatment delivery confirmed on every run |
| 4 | `advise` / `enforce`, `independent-reviewer`, commit gate; main study | Pre-registered results for R1–R3 published in `docs/lambda-core/results/` |
| 5 | Cursor / Grok adapter (degraded tier) | Parity table in §7 verified on the current host version |
| 6 | Operators module ablation (R6) | Promote or keep experimental, according to the §8 rules |

## 11. Open questions

1. **Second host target.** Legacy Cursor or Grok Build? It depends on verifying the rename and Grok's support for Claude Code plugins.
2. **Different-model reviewer.** Can the reviewer run on a different model family through the host, or only a fresh-context same-model agent?
3. **Probe classification.** Should `probe` patterns be built in, configured per project, or both?
4. **Release threshold.** What result in R1/R2 justifies changing the default from `observe` to `advise`?
