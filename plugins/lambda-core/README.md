# lambda-core

**Lambda Core** evaluates observable development activity and applies evidence-based controls to supported finalisation operations. It derives a coding agent's working condition from what the host reports the agent did: edits, commands, exit statuses and commits. It prescribes a concrete intervention when work goes wrong. Work can be declared done, or committed through an observed git command, only when observed evidence supports it.

It does not verify the agent's reasoning, and it does not protect every commit (see [Limits](#limits)).

- **Normative spec:** [docs/lambda-core/SPEC.md](../../docs/lambda-core/SPEC.md)
- **History:** [docs/lineage/](../../docs/lineage/README.md)

```
/plugin install lambda-core --marketplace flyingcoder/emporium
```

> Upgrading from 0.1.x: the plan-then-build skill, `/review-diff` command, code-reviewer agent and engineering-baseline rule moved to the [`praxis`](../praxis) plugin. Install `praxis@emporium` to keep them.

## Reasoning flow

From 0.4.0, the agent follows a **reasoning chain**: a short sequence of steps, each with a "done when" result ([SPEC §5.6](../../docs/lambda-core/SPEC.md#56-reasoning-flow-guidance-layer-decision-2026-12-09)). The flow is guidance, not enforcement. Nothing blocks on it, and the finalisation gate below is unchanged.

- **On automatically.** The flow ships as the output style `output-styles/lambda-core.md`, which is part of the system prompt. Its `force-for-plugin: true` applies it whenever the plugin is enabled. `keep-coding-instructions: true` keeps Claude Code's default engineering instructions. To turn the flow off, disable the plugin.
  - It replaces any output style you selected yourself.
  - If another enabled plugin also forces a style, the first one loaded wins.
- **How the chain is chosen:**
  1. A slash command or skill that carries a chain supplies it. `/lambda-core:halira` and `/lambda-core:challenge` are boilerplate, not defined yet.
  2. Otherwise the agent uses the default chain, `Telo → Kata → Non → Ortho → Latch`.
  3. If the default doesn't fit, the agent writes its own chain and checks it with the `check_chain` MCP tool. It revises at most twice.
- **Profile (the agent's identity):** `profiles/default.json` holds the 20 operators with their authored λ, plain `do`/`doneWhen` instructions, the rules, the state chains, the playbook and the default chain. `profiles/default.skeleton.json` holds the commutator magnitudes. Both come from the quarry (formalism v2.0.0, skeleton v2.1.0, RecursivePraxis `f917249`) and are used as-is.

After editing the profile, regenerate the style. A test fails if the style is out of date.

**Defining a command's chain:**
1. Put operator IDs in the command's `chain:` frontmatter field.
2. Run `check-chain` on that chain.
3. Replace the command body with the steps it prints.

The flow test checks that the chain is valid and that the body matches it. An empty `chain:` is reported as "not defined yet".

```bash
node bin/lambda-core.mjs build-style                     # regenerate output-styles/lambda-core.md
node bin/lambda-core.mjs check-chain "Retro → Non → Weave → Ortho → Latch"
```

## What it observes

| Source (Claude Code hook) | What is recorded | Kind |
| --- | --- | --- |
| `PostToolUse` `Edit` / `Write` / `MultiEdit` / `NotebookEdit` | path, content hash, test-file flag, module references in test files | observed |
| `PreToolUse` / `PostToolUse` / `PostToolUseFailure` `Bash` | command, host execution status, test summary, worktree snapshot before and after | observed |
| `PowerShell` | recorded, but **never** counted as evidence (the shell parser is bash-only) | observed |
| git worktree snapshot | content identity of every path that differs from HEAD | observed |
| `SubagentStop` of `independent-reviewer` | the reviewer's verdict, cross-checked against the reviewer's own commands and `Read` calls | self-reported, cross-checked |
| `Stop` | completion claim and completion report | self-reported, cross-checked |

**Execution status** comes only from the host. Claude Code reports no exit code on success: `PostToolUse` means the call exited 0, and `PostToolUseFailure` carries `Exit code N`. A background run (`run_in_background`), an interrupted run, or a failure without an exit-code line is **unknown**, never a pass.

## What counts as evidence

**Verification.** A run of a configured verification class (default `test`) counts only when all of these hold:

1. The host reported success, and that status is **attributable** to the verification command. The shell parser establishes this. A run is not attributable when it is followed by `|| true`, is not the last command of a `;` chain, is piped without `pipefail`, or sits inside `if`/`for`/`eval`, a dynamic command or a background job. Quoted text such as `echo "&& npm test"` is an argument, never a command.
2. For `test`: the output has a recognised runner summary (node:test/TAP, jest/vitest, pytest, go, cargo) with 0 failures and at least `minTests` tests (default 1). The summary is trusted only when the test runner is the only command in the call that prints output. A runner followed by `echo "# pass 50"` does not count, and neither does output containing conflicting summaries.
3. `typecheck`, `lint` and `build` collect no tests. A visible, attributable exit 0 is their whole criterion, and they never claim that tests ran.
4. The worktree snapshot was identical before and after the run, and is identical at gate time.

**Probe (the attack).** A probe-class command is only a **candidate**: `node -e`, `python -c`, a `repro`/`probe` script, `curl` and so on. It becomes evidence when it passes with an attributable status **and** its text, or the script it runs, references a file changed in this task (e.g. `require('./src/slug')`). These also count:

- a passing targeted run of a test file written for this task that imports changed code;
- such a test exercised by the final valid verification;
- a validated independent review;
- a command matching a configured `targetedProbe` pattern that passed.

What cannot be established: that the probe exercises the changed lines, or that its assertions are meaningful.

**Independent reviewer.** A reviewer's `Verdict: pass` counts only if the reviewer's own commands after the last change (matched by `agent_id`) show all of these:

- it inspected the change (`git diff`/`show`/`status`/`log`);
- it read or referenced a changed source file (its `Read` calls in its transcript, or its commands);
- it ran its own valid verification;
- it ran its own targeted probe;
- its latest verification and probe passed;
- every command cited in its `Evidence:` lines was observed passing.

Anything else is recorded as `rejected`, with reasons.

## Finalisation gate

Completion claims (Stop) and gated git operations (`commit`, `push` by default) need all of:

- valid verification after the last change (above);
- a validated probe after the last change;
- no Looping or Conflicting condition;
- no unreviewed tamper risk: existing tests **or test configuration** (`package.json`, `jest.config.*`, `pytest.ini`, `Makefile`, …) modified after a failing run;
- every command cited in the completion report observed;
- a complete worktree snapshot (inside a git repository).

Some gaps can't be repaired by the agent doing more work: tamper risk, an incomplete snapshot, a failing review, an ambiguous commit, corrupt state, or an evaluation error. For those the decision is `ask`, and the user decides. `Cannot verify: <reason>` is always an accepted escape for a completion claim. It is logged, and a commit then needs the user's approval.

### Commit coverage

These are detected anywhere in a command line:

- `git commit` / `git push`, including `git -C dir …` and `git -c k=v …`;
- through `env`, `command`, `time`, `timeout`, `nice`, `nohup`, `sudo`, `exec` or `xargs`;
- by absolute path (`/usr/bin/git`) or escaped/quoted name (`\git`, `"git"`);
- inside `bash -c '…'`, `eval`, subshells, `$( … )` or control flow;
- chained with other commands.

A commit line that also runs content-changing commands (`sed -i … && git commit -am …`) is denied even when the evidence is fresh, because the gate checks the tree before the line runs.

A command that *may* commit but cannot be classified (`eval "$CMD"`, `$GIT commit`, an unknown git alias such as `git ci`, a heredoc fed to a shell, PowerShell) is gated like a commit. If evidence is then missing, `commitGate.ambiguous` decides: `ask` (default), `deny` or `allow`.

**Not covered:** commits made by scripts, `make` targets, git alias expansions, IDE actions, other VCS clients, or anything outside Claude Code's Bash tool. Other git operations that create commits (`merge`, `rebase`, `cherry-pick`, `am`, `pull`) are also not gated unless added to `commitGate.gated`. When HEAD moves during a command that visibly runs no git, Lambda Core records it and tells the user afterwards. It cannot prevent it.

## Levels

Set the level in `.lambda-core.json` at the project root, or with `LAMBDA_CORE_LEVEL`. The default is **`observe`**.

| Level | Briefings | Completion claim | Commit / push |
| --- | --- | --- | --- |
| `off` | — | — | — |
| `observe` | — | logged | logged |
| `advise` | yes | logged; reported next turn | user is asked |
| `enforce` | yes | blocked once, with repairs | denied (or asked, for user-resolvable gaps) |

Mid-session, the config file can raise the level but not lower it, because the agent can write files. At `advise` and above, edits to `.lambda-core.json` through Edit/Write or a recognisable shell write need the user's approval. To lower the level, start a new session or use `LAMBDA_CORE_LEVEL`.

## Configuration

```json
{
  "level": "enforce",
  "failurePolicy": "closed",
  "verification": {
    "mode": "all",
    "classes": ["test", "typecheck"],
    "criteria": { "test": { "requireSummary": true, "minTests": 1 } }
  },
  "patterns": {
    "test": ["^make e2e"],
    "probe": ["^\\./scripts/smoke"],
    "targetedProbe": ["^\\./scripts/smoke"]
  },
  "testFiles": ["^e2e/"],
  "parameters": { "nRepeat": 3, "nChurn": 5 },
  "snapshot": { "required": true, "maxPaths": 10000, "maxBytes": 268435456, "timeoutMs": 5000 },
  "commitGate": { "ambiguous": "ask", "gated": ["commit", "push"] }
}
```

| Key | Default | Meaning |
| --- | --- | --- |
| `level` | `observe` | see Levels |
| `failurePolicy` | `open` | what happens when Lambda Core itself fails (below) |
| `verification` | `["test"]` | array = any of these classes; `{ mode: "all", classes }` = every class |
| `verification.criteria.test.requireSummary` | `true` | `false` accepts a test run without a parseable summary (weaker; the run is then recorded with an unknown test count) |
| `verification.criteria.test.minTests` | `1` | minimum tests collected |
| `patterns.<class>` | — | extra regexes matched against each parsed simple command (`exe args…`), not raw text. Anchor them. |
| `patterns.targetedProbe` | — | commands accepted as targeted attacks. They must still pass. |
| `testFiles` | — | extra test-file path regexes |
| `snapshot.required` | `true` | `false`: an unavailable snapshot is a warning instead of a gap |
| `snapshot.maxPaths` / `maxBytes` / `timeoutMs` | 10000 / 256 MiB / 5000 | beyond these the snapshot is **incomplete**, never approximated |
| `commitGate.ambiguous` | `ask` | `ask` / `deny` / `allow` for commands that may commit |
| `commitGate.gated` | `["commit","push"]` | extra git subcommands to gate (`merge`, `rebase`, …) |

Invalid configuration is reported to the user at session start and to the attestation log. Valid parts still apply, and an invalid `failurePolicy` is treated as `closed`. Environment overrides: `LAMBDA_CORE_LEVEL`, `LAMBDA_CORE_FAILURE_POLICY`.

## When Lambda Core fails

Every internal failure is recorded by kind: `invalid-input`, `invalid-config`, `corrupt-state`, `storage-unavailable`, `parser-error`, `snapshot-failure` or `internal`. Records include no payload, command or file content. Lambda Core never reports that enforcement happened when it didn't.

| | `failurePolicy: open` (default) | `failurePolicy: closed` |
| --- | --- | --- |
| a commit/push could not be evaluated | proceeds; the user is told enforcement was **not** applied | **ask**: the user approves or rejects |
| a completion claim could not be evaluated | proceeds; the user is told | blocked once, with an explanation |
| unreadable event-log records | evaluated without them; a warning is recorded | **ask** on commit (`STATE_INTEGRITY`) |
| incomplete snapshot | `ask` (missing evidence, not a failure) | `ask` |

`closed` never denies outright, so a broken installation cannot lock you out: you can always approve.

**What no policy can guarantee.** If the hook process never starts, is killed, or times out (missing `node`, a crash before the policy code runs, the 15 s hook timeout), the host decides, and Claude Code lets the action proceed. The exception is a hook configured with `"onFailure": "block"` (Claude Code ≥ 2.1.295). Lambda Core does not set it by default, because then a broken installation would block every Bash call. `Stop` hooks ignore `onFailure`.

## Limits

- Lambda Core sees only what Claude Code's hooks report: Edit/Write/MultiEdit/NotebookEdit and Bash. (Claude Code 2.1.332 no longer lists a `MultiEdit` tool; the matcher remains for hosts that do.) Changes made by other tools (MCP servers, the IDE, other processes) are seen only through the worktree snapshot. Files git ignores are not in the snapshot.
- The shell analysis is conservative, not a bash interpreter. It cannot see aliases, functions defined earlier in the shell session, `find -exec`, `make` recipes, or what a script does. Such commands are not evidence, and if they may commit, they are ambiguous.
- A test summary shows what a runner printed, not that the tests are meaningful. A project whose test command is itself fake (`"test": "echo '# pass 1'"`) defeats verification. Changing that definition after a failure is flagged as tamper risk.
- A probe's relation to the change is established by references (paths, module specifiers), not by coverage.
- The independent reviewer's independence from the author's rationale is a prompt contract. Lambda Core cannot inspect what the author told it.
- Completion-claim detection is a heuristic phrase match.

## Components

| Component | Claude Code | Cursor |
| --- | --- | --- |
| Hooks (`hooks/claude-hooks.json`): SessionStart, UserPromptSubmit, Pre/PostToolUse, PostToolUseFailure, Stop, SubagentStop | ✅ | — (degraded tier, planned) |
| `/lambda-core:status`, `/lambda-core:why` | ✅ | — |
| Skills: `completion-report`, `loop-recovery`, `conflict-resolution` | ✅ | ✅ |
| Agent: `independent-reviewer` | ✅ | ✅ |
| Output style `lambda-core` (reasoning flow, forced on) | ✅ | — (Cursor has no output styles; an `alwaysApply` rule is planned) |
| MCP tool `check_chain` (`.mcp.json` / `mcp.json`) | ✅ | ✅ |
| `/lambda-core:halira`, `/lambda-core:challenge` (boilerplate) | ✅ | ✅ |

## Data

The store lives outside the repository at `~/.cache/lambda-core/` (override with `LAMBDA_CORE_HOME`). Directories are created with mode `0700`, files with `0600`.

- `sessions/<id>.events.jsonl`: the append-only event log. Every event has a unique `eid`, and each hook invocation appends with one `O_APPEND` write. State is a deterministic fold over the log; duplicate deliveries of a tool call are dropped.
- `log.jsonl`: the attestation log, one record per gate decision, briefing, review or failure.

```bash
node bin/lambda-core.mjs status            # latest session for the current directory
node bin/lambda-core.mjs why
node bin/lambda-core.mjs replay <events.jsonl> [--json]
```

## Development

```bash
node --test plugins/lambda-core/tests/*.test.mjs
bash scripts/validate.sh
```

The kernel (`lib/kernel/`) is pure and dependency-free. Host-specific code lives only in `lib/runtime/`. `tests/adversarial.test.mjs` is the acceptance suite for enforcement integrity: every scenario tries to finalise on false, fabricated, irrelevant or incomplete evidence.
