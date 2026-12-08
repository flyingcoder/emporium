---
name: loop-recovery
description: Use when Lambda Core reports Looping — the same command failing repeatedly with the same error, a file being edited back to an earlier version, or many edits without a passing check — or whenever you notice you are retrying the same fix.
---

# Getting out of a loop

Repeating a failing approach adds no information. Stop and change something material.

1. **Name the loop.** Which command or file? How many attempts? What did each attempt assume?
2. **Record the residue.** In one or two sentences, why did the approach fail? Carry that into the next attempt, so a collapse leaves something behind.
3. **Change one of these.** Don't re-run the same thing unchanged.
   - **Hypothesis:** state a different cause and design a check that would distinguish it from the last one. A targeted probe is better than a full re-run.
   - **Method:** read the failing code path end to end, add logging, bisect (`git stash`, `git bisect`), or reduce to a minimal reproduction.
   - **Scope:** fix the smallest failing case first, and quarantine the rest.
   - **Ask:** if you lack information only the user has (intended behaviour, environment, credentials), ask a precise question instead of guessing.
4. **Check for drift.** Re-read the original request. If your recent work no longer serves it, return to the last state that did.

Lambda Core treats the loop as resolved when the next failure is different, a different command or file is targeted, or a check passes.
