---
name: completion-report
description: Use before claiming that a coding task is done, fixed, implemented or passing, and before committing. Explains what evidence Lambda Core requires (an executed probe and verification after the last edit) and the short report format to end with.
---

# Finishing work under Lambda Core

Lambda Core accepts "done" and allows `git commit` only when it has **observed** the evidence. It reads tool events, not your prose.

## Order of operations

1. Make the change.
2. **Attack it.** Run something that could prove it wrong:
   - an ad-hoc probe: `node -e …`, `python -c …`, or a script such as `scripts/repro-<issue>.js`;
   - or add or modify a test that targets the change, then run it.
   Try the edges: empty or invalid input, boundaries, the opposite of the happy path. A probe that only repeats the happy path is not an attack.
3. **Verify last.** Run the project's verification (normally the test suite) **after every edit**, including edits to probes and tests. Any change afterwards, even one made through `sed` or a redirect, makes the verification stale.
4. Run verification as **its own command**, before the commit command. The commit gate decides before a chained command such as `npm test && git commit` runs, so the chained test hasn't happened yet.
5. Don't pipe verification into `head` or `tail`. That hides the exit status, so the outcome counts as unknown. If you must, use `set -o pipefail; npm test | tail -40`.

## Report

End the message that claims completion with:

```
Verified: <the verification command you ran>
Probe: <probe command or test file>; <…>
Open: none | <item>; <item>
```

Cite only commands you actually ran after your last edit. Lambda Core cross-checks every citation against what it observed.

## When you can't verify

If verification is genuinely impossible (no test environment, external service, missing credentials), don't claim it's done. Write:

```
Cannot verify: <reason>
```

That is logged and accepted. A commit then needs the user's approval.

## Tests you changed

If you modify an **existing** test after a failing run and it then passes, Lambda Core flags tampering risk. Explain why the test was wrong, then ask for an independent review (the `independent-reviewer` agent) or the user's approval.
