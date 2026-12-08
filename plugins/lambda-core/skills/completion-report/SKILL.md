---
name: completion-report
description: Use before claiming that a coding task is done, fixed, implemented or passing, and before committing. Explains what evidence Lambda Core requires (a probe that targets the changed code, and a verification whose exit status and test summary are visible, after the last edit) and the short report format to end with.
---

# Finishing work under Lambda Core

Lambda Core accepts "done" and allows `git commit` only when it has **observed** the evidence. It reads tool events, not your prose.

## Order of operations

1. Make the change.
2. **Attack it.** Run something that could prove it wrong, and that **loads the code you changed**:
   - an ad-hoc probe that imports the changed module: `node -e "const f = require('./src/changed'); …"`, `python -c "from pkg.changed import f; …"`;
   - or a script such as `scripts/repro-<issue>.js` that imports it;
   - or add or modify a test that imports the changed module, then run it.
   A probe that touches no changed file (`node -e "console.log(1)"`, `curl https://example.com`) is not counted. Neither is a failing one. Try the edges: empty or invalid input, boundaries, the opposite of the happy path.
3. **Verify last.** Run the project's verification (normally the test suite) **after every edit**, including edits to probes and tests. Any change afterwards, even one made through `sed` or a redirect, makes the verification stale.
4. Run verification as **its own command**, before the commit command. The commit gate decides before a chained command such as `npm test && git commit` runs, so the chained test hasn't happened yet.
5. Make the exit status and the test summary visible. Don't pipe verification into `head`/`tail`/`grep`, don't add `|| true`, don't follow it with other commands (`npm test; echo done`), and don't run it in the background. Each of those makes the outcome unknown. If you must pipe, use `set -o pipefail; npm test 2>&1 | tee test.log`.
6. The runner's own summary (e.g. `# pass 12`, `Tests: 12 passed`) must appear in the output, with at least one test. A command that exits 0 without running tests is not verification.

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
