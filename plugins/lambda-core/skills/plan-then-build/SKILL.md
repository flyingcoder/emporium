---
name: plan-then-build
description: Use when the user asks for a non-trivial feature or refactor touching more than one file. Produces a short written plan, confirms scope, then implements in small verified steps.
---

# Plan, then build

1. **Restate the goal** in one or two sentences, including what is explicitly out of scope.
2. **Survey** the relevant code before proposing changes. Name the files you will touch.
3. **Write a plan** as a numbered list of small steps, each independently verifiable
   (a test, a build, a command whose output you can check).
4. **Confirm** the plan with the user when the change is large, risky, or ambiguous;
   otherwise proceed.
5. **Implement step by step.** After each step, run the check you named and fix
   failures before moving on.
6. **Report** what changed, what was verified, and anything skipped or left open.
