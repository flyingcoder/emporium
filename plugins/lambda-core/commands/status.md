---
description: Show Lambda Core's current condition for this session, what the commit gate would decide right now, and which evidence is missing.
allowed-tools: Bash(node *)
---

!`node "${CLAUDE_PLUGIN_ROOT}/bin/lambda-core.mjs" status --session "${CLAUDE_SESSION_ID}" --cwd "$PWD" || true`

Relay the Lambda Core status above to the user in at most five lines: the condition, the commit-gate decision, and any missing evidence with its repair. Do not run other commands or change anything.
