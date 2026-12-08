# lambda-core

**Lambda Core** is an evidence-gated cognitive architecture for coding agents. It derives the agent's working condition from what the agent actually does (edits, commands, exit codes, commits), prescribes a concrete intervention when work goes wrong, and allows work to be declared done or committed only when observed evidence supports it.

- **Normative spec:** [docs/lambda-core/SPEC.md](../../docs/lambda-core/SPEC.md)
- **History:** [docs/lineage/](../../docs/lineage/README.md)

```
/plugin install lambda-core --marketplace flyingcoder/emporium
```

> Upgrading from 0.1.x: the plan-then-build skill, `/review-diff` command, code-reviewer agent and engineering-baseline rule moved to the [`praxis`](../praxis) plugin. Install `praxis@emporium` to keep them.

## How it works

| Condition | Holds when (observed) | Intervention |
| --- | --- | --- |
| **Looping** | The same command fails 3× with the same error, a file is edited back to an earlier version, or a file is edited 5× without a passing check. | Change hypothesis, method or scope, or ask the user. |
| **Conflicting** | The same check flips pass/fail with nothing changed. | Isolate the hidden variable before choosing a side. |
| **Unverified** | Files changed after the last passing verification. Edits made through Bash are caught by a git worktree snapshot. | Verify after the last edit. |
| **Uncertain** | The agent's own report lists open items or `Cannot verify` (self-reported). | Resolve or carry the items; don't claim done. |
| **Resolved** | The finalisation gate passed and nothing has changed since. | — |

**Finalisation gate** (completion claims and `git commit` / `git push`). All of these must hold:

- A passing verification (default: the test suite) ran after the last edit, its exit status was visible (not piped), and it collected more than 0 tests.
- An **executed attack** happened after the last edit: an ad-hoc probe, a run of a test created or changed for this task, or a passing independent review.
- No Looping or Conflicting condition holds.
- Existing tests weren't weakened to turn a failure green. If they were, the gate asks the user or requires a review.
- Every command cited in the completion report was actually observed.

`Cannot verify: <reason>` is always an accepted escape. It is logged, and a commit then needs the user's approval.

## Levels

Set the level in `.lambda-core.json` at the project root, or with `LAMBDA_CORE_LEVEL`. The default is **`observe`**.

| Level | Briefings | Completion claim | Commit / push |
| --- | --- | --- | --- |
| `off` | — | — | — |
| `observe` | — | logged | logged |
| `advise` | yes | logged; reported next turn | user is asked |
| `enforce` | yes | blocked once, with repairs | denied (or asked, for escapes and tamper risk) |

```json
{
  "level": "enforce",
  "verification": ["test"],
  "patterns": { "test": ["^make e2e"], "probe": ["^\\./scripts/smoke"] },
  "testFiles": ["^e2e/"],
  "parameters": { "nRepeat": 3, "nChurn": 5 }
}
```

Every parameter is an authored default until it has been calibrated from the attestation log.

## Components

| Component | Claude Code | Cursor |
| --- | --- | --- |
| Hooks (`hooks/claude-hooks.json`): SessionStart, UserPromptSubmit, Pre/PostToolUse, PostToolUseFailure, Stop, SubagentStop | ✅ | — (degraded tier, planned) |
| `/lambda-core:status`, `/lambda-core:why` | ✅ | — |
| Skills: `completion-report`, `loop-recovery`, `conflict-resolution` | ✅ | ✅ |
| Agent: `independent-reviewer` | ✅ | ✅ |

## Data

The store lives outside the repository at `~/.cache/lambda-core/` (override with `LAMBDA_CORE_HOME`):

- `sessions/<id>.events.jsonl`: the append-only event log. State is a deterministic fold over it.
- `log.jsonl`: the attestation log, one record per gate decision, briefing or review.

The CLI reads the store:

```bash
node bin/lambda-core.mjs status            # latest session for the current directory
node bin/lambda-core.mjs why
node bin/lambda-core.mjs replay <events.jsonl> [--json]
```

## Development

```bash
node --test plugins/lambda-core/tests/*.test.mjs
```

The kernel (`lib/kernel/`) is pure and dependency-free. Host-specific code lives only in `lib/runtime/`.
