---
description: Explain Lambda Core's most recent gate decision (why a completion claim or commit was blocked) and what evidence would satisfy it.
allowed-tools: Bash(node *)
---

!`node "${CLAUDE_PLUGIN_ROOT}/bin/lambda-core.mjs" why --session "${CLAUDE_SESSION_ID}" --cwd "$PWD" || true`

Explain the decision above to the user in plain language: what was missing, and the concrete next step that would satisfy each item. Do not run other commands or change anything.
