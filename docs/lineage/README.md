> **Lineage, not specification.** This folder is historical and research material inherited from Lambda Engine (autopoetic-agent) and RecursivePraxis. It is **non-normative**. It does not dictate Lambda Core's implementation, and its own "Authority" section below no longer applies. The authoritative specification is [docs/lambda-core/SPEC.md](../lambda-core/SPEC.md). Where the two disagree, the specification wins.

# Λ-Engine cognitive architecture — development context

These documents are the context pack for building Emporium's **core reasoning plugin, `lambda-core`** (`plugins/lambda-core/`): a Claude Code + Cursor plugin that makes every agent's decisions, next moves and reasoning follow the Λ-Engine (Lambda Engine) architecture of **20 Controlled Rupture Operators**.

> **Core thesis.** Contradiction-as-fuel, not contradiction-as-error. Productive contradiction (J′≠0) drives adaptive intelligence.
> — `recursive-ai-framework/README.md:86`

The architecture has been written down at least six times: a theory corpus, a Python compiler, a Cursor rule pack, a portable `CORE.md`, the autopoetic-agent package and the RecursivePraxis TypeScript kernel. The versions disagree in dozens of places. This pack **collapses them into one canonical specification**, says where each piece came from, and records every place where it had to choose between them.

## Reading order

| # | File | Read it when you need… |
|---|---|---|
| 01 | [thesis-and-lineage.md](01-thesis-and-lineage.md) | what the architecture is for, where it came from, and how far to trust each source |
| 02 | [operators.md](02-operators.md) | the 20 operators: definitions, classes, λ, failure modes, tool affinity |
| 03 | [phase-states-and-modes.md](03-phase-states-and-modes.md) | J=0 / S* / ∅, how to detect them, Mode 1 vs Mode 2, transitions and recovery |
| 04 | [dissipation-and-legality.md](04-dissipation-and-legality.md) | the formulas, constants, hard grammar rules and a legality algorithm you can implement |
| 05 | [halira-protocol.md](05-halira-protocol.md) | the 7-step Mode 2 protocol for foundational contradictions |
| 06 | [reasoning-protocol.md](06-reasoning-protocol.md) | **the per-turn procedure the plugin enforces**, the output contract, and a playbook for software-development work |
| 07 | [plugin-enforcement-architecture.md](07-plugin-enforcement-architecture.md) | how to build the plugin: surfaces, hooks, strictness levels, what failed before |
| 08 | [canonical-decisions.md](08-canonical-decisions.md) | every conflict between sources and the resolution this pack adopts; open questions for the maintainer |
| 09 | [glossary.md](09-glossary.md) | symbols and terms |
| 10 | [sources.md](10-sources.md) | where every source lives, with commit hashes |

**Short path for an agent writing plugin code:** read 06, 04 and 07, then use 02 as a reference.
**Short path for an agent that is being governed by the plugin:** 06 §1–§3 is the entire contract.

## Authority

When documents conflict, use this order:

1. **This pack**, specifically [08-canonical-decisions.md](08-canonical-decisions.md) for any item it lists.
2. **Machine truth:** `RecursivePraxis/src/assets/formalism.json` + `commutator_skeleton.json`, executed by `RecursivePraxis/src/kernel/*.ts`. Every λ value in this pack was recomputed from these files.
3. **Agent-behaviour truth:** `ai-labs/.cursor/lambda/CORE.md`, which is identical to `autopoetic-agent/lambda-engine/CORE.md`.
4. Everything else is **inspiration only**. That covers the legacy Cursor rule pack (`RecursivePraxis/docs/inspirations/lambda-engine/dot-cursor/`), the autopoetic-agent commit `468d497`, and the recursive-ai-framework corpus.

Do not copy any λ_eff number from a legacy source. Most of them are plain averages of the operator λ values, not the pairwise formula, and several legacy canonical sequences break the hard grammar. See 08 §C.

## Honesty contract (applies to everything built from this pack)

These caveats were written by the system's own authors at different times. They are binding on the plugin:

- The core equation `∂Ξ/∂t = ∫ (S↔Λ) × [⧉(ΔS○¬ΔΛ) – ∇τ] dV` is a **mnemonic, not a computation**.
- λ values, (ΔD, ΔC) effect vectors, commutator signs and basin percentages are **authored design parameters, not measurements**. The "60% of phase space is S*" figure is just the area of hand-drawn threshold regions in the unit square ([01 §4](01-thesis-and-lineage.md#4-what-is-measured-and-what-is-authored)).
- "Labeling steps without doing the underlying discipline provides no benefit. The vocabulary isn't magic." (CORE.md). An operator label counts only when the **artifact** it requires exists: alternatives, a counterexample, a test, or a committed decision.
- The agent never self-certifies its state with numbers it made up. Signals go in and the formula produces the output.
