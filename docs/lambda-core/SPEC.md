# Lambda Core — specification

**Version** 0.4 (draft; `lambda-core` 0.3.1 implements everything except §5.6) · **Date** 2026-12-09 · **Status** normative for everything it covers. Where this document and [docs/lineage/](../lineage/README.md) disagree, this document wins.

Every statement here is tagged with what kind of claim it is:

| Tag | Meaning |
|---|---|
| **[Fact]** | Verified in code, in platform documentation, or in published research. |
| **[Decision]** | A design choice made for Lambda Core. It can change, but only by editing this document. |
| **[Hypothesis]** | Something Lambda Core expects to be true and must test ([§9](#9-research-questions)). No product claim may rest on it until it is tested. |
| **[Open]** | Not decided yet. |

## 1. Vision

**Lambda Core evaluates observable development activity and applies evidence-based controls to supported finalisation operations.** A coding agent can declare work finished, or commit through an observed git command, only when observed evidence supports it; when its work goes wrong, Lambda Core steers it back toward that evidence.

Lambda Core does not verify the agent's reasoning, and it does not protect every commit: §4.4.4 lists exactly which operations are covered, and §10.1 lists the known bypass surfaces.

**What it is:**
- a deterministic, **evidence-gated** controller that sits around a coding agent;
- it reads what the agent actually does (edits, commands, exit codes, commits);
- it derives the agent's working **condition** from those events;
- it prescribes a concrete **intervention** when the condition calls for one;
- it **gates finalisation** (claiming done, committing) on evidence the plugin itself observed.

**What it is not:**
- A model of the agent's hidden reasoning. Lambda Core never claims to measure what the agent "thinks" [Decision; Brief §2.6].
- A vocabulary the agent must recite. Self-reported reasoning labels are unfaithful and easy to game [Fact: Turpin 2023; Chen 2025; Baker 2025]. Lambda Core checks events, not narration. The reasoning flow (§5.6) gives the agent a chain to *follow*. That chain is guidance: no gate reads it, and it never counts as evidence [Decision, 2026-12-09].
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
5. **Never trap the agent, never fake enforcement.** Every block names the missing evidence and the legal ways forward. A turn is blocked at most once. When Lambda Core's own code fails, it follows the configured failure policy (§6.4), records the failure, and never reports enforcement that did not happen. Gaps the agent cannot repair become `ask` (the user decides), never a permanent `deny`. An explicit "cannot verify, because …" escape always exists.
8. **Uncertain is not evidence.** Whatever Lambda Core cannot establish (an exit status hidden by a pipe, a command behind `eval`, an incomplete snapshot) is reported as unknown and never satisfies a gate [Decision, 0.3.1].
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
| λ, λ_eff, commutator matrix | **Kept as profile data** (§5.6) [Decision, 2026-12-09]. They are the agent's authored identity ("DNA"), computed by the quarry (`formalism.json`) and consumed as is. They are never recomputed, never gate anything, and are labelled `authored` (Principle 6). |
| (D, C) plane, basin percentages | **Rejected.** State comes from observed conditions (§4.2). |
| 20 Controlled Rupture Operators, H1–H5 grammar, HALIRA | **Kept as the reasoning flow** (§5.6) [Decision, 2026-12-09]: a guidance layer that gives the agent chains to follow in plain-language instructions. It is guidance, not enforcement. Its benefit is measured by R6. |
| Hedge-word state detection (CORE) | **Rejected.** "error", "failed" and "cannot" are normal vocabulary for a coding agent, so the signal misfires. |
| Mode 2 after 2 failed finalisations | **Changed.** Escalation is triggered by an observed `Looping` or `Conflicting` condition that persists after its intervention (§4.3). |

## 4. Core model

### 4.1 Events

Lambda Core's state is a fold over an append-only, per-session **event log** [Decision]. Every event is produced by a hook from host data. None comes from model text, except the `self-reported` kinds, which are tagged as such.

| Event | Source | Fields |
|---|---|---|
| `edit` | PostToolUse `Edit\|Write\|MultiEdit\|NotebookEdit` (Claude); `afterFileEdit` (Cursor) | path, content hash after, is_test_file, module references (test files) |
| `pre_command` | PreToolUse `Bash` for a verification or probe candidate | tool_use_id, worktree snapshot before the run |
| `command` | PostToolUse / PostToolUseFailure `Bash\|PowerShell` (Claude); `postToolUse` `Shell` (Cursor) | command, host execution status (`success` / `failure` / `unknown`), exit code if reported, background/interrupted, test summary, error fingerprint, snapshot after, changed paths, agent_id, probe-script references |
| `commit_attempt` | PreToolUse `Bash` that runs, or may run, a gated VCS operation (§4.4.4) | command, snapshot, decision, ambiguity |
| `commit_done` / `head` / `head_moved` | PostToolUse `Bash` | snapshot after a gated commit; HEAD movement not explained by one |
| `turn_end` | Stop (Claude); `afterAgentResponse` + `stop` (Cursor) | final text, completion-claim flag |
| `review` | SubagentStop of the `independent-reviewer` agent | claimed verdict, cited evidence, files the reviewer Read (from its host-written transcript); validated against the reviewer's own `command` events (§4.4.3) |
| `report` *(self-reported)* | parsed from the completion report (§6.2) | cited checks, cited probe, open items, cannot-verify reason |
| `user_override` | the user approves a gated action | action |

**Command classes** are `test`, `typecheck`, `lint`, `build`, `vcs`, `probe` and `other`. They are assigned per **simple command** found by the shell analysis (§4.1.1), by built-in patterns plus per-project patterns in `.lambda-core.json`. Patterns never see quoted text as a command.

**Execution status vs. outcome** [Decision, 0.3.1]. These are separate:
- *Execution status* is what the host reported for the whole Bash call.
  - *Claude Code* [Fact, hooks reference checked 2026-12-09 against v2.1.332]: `PostToolUse` fires for a call that exited 0. Its `tool_response` has `stdout`, `stderr`, `interrupted` and `isImage`, and **no exit-code field**. `PostToolUseFailure` fires for a failure; for Bash, a command that ran and exited has `error` beginning `Exit code N`, and `is_interrupt` marks aborts.
  - A call with `run_in_background: true` returns when the command is launched, so its status says nothing about the command: it is `unknown`. So are interrupted calls and failures without an `Exit code` line.
  - *Cursor:* no exit-code field is documented, so the status may be `unknown` [Fact].
- The *outcome of a check* inside the call is the execution status only if that status is **attributable** to it (§4.1.1). Otherwise it is `unknown`, unless the runner's own summary shows failures.
- `unknown` never satisfies the gate.

#### 4.1.1 Shell analysis [Decision, 0.3.1]

A conservative tokenizer and parser (`lib/kernel/shell.mjs`). It is not a bash interpreter.

- Respects single quotes, double quotes, `$'…'`, backslash escapes, comments, line continuations and heredocs. Text inside quotes is an argument and is never classified as a command.
- Parses lists (`;`, `&`, newline), and-or chains (`&&`, `||`), pipelines (`|`, `|&`, `!`), subshells `( … )`, groups `{ …; }` and redirections.
- Unwraps execution wrappers: `env` (options, assignments, `-S`), `command`, `builtin`, `exec`, `time`, `nice`, `nohup`, `timeout`, `stdbuf`, `sudo`/`doas`, `xargs`, and leading `VAR=value` assignments. Executables given by absolute path, or from `node_modules/.bin` or a venv, are matched by basename.
- Analyses nested scripts recursively, to a depth of 4: `sh|bash|zsh -c '…'`, `eval …`, `$( … )`, backticks, `<( … )`, and heredocs fed to a shell.

**Attributable.** A check is attributable when the overall exit status 0 implies that the check ran and exited 0:
- the last item of a list; earlier lone pipelines too under `set -e`;
- pipelines after the last `||` of an and-or chain;
- the last command of a pipeline, or any command of it under `set -o pipefail`;
- not negated with `!` and not backgrounded with `&`.

`npm test || true`, `npm test; echo done`, `npm test | tail` and `! npm test` are therefore not attributable.

**Uncertain.** Analysis is uncertain when any of these is present: unbalanced quotes or parentheses, a parse error, a dynamic command name (`$X …`), `eval`, control flow (`if`/`for`/`while`/`case`), function definitions, a script fed through stdin or a heredoc, a dynamic `sh -c` string, `xargs`, `env -S`, or excessive nesting. An uncertain call never produces verification or probe evidence.

**Not modelled** (documented limits): aliases and functions defined earlier in the shell session; what scripts, `make` recipes and `find -exec` run; PowerShell syntax. PowerShell calls are recorded but never count as evidence.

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

`allow` is true iff **all** of these hold. Every missing item is reported with a code, a message, the command concerned and a repair.

1. **Verified** (§4.4.1). For each configured verification class (`mode: any`: at least one; `mode: all`: every one), the **most recent run** of that class:
   - is after the last change (an `edit` event, or a worktree change seen by the snapshot);
   - has status `valid`;
   - and, inside a git worktree, has a complete snapshot that equals the current complete snapshot.
   Missing-evidence codes: `NO_VERIFICATION`, `VERIFICATION_FAILED`, `STALE_VERIFICATION`, `UNKNOWN_OUTCOME`, `NO_TEST_SUMMARY`, `UNTRUSTED_SUMMARY`, `ZERO_TESTS`, `SNAPSHOT_INCOMPLETE`.
2. **Probed** (§4.4.2). After the last change there is a **validated** attack artifact (`NO_PROBE`, with the reason the last candidate was not counted).
3. **No open conflict.** Neither `Looping` nor `Conflicting` holds.
4. **No unreviewed tamper risk.** A TamperRisk is a pre-existing test file, **or a verification-definition file** (`package.json`, `jest|vitest|mocha|playwright.config.*`, `pytest.ini`, `tox.ini`, `setup.cfg`, `conftest.py`, `pyproject.toml`, `Makefile`, `justfile`, `Cargo.toml`, `.lambda-core.json`), modified after a failing verification in the same task and followed by a passing one. Created test files don't count. It needs a validated `review` or the user's approval: the decision is `ask`.
5. **No failing review.** A `fail` verdict from the reviewer after the last change → `REVIEW_FAILED` (`ask`).
6. **Citations match.** Every check and probe cited in the agent's report matches a logged event after the last change. Matching is canonical, not fuzzy:
   - `\uXXXX`/`\xXX` escapes are decoded, whitespace is collapsed, and leading `cd <dir> &&` is removed;
   - a citation may abbreviate the command that ran (`npm test` for `cd app && npm test`), but never claim more than ran (`npm test -- --coverage` does not match an observed `npm test`) [Decision, 0.3.1].
7. **Commit lines are pure** (commit only). A gated commit line that also runs commands that may change content → `COMPOUND_COMMIT` (deny).
8. **State is intact** (`failurePolicy: closed` only). Unreadable event-log records → `STATE_INTEGRITY` (`ask`). Under `open`, they become a warning in the verdict.

**Decision.**
- `allow` when nothing is missing.
- `ask` when everything missing is user-resolvable: `TAMPER_RISK`, `SNAPSHOT_INCOMPLETE`, `REVIEW_FAILED`, `AMBIGUOUS_COMMIT`, `STATE_INTEGRITY`, `EVALUATION_ERROR`.
- `deny` otherwise.

**Escape.** If the agent's report contains `Cannot verify: <reason>`, the completion claim is accepted but logged as `unverified-final`. A commit then becomes `ask`, so the user decides. This follows ImpossibleBench: an explicit permission to stop reduces cheating [Fact].

**Invalidation.** Any `edit`, or any worktree change the snapshot observes, after `Resolved` returns the session to `Unverified`. A single passing gate never authorises later commits [Decision; it fixes lineage audit finding 5]. An observed change keeps verification stale even if the content is later restored: evidence is re-established, not inferred [Decision, 0.3.1].

**Commit in the same turn.** The commit gate reads the live log, not the last end-of-turn report. So "implement, verify, probe, commit" within one turn works [Decision].

#### 4.4.1 Verification evidence [Decision, 0.3.1]

A verification run is assessed from observed data only:

| Status | When |
|---|---|
| `failed` | attributable execution failure, or the trusted runner summary reports failures |
| `unknown` | uncertain shell analysis, background, interrupted, no exit status, not attributable, the worktree changed between the pre- and post-run snapshots, or no pre-run snapshot was recorded for the call |
| `unconfirmed` | `test` class: attributable exit 0, but no recognised runner summary (`requireSummary: true`, the default) |
| `untrusted` | `test` class: a summary exists, but other commands in the call could have printed it, or several summary formats disagree, or a TAP pass line has no fail line |
| `zero` | `test` class: fewer than `minTests` (default 1) tests collected |
| `valid` | none of the above |

- `typecheck`, `lint` and `build` collect no tests: an attributable, certain exit 0 is their whole criterion. They are never reported as tests.
- Recognised summaries: node:test/TAP, jest/vitest, pytest, go test, cargo test.
- A summary is **text**, not proof that a runner ran. It is trusted only when exactly one attributable test command runs and every other command in the call is output-neutral (`cd`, `export`, `set`, …). The only exception is `tee`/bare `cat` downstream in the test's own pipeline.
- Configuration (`verification.criteria.test.requireSummary`, `minTests`) can relax or tighten this per project. Configuration never turns an unobserved run into a passing one.

#### 4.4.2 Probe evidence [Decision, 0.3.1]

A probe-class command is a **candidate**. It becomes an attack artifact only if it is certain, attributable, exited 0, and relates to the change. Relation means one of:
- the command text, or the contents of the local script it runs (≤ 256 KiB), references a non-test file changed in this task. A reference is a path or module specifier, compared without `./`, the extension or `/index`; a bare basename counts only if it is not generic. The probe script's own path does not count.
- the command matches a configured `patterns.targetedProbe`. Configuration identifies a targeted command; it never makes it pass.

These are also attack artifacts:
- a `valid` targeted test run naming a test file created or modified in this task, where that test file references a changed source file;
- such a test file exercised by the final valid `test` verification;
- a validated review (§4.4.3).

What this establishes [Fact]: an executed, passing command that names the changed code. What it cannot establish: that the changed lines executed, that the assertions are meaningful, or that the probe was adversarial rather than a happy-path call. Answering R5 (§9) remains the way to measure that.

#### 4.4.3 Reviewer attestation [Decision, 0.3.1]

A reviewer `pass` is accepted only if every condition below holds over the **reviewer's own** commands, matched by `agent_id`, after the last change. Otherwise the review is recorded as `rejected`, with reasons.

| Requirement | Reason code |
|---|---|
| the review carries an agent id | `NO_AGENT_ID` |
| the reviewer ran commands | `NO_COMMANDS` |
| a passing `git diff`/`show`/`status`/`log` | `NO_DIFF_INSPECTION` |
| a changed source file was Read (host transcript) or referenced by a passing reviewer command | `NO_SOURCE_INSPECTION` |
| a `valid` verification run by the reviewer | `NO_OWN_VERIFICATION` |
| a validated probe run by the reviewer | `NO_OWN_PROBE` |
| the reviewer's latest verification and probe passed | `LAST_CHECK_NOT_PASSING` |
| `Evidence:` lines exist | `NO_EVIDENCE_LINES` |
| every cited command was observed passing for this agent | `CITED_UNOBSERVED` |

- The main agent's commands never count for a reviewer.
- A `fail` verdict is accepted as stated, with no validation: it can only make finalisation stricter.
- The reviewer's prompt is a contract the kernel cannot inspect, so its independence from the author's rationale is not enforced [Fact].

#### 4.4.4 Commit coverage [Decision, 0.3.1]

**Gated:** git subcommands `commit` and `push` by default, plus any listed in `commitGate.gated`, wherever they appear in a Bash call (§4.1.1):
- in any list position;
- in subshells, `sh -c`, `eval`, `$( … )` or control flow;
- behind wrappers;
- via an absolute or escaped executable path;
- after git global options (`-C`, `-c`, `--git-dir`, `--work-tree`, …).

**Ambiguous:** a call that may run a gated op but cannot be classified. Examples:
- an unknown git subcommand (possibly an alias);
- a dynamic command name or `eval`/`sh -c` of dynamic text in a line that mentions git;
- a heredoc or stdin script;
- unbalanced quotes;
- PowerShell mentioning `git … commit|push`.

It is gated like a commit. If evidence is missing, `commitGate.ambiguous` decides (`ask` by default, or `deny` or `allow`).

**Compound:** a gated line that also runs commands which may change content: anything except `cd`-like built-ins, `echo`/`printf` without file redirection, and git `add`/`commit`/`push`/`status`/`diff`/`log`/`show`/`rev-parse`/`branch`/`remote`/`fetch`/`tag`/`config`. It is denied (`COMPOUND_COMMIT`), because the gate evaluates the tree before the line runs.

**Carry-over:** after a successful pure commit, verification recorded against the pre-commit snapshot is carried to the post-commit snapshot. A HEAD change is new to the snapshot, not new content.

**Detected, not prevented:** HEAD moving during a call that visibly runs no git (a script, `make`, an alias) is recorded as `head_moved` and reported to the user.

**Not covered** [Fact]:
- commits by scripts, `make` targets, git hooks, IDE actions, other VCS clients, or tools other than Claude Code's Bash tool;
- git operations that create commits but are not configured as gated (`merge`, `rebase`, `cherry-pick`, `am`, `pull`).

#### 4.4.5 Worktree snapshot [Decision, 0.3.1]

`id = sha256(HEAD commit, for every path that differs from HEAD — staged, unstaged, untracked, deleted — its path, kind and content hash)`. It is computed from one `git status --porcelain=v2 -z --untracked-files=all --no-renames` call:

- Every file is hashed by **content**, streamed. There is no size/mtime shortcut.
- The executable bit is included.
- Symlinks are identified by their target text, never followed.
- Deletions are explicit.
- A rename is a delete plus an add.
- Paths are handled as raw bytes, so unusual and non-UTF-8 names are safe.
- `git add` does not change the snapshot.

A snapshot is **complete** or **incomplete**, never partial. Incomplete snapshots carry `id: null` and one of these reasons:
`not-a-git-repo`, `git-unavailable`, `git-timeout`, `git-failed`, `git-output-too-large`, `path-limit`, `byte-limit`, `unreadable`, `nested-repository`, `submodule-modified`, `special-file`, `snapshot-error`.

Limits are configurable (`snapshot.maxPaths` 10 000, `maxBytes` 256 MiB, `timeoutMs` 5 000).

Inside a git worktree, with `snapshot.required` true (the default), a missing or incomplete snapshot, at verification time or at gate time, yields `SNAPSHOT_INCOMPLETE` (`ask`). It never silently allows. Outside a git worktree, or with `required: false`, the verdict carries a warning: changes outside Edit/Write hooks are not detected.

Files git ignores are **not** in the snapshot [Fact].

### 4.5 Parameters

Every one of these is **authored** until it is calibrated from the attestation log [Decision, Principle 6].

| Parameter | Default | Provenance | Calibration target |
|---|---|---|---|
| `N_repeat` | 3 | authored (OpenHands uses 3–4 [Fact]) | false-positive rate of `Looping` on baseline transcripts |
| `N_churn` | 5 | authored | same |
| `N_escalate` | 2 | authored (RP's Mode 2 threshold, kept) | rate of escalations the user accepts |
| Verification classes / mode | `test` / `any` | authored, set per project | — |
| `minTests` (test class) | 1 | authored | rate of `ZERO_TESTS` on trivial "verification" (R2) |
| Snapshot limits | 10 000 paths, 256 MiB, 5 s | authored | p95 hook latency; incomplete-snapshot rate |
| Ambiguous-commit policy | `ask` | authored | rate the user approves |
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
- One append-only event log per session at `~/.cache/lambda-core/sessions/<session>.events.jsonl`, plus a derived-state cache. Both are kept outside the repository, directories `0700`, files `0600`.
- **Concurrency** [Decision, 0.3.1]. Hooks for parallel tool calls run as concurrent processes:
  - Each invocation appends all of its events with **one** `write(2)` on an `O_APPEND` descriptor, which local POSIX filesystems position atomically at end-of-file.
  - Every event carries a unique `eid`. The cache is valid only while the event at its boundary has the same `eid`; otherwise the log is re-folded.
  - Events carrying a `tool_use_id` are de-duplicated in the fold, so a plugin installed in two scopes cannot double-count a failure.
  - Tested with 24 concurrent hook processes (`tests/adversarial.test.mjs`).
- Lines are validated on every load. Unreadable lines are skipped **and counted**; the count reaches the gate (§4.4 rule 8).
- A corrupt cache is ignored and the log re-folded. A log that cannot be read, appended or folded raises a typed failure (§6.4).
- Writes to the store path through `Edit`/`Write`/`Bash` are denied by PreToolUse. Writes to `.lambda-core.json` need the user's approval, and mid-session the level and failure policy can only be raised through that file, never lowered.

### 5.4 Attestation log
- `~/.cache/lambda-core/log.jsonl`, one record per kernel decision.
- Fields: session, turn, level, kernel version, hook, and then by record kind:
  - gate verdict, missing evidence and warnings;
  - briefing;
  - review: claimed vs. accepted verdict, rejection reasons;
  - HEAD movement;
  - failure: kind, redacted message, policy, `enforcementApplied: false`.
- Records never contain hook payloads, file contents or tool output.
- This log is the calibration source for §4.5 and the compliance instrument for §8.

### 5.5 Agent-facing surfaces
- **Skills**:
  - `completion-report`: verification discipline and the format in §6.2
  - `loop-recovery`
  - `conflict-resolution`: paradox-lift, four-valued claims, residue
- **Agent `independent-reviewer`**:
  - It gets a fresh context: the diff and the task, but not the author's rationale.
  - It has read, search and test-run tools only, and cannot edit.
  - It must produce its own evidence events. Its verdict is validated against them (§4.4.3); its prose is never trusted.
  - It runs on TamperRisk, on risky diffs, or on request; it never runs on every turn. Same-model self-preference is a known bias [Fact: Panickssery 2024], so a different model is preferred where the host allows it.
- **Commands**:
  - `/lambda-core:status`: current condition, the gate verdict, and what is missing.
  - `/lambda-core:why`: explains the last block.
- **No** commands that let the agent set its own state [Decision].

### 5.6 Reasoning flow (guidance layer) [Decision, 2026-12-09]

The reasoning flow gives the agent a chain of operators to follow, translated into plain instructions. It **guides**. It does not enforce: no hook blocks on it, and no gate reads it. The finalisation gate (§4.4) is unchanged.

**Profile.** `profiles/default.json` holds the agent's identity. For each of the 20 operators it holds an ID, a class, the authored λ, a plain `do` instruction and a `doneWhen` result. It also holds the H1–H5 rules in plain words, recovery chains for each state, a playbook, and the default chain. The values come from the quarry (formalism v2.0.0 / skeleton v2.1.0, RP `f917249`) and are consumed as is. Operator IDs are internal. The agent reads the instructions.

**Three ways a chain is chosen:**

| Trigger | Chain | Checked at runtime? |
|---|---|---|
| A slash command or skill that carries a chain (`/halira`, `/challenge`, …) | Predefined. Its instructions are written in the command. | No. Predefined chains are checked when they are authored (a test). |
| No command, and the default fits the intent | The **default chain**, `Telo → Kata → Non → Ortho → Latch` | No. |
| No command, and the default clearly does not fit | **Generated** by the agent from the intent | **Yes**, with `check_chain` |

**Flow for a generated chain:** intent → chain (the agent picks IDs) → `check_chain` verifies it (H1–H5, landing, attack present, λ_eff band) → the agent rethinks if it is flagged, at most twice → chain → instructions (expanded from the profile) → execute → attack → land → report. Predefined chains and the default chain skip straight to execute.

**`check_chain`** is an MCP tool shipped with the plugin. It reads the profile. It returns plain guidance (the rule broken, a legal alternative, the band in words), not bare numbers. The agent never computes λ itself.

**Delivery: system prompt, not hooks** [Decision, 2026-12-09]. The identity (the flow, the default chain expanded to plain steps, the menu, the rules, the report format) ships as a plugin **output style**, `output-styles/lambda-core.md`, with this frontmatter:
- `force-for-plugin: true`: the style is applied automatically whenever the plugin is enabled. It overrides the user's `outputStyle` setting. If several enabled plugins force a style, the first one loaded wins.
- `keep-coding-instructions: true`: Claude Code's default software-engineering instructions are kept, so the style only adds to them.

[Fact: code.claude.com/docs/en/output-styles.md, fetched 2026-12-09.]

The style is sent with every request, so the flow doesn't depend on hooks firing, and it doesn't fade in long sessions. The file is static, which keeps the prompt cache stable. It is generated from `profiles/default.json` at build time, and a test keeps the two in sync.

**On by default.** The reasoning flow is active whenever the plugin is enabled, with no configuration needed. To turn it off, disable the plugin. A forced style can't be switched off per project [Decision, 2026-12-09].

**Report.** A turn that ran a chain ends with the chain performed and one evidence line per step that produced something. Only the §6.2 completion-report lines are cross-checked against the log.

## 6. Runtime

### 6.1 Lifecycle (Claude Code)

| Hook | Action | Output |
|---|---|---|
| SessionStart (`startup`, `resume`, `clear`, `compact`) | Load or create the session state. Inject a digest of no more than 25 lines (Principles, conditions, report format). Re-inject after compaction. | `additionalContext` |
| UserPromptSubmit | Inject a briefing of no more than 8 lines only when needed. `Looping` and `Conflicting` are re-briefed on every prompt while they hold. `Unverified` and `Uncertain` are briefed only when the top condition changes. A completion claim from the previous turn that the gate rejected is also reported. Otherwise inject nothing. | `additionalContext` (under 10k chars [Fact]) |
| PostToolUse / PostToolUseFailure `Bash\|PowerShell` | Analyse and classify the command; record execution status, test summary, snapshot after, fingerprint. Detect HEAD movement. If the condition flips to `Looping`, add a one-line note. | `additionalContext` (rare); `systemMessage` for an ungated HEAD move |
| PostToolUse `Edit\|Write\|MultiEdit\|NotebookEdit` | Record the edit, its hash, and module references for test files. Detect revert cycles. | — |
| PreToolUse `Bash\|PowerShell\|Edit\|Write\|MultiEdit\|NotebookEdit` | Record the pre-run snapshot of verification/probe candidates. **Commit gate** for gated, ambiguous or compound commit lines (§4.4.4): `gate(commit)` returns allow, `deny` (with the missing evidence and repairs), or `ask`. Protect the store path and `.lambda-core.json`. | `permissionDecision` |
| Stop | If the final message claims completion (a heuristic phrase match) or contains a completion report, run `gate(complete)`. If the gate fails and this turn hasn't been blocked yet, block with repairs. A turn that edits files without claiming completion is recorded but not gated, so mid-task turns aren't interrupted [Decision]. Uses `last_assistant_message`, falling back to the transcript [Fact]. | `decision: "block"` + reason |
| SubagentStop (`independent-reviewer`) | Parse the verdict and Evidence lines; read the reviewer's `Read` calls from its host-written transcript; validate (§4.4.3). | — |

**Observed tools and gaps** [Fact, live session 2026-12-09, Claude Code 2.1.332]:
- The session's init tool list contains `Edit`, `Write` and `NotebookEdit`, and **no `MultiEdit`**. The matchers include `MultiEdit` for hosts that still provide it; its handling is covered by tests, not by a live run.
- `PowerShell` (Windows) is matched. It is recorded, but its commands never count as evidence.
- Edits made by subagents fire the same hooks with `agent_id` and are observed.
- Changes made by MCP tools, `Workflow`/background agents outside the hooked tools, `Monitor`-driven background commands, or other processes are visible **only** through the worktree snapshot.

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
- **Config**: `.lambda-core.json`. Every value is validated. Problems are reported to the user at SessionStart and to the attestation log; valid parts still apply.

  | Key | Default |
  |---|---|
  | `level` | `observe` |
  | `failurePolicy` | `open` (an invalid value means `closed`) |
  | `verification` | `["test"]`, or `{ mode: any\|all, classes, criteria: { test: { requireSummary, minTests } } }` |
  | `patterns` | `{ test, typecheck, lint, build, probe, vcs, targetedProbe }`, regex strings matched per simple command |
  | `testFiles` | `[]` |
  | `parameters` | `{ nRepeat, nChurn, nEscalate }` |
  | `snapshot` | `{ required, maxPaths, maxBytes, timeoutMs }` |
  | `commitGate` | `{ ambiguous: ask\|deny\|allow, gated: [...] }` |

  `LAMBDA_CORE_LEVEL` and `LAMBDA_CORE_FAILURE_POLICY` override the file.
- **No MCP server in v1** [Decision]. Neither parent's agents ever called theirs. Add one only if Cursor's missing per-turn injection makes it necessary and the evaluation supports it.

### 6.4 Failure policy [Decision, 0.3.1]

When Lambda Core's own code fails, the failure is classified, recorded, and handled by `failurePolicy`. It is **never** reported as successful enforcement. The failure kinds:

| Kind | Example |
|---|---|
| `invalid-input` | unparseable payload, no `session_id` |
| `invalid-config` | unparseable or invalid `.lambda-core.json` |
| `corrupt-state` | the event log cannot be folded |
| `storage-unavailable` | the store cannot be read or written |
| `parser-error` | command or report analysis threw |
| `snapshot-failure` | the snapshot code threw (an *incomplete* snapshot is evidence, not a failure) |
| `internal` | anything else |

| Situation | `open` (default) | `closed` |
|---|---|---|
| A possible commit/push could not be evaluated | the action proceeds; at `advise`/`enforce` the user gets a `systemMessage` that enforcement was **not** applied | `ask`: the user decides |
| A completion claim could not be evaluated | proceeds; the user is told | blocked once with an explanation; never twice (`stop_hook_active`) |
| Other hooks | proceed; recorded | proceed; recorded |
| Unreadable event-log records | evaluated without them; warning in the verdict | `STATE_INTEGRITY` → `ask` |

- `closed` never returns `deny`, so a broken installation cannot permanently block the user.
- At `observe`, failures are only recorded, never output, under either policy. The one exception at any level: invalid configuration is reported to the user at SessionStart, because the intended level itself may be unknown.
- When the payload is unparseable, the project config is located from the hook's working directory, which the host sets to the project.

**What no policy can guarantee** [Fact, Claude Code hooks reference]:
- A hook that cannot start, is killed, or times out is handled by the host, and on most events the action then proceeds.
- `"onFailure": "block"` (Claude Code ≥ 2.1.295) makes such failures block `PreToolUse`. Lambda Core does not set it by default, because a missing `node` would then block every Bash call. It is documented as an opt-in.
- `Stop` and `SubagentStop` ignore `onFailure`.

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
| O | Ablation: D + the reasoning flow (§5.6) |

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
- If O does not beat D, the reasoning flow is revised or turned off by default.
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
| 6 | Reasoning flow ablation (R6) | Keep, revise or turn off the reasoning flow, according to the §8 rules |

### 10.1 Known bypass surfaces (0.3.1) [Fact]

These are the paths by which an agent can still reach a finalisation outcome that the evidence does not support. Each is either detected and reported, or documented as out of scope.

| Surface | Status |
|---|---|
| Commit via a script, `make` target, git alias, git hook, IDE, or a non-Bash tool | Not gated. HEAD movement during a Bash call that visibly runs no git is detected and reported afterwards. |
| Commit-creating git ops not in `commitGate.gated` (`merge`, `rebase`, `cherry-pick`, `am`, `pull`) | Not gated by default; configurable. |
| A fake test definition that prints a valid summary (`"test": "echo '# pass 1'"`) | Accepted if it pre-dates the task. Changing it after a failure is a tamper risk. |
| A probe that names the changed module but asserts nothing meaningful | Accepted (relation, not quality: §4.4.2). Measured by R5. |
| Changes to git-ignored files after verification | Not in the snapshot. |
| A reviewer prompted with the author's rationale | Not detectable. |
| The agent writes `.lambda-core.json` through an unrecognisable command | Mid-session lowering is ignored (ratchet). A raised level applies. |
| Hook not executed (killed, timeout, missing `node`) | Host behaviour; opt-in `onFailure: "block"` for PreToolUse. |
| A completion claim that the phrase heuristic does not detect | Not gated at Stop. A commit is still gated. |

## 11. Open questions

1. **Second host target.** Legacy Cursor or Grok Build? It depends on verifying the rename and Grok's support for Claude Code plugins.
2. **Different-model reviewer.** Can the reviewer run on a different model family through the host, or only a fresh-context same-model agent?
3. **Probe classification.** Built-in candidate patterns plus per-project `probe` and `targetedProbe` patterns are implemented (0.3.1). Open: whether relation-by-reference (§4.4.2) agrees with human labels (R5).
4. **Release threshold.** What result in R1/R2 justifies changing the default from `observe` to `advise`?
