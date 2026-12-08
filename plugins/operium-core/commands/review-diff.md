---
name: review-diff
description: Review the current uncommitted git diff for bugs, risky changes, and missing tests.
---

Review the current working-tree changes (`git diff` and `git diff --staged`).

For each finding give: file and line, what is wrong, a concrete failure scenario,
and a suggested fix. Rank findings most severe first. Focus on correctness bugs,
security issues, and missing tests — skip pure style nits unless asked.
If there are no changes, say so and stop.
