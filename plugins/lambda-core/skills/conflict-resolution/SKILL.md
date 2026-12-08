---
name: conflict-resolution
description: Use when evidence conflicts — a check passes then fails with nothing changed, two requirements or sources contradict each other, a test result contradicts your understanding, or Lambda Core reports Conflicting.
---

# Working a contradiction

A contradiction is information. Don't resolve it by picking the side you prefer.

1. **Contain it.** A contradiction doesn't justify unrelated conclusions. Mark it, keep reasoning locally, and don't let it "prove" an unrelated fix.
2. **Look for the hidden variable before choosing.** Find the scope, environment, timing, ordering, shared state, data, or definition under which **both** observations hold. Typical sources are:
   - test-order dependence;
   - leftover state or caches;
   - time zones and clocks;
   - concurrency;
   - environment variables;
   - network;
   - versions;
   - two meanings of one word in the requirements.
3. **Isolate it with an executed check.** For example:
   - re-run in a clean state;
   - run the single test alone, then with its neighbours;
   - pin the seed or clock;
   - print the suspected variable.
4. **Track claim status** for each claim that matters:
   - **True** or **False**: settled by evidence.
   - **Both**: evidence for and against. Refine the model; the hidden variable lives here.
   - **Neither**: no evidence. Go and get information instead of arguing.
5. **No cross-level substitution.** "My plan is sound" is not evidence that "the code works". Only runs, tests and reads are evidence about code.

Lambda Core clears Conflicting when the same check gives the same result twice in a row with nothing changed in between.
