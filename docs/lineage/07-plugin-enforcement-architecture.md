# 07 — Plugin enforcement architecture

How to build the plugin that makes agents follow [06-reasoning-protocol.md](06-reasoning-protocol.md) in Claude Code and Cursor, within Emporium's rules (`AGENTS.md`, `docs/compatibility.md`).

## 1. Lessons from five previous attempts

| Mechanism | Tried in | Outcome | Lesson |
|---|---|---|---|
| 8–26 `alwaysApply` rules + ~57 commands | Cursor rule pack (2025-11 → 2026-01) | Primed context, but bloated, self-contradictory and Cursor-only | Keep always-on content tiny |
| Keyword-regex mode classifier (`beforeSubmitPrompt`) | Same | Shallow and over-escalated (treated "design"/"issue" as Mode 2); later unwired | Derive state from evidence, not from prompt words |
| Bash validators and tool guards | Same | **Never registered in `hooks.json`**; the tool guard always exited 0 | Enforcement that isn't wired in is just documentation |
| One CORE.md + skills + sub-agents | CORE / autopoetic-agent HEAD | Clean and portable, but entirely voluntary | Good content layer, no attestation |
| Nested model orchestrator | RP `3ef922e` → deleted `f2b4f10` | Agents couldn't reach it, and it governed nothing | Don't run a second model; govern the host agent |
| Deterministic kernel CLI + skills | RP | Correct, but only used if the agent chooses to call it | The kernel must be invoked *by hooks*, not by the model |
| MCP server | RP `8cc9cc1` | Typed and good at rejecting D/C, but **0 tool calls** in captured sessions | MCP is optional plumbing, not enforcement |
| PreToolUse legality gate | RP `c454f38` | Really blocks, but only `lambda step` commands; fails open | Gate real work, not the kernel's own CLI |
| UserPromptSubmit context injection | RP `f2b4f10` | Closest to what the original actually did: a live briefing every turn | **Inject computed state, not static doctrine** |
| Machine-checkable output trailer + DeepEval checks | autopoetic-agent | The parser and checker exist, but they ran only in offline evals | Run the checker in a **Stop hook** |

**Synthesis.** Hooks are the only surface an agent cannot ignore. Skills, commands, rules and MCP all depend on the model choosing to comply. So:

- the **content** lives in skills and one thin always-on layer;
- the **authority** is a small deterministic kernel that ships inside the plugin;
- **enforcement** happens in hooks that brief before each turn and validate after it;
- **measurement** comes from a log of every validation, which finally answers THE_IDEA's question of whether the agent actually uses the operators.

## 2. Component map

```
plugins/lambda-core/   (existing: plan-then-build skill, review-diff command, code-reviewer agent, engineering-baseline rule)
├── .claude-plugin/plugin.json           hooks → ./hooks/claude-hooks.json
├── .cursor-plugin/plugin.json           hooks → ./hooks/cursor-hooks.json
├── kernel/
│   ├── formalism.json                   vendored λ, classes, effects, constants (pinned: RP f917249)
│   ├── skeleton-magnitudes.json         20×20 |η| (or 16 exceptions + sign matrix)
│   └── lambda.mjs                       parse · check (H1–H5) · λ_eff · classify · session store · contract validator
├── hooks/
│   ├── claude-hooks.json
│   ├── cursor-hooks.json
│   ├── session-start.mjs                init session state; inject protocol digest
│   ├── prompt-brief.mjs                 inject live briefing
│   ├── post-tool-signals.mjs            tool outcomes → evidence signals → state
│   ├── commit-gate.mjs                  block `git commit` unless the last contract is Bound
│   └── stop-validate.mjs                validate the output contract (P1–P10)
├── skills/
│   ├── lambda-protocol/SKILL.md         06 in full
│   ├── lambda-operators/SKILL.md        02 operator cards
│   ├── halira/SKILL.md                  05
│   ├── state-recovery/SKILL.md          03 §4 + grounded rules (06 §4)
│   └── adversarial-attack/SKILL.md      the Non checklist
├── agents/
│   ├── adversarial-reviewer.md          performs Non out-of-context; read + test-run tools only
│   ├── halira-investigator.md           runs Mode 2 in isolation; returns the 7 artifacts
│   └── rupture-explorer.md              read-only Para/Ana: produces ≥2 genuine alternatives
├── commands/
│   ├── lambda-status.md                 show briefing, chain, λ_eff, failures
│   ├── lambda-check.md                  validate a chain ($ARGUMENTS)
│   └── halira.md                        enter Mode 2 explicitly
├── rules/lambda-protocol.mdc            Cursor only: alwaysApply digest of 06 §1–§3
└── README.md
```

**Dependencies.** Node only, with no npm install: hooks run `node ${CLAUDE_PLUGIN_ROOT}/hooks/x.mjs`. Do not require the RecursivePraxis `lambda` binary. If it is on PATH, the plugin may delegate to it behind a setting. Emporium plugins must not reference files outside their own folder, so the kernel data is vendored ([04 §6](04-dissipation-and-legality.md#6-data-the-plugin-must-vendor)).

**Session state.** Store one JSON file per host session, keyed by `session_id` (Claude passes this to every hook). Keep it **outside the repository** by default, for example `~/.cache/emporium-lambda/<session_id>.json`, so it is never committed and is not trivially edited by the agent. Validate it with a schema when loading (RP's lack of this is a known bug). The file holds:

- `signals`: failedChecks, repeatFailures, unresolvedClaims, contradictionDetected
- `state`: label and (D, C)
- `mode`
- `haliraStep`
- `mode1Failures`
- `chain`: the current unbound chain
- `lastContract`
- `bound`

## 3. Hooks: Claude Code

| Event | Matcher | Does | Output |
|---|---|---|---|
| `SessionStart` | — | Create the session state and inject the **protocol digest** (06 §1–§3, ≤60 lines). Claude Code plugins cannot ship always-on rules, so this is the always-on layer. | `hookSpecificOutput.additionalContext` |
| `UserPromptSubmit` | — | Recompute state from signals and inject the **briefing**: state, mode, HALIRA step, unbound chain, λ_eff and band, legal next operators, the recovery chain if ∅ or J=0, Mode 1 failure count. Never blocks. | `additionalContext` |
| `PostToolUse` | `Bash` | Classify the command and its result. A test/lint/build exit ≠ 0 adds to `failedChecks`. An identical failing command run again adds to `repeatFailures`, which signals ∅. If the state label changed, add a short note: "∅: stabilise before more analysis (P8)". | `additionalContext` |
| `PostToolUse` | `Edit\|Write\|MultiEdit` | Track edit churn (the same region edited back and forth reads as thrash). | `additionalContext` if thrash |
| `PreToolUse` | `Bash` | **Commit gate.** If the command is `git commit` / `git push` and the last contract is not `Bound: yes` (P1), deny with the reason and the missing evidence. Fails open on unparseable input. | `permissionDecision: "deny"` + reason |
| `PreToolUse` | `Edit\|Write` | Deny writes to the plugin's own session file, if it is ever placed in the repo. Optionally, at level `enforce`, apply the class capability schedule ([02 §1](02-operators.md#what-each-class-may-do-capability-schedule)) once the agent declares an in-flight operator (needs the MCP `step` tool; phase 4). | deny |
| `Stop` | — | **Contract validator.** Read the turn from `transcript_path`. If the turn was non-trivial (it edited files, ran a commit, or claims completion), require the §2 contract and check P1–P3, P5, P8 and P9. On failure, return a block with the violations and **legal repairs** (for example "H2 at 3: replace Non with Para or Retro"). Update the session: append the chain; if `Bound: yes` passes, reset the chain; a failed finalisation increments `mode1Failures`. **Respect `stop_hook_active`**: block at most once per turn, then log and allow, so the hook can never trap the agent in a loop. | `{"decision":"block","reason":…}` |
| `SubagentStop` | — | Same validator for sub-agent output. Agents in this plugin return the contract. | same |

Every decision is appended to `~/.cache/emporium-lambda/log.jsonl`, one record per decision:

- session
- turn
- whether a contract was present
- the chain
- violations
- whether a repair followed

This log is the **attestation instrument**. Without it the architecture is unfalsifiable.

## 4. Hooks: Cursor

Cursor's hook events and schemas differ. Keep them in `hooks/cursor-hooks.json`, and **verify each event name and payload against the current Cursor docs before implementing**. The notes below are what the prior work found:

| Need | Cursor mechanism | Notes |
|---|---|---|
| Always-on protocol | `rules/lambda-protocol.mdc` with `alwaysApply: true` | Cursor's `beforeSubmitPrompt` **cannot add context** (RP `docs/CLI_REFERENCE.md`), so the rule is the briefing channel. Keep it to the digest. |
| Commit gate | `beforeShellExecution` | Payload has `command` at the root, not `tool_input.command`. Parse both shapes or Cursor will silently pass everything. |
| Signals | `afterFileEdit`; shell results where available | — |
| Contract validation | `afterAgentResponse` / `stop` (autopoetic-agent used `afterAgentResponse` for claim verification) | It may only be able to advise, not block; check the docs |
| Live state | MCP `lambda_status` tool (`mcp.json`, `${CURSOR_PLUGIN_ROOT}`) | Compensates for the missing prompt injection |

## 5. Strictness levels

The level is set per project in `.emporium/lambda.json` (`{"level": "advise"}`) or with the environment variable `EMPORIUM_LAMBDA_LEVEL`. The default is **`advise`**.

| Level | Briefing | Stop validator | Commit gate | Capability gate |
|---|---|---|---|---|
| `off` | — | — | — | — |
| `observe` | yes | log only | log only | — |
| `advise` | yes | feedback via `additionalContext`; never blocks | warn | — |
| `enforce` | yes | **blocks once** with repairs | **denies** | optional |

Start new projects at `observe` to collect a baseline of compliance before turning enforcement on.

## 6. Skills, agents and commands

- **Skill descriptions decide loading.** Write them as triggers. Example: "Use when a test fails twice, when two requirements conflict, or before declaring work done…".
- **Agents return the contract.**
  - `adversarial-reviewer` is the external check from rule 10 of [06 §4](06-reasoning-protocol.md#4-grounded-reasoning-rules). Spawn it for the Non step on consequential changes. Give it read, grep and test-running tools only. It must not edit.
  - `halira-investigator` keeps a heavy Mode 2 run out of the main context.
  - `rupture-explorer` produces the "≥2 alternatives" artifact for Para.
- **Do not add lifecycle commands.** `/spec`, `/plan`, `/implement` and similar ones already exist in host workflows such as `lambda-core:plan-then-build` and OpenSpec. Λ steers thinking inside them.
- **No `/lambda:sense` command.** Never give the agent a way to set D/C directly. RP's `lambda sense` broke P4.

## 7. Build phases

| Phase | Deliverable | Exit test |
|---|---|---|
| 1 | Vendored kernel + `lambda.mjs` + unit tests (grammar, λ_eff against the 04 §2 table, classifier, parser) + `/lambda-check` + skills + Cursor rule | Every value in 04 §2 is reproduced; every legacy illegal chain in 08 §C is rejected |
| 2 | `SessionStart` + `UserPromptSubmit` briefing + `Stop` validator at `observe`/`advise` + JSONL log | Fixture transcripts: a valid contract passes; a missing Non on `Bound: yes` is flagged; `stop_hook_active` prevents loops |
| 3 | `PostToolUse` signals + commit gate + `enforce` level + the three agents | A repeated failing test flips the state to ∅ and the briefing prescribes stabilisation; `git commit` is denied until bound |
| 4 | Optional MCP (`lambda_status`, `lambda_check`, `lambda_step`, `lambda_bind`; strict schemas that reject D/C) + capability gate + calibration of thresholds from the log | The compliance rate is measurable across sessions |

Run `scripts/validate.sh` (and `claude plugin validate .`) at every phase, and bump `version` in both manifests when behaviour changes.

## 8. Anti-patterns

- **Prose that claims to be enforcement.** If no hook checks it, say "guidance".
- **Trusting `State:` or `Dissipation:` lines written by the model.** Recompute them.
- **Blocking without a repair.** Every denial names the legal next moves.
- **Blocking forever.** Block once per turn; fail open on parse errors; and fail open when the kernel itself errors, logging that it did.
- **Shipping the legacy numbers or sequences.** See [08 §C](08-canonical-decisions.md#c-legacy-errors-that-must-not-be-reintroduced).
- **Letting the planner target sterile J=0.** If any solver is used to suggest chains, it must respect [08 §D1](08-canonical-decisions.md#d1-thesis-vs-landing-earned-coherence).
- **Running the discipline on trivial turns.** It causes noise and training-to-ignore.
