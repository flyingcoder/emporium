# lambda-core

**Lambda Core** is an evidence-gated cognitive architecture for coding agents. It derives the agent's working condition (Unverified, Uncertain, Looping, Conflicting, Resolved) from observable events, and allows work to be declared done or committed only when the evidence supports it.

**Status: in development. This version ships no components.** The normative design is [docs/lambda-core/SPEC.md](../../docs/lambda-core/SPEC.md); its history is in [docs/lineage/](../../docs/lineage/README.md).

> Upgrading from 0.1.x: the plan-then-build skill, `/review-diff` command, code-reviewer agent and engineering-baseline rule moved to the [`praxis`](../praxis) plugin. Install `praxis@emporium` to keep them.
