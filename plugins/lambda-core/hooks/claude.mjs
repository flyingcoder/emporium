#!/usr/bin/env node
// Claude Code hook entry point: `node claude.mjs <HookEvent>` with the hook payload on stdin.
//
// Failure policy (SPEC §6.4). When Lambda Core itself fails (bad payload, invalid config, corrupt
// or unavailable store, parser or snapshot exception), it NEVER pretends enforcement happened:
// - every failure is recorded in the attestation log by kind (no payload, command or file content);
// - failurePolicy "open" (default): the action proceeds; at advise/enforce the user is told that
//   enforcement was not applied for a commit or completion that could not be evaluated;
// - failurePolicy "closed": a possible commit/push asks the user (`ask`), and a completion claim is
//   blocked once with an explanation. It never denies outright, so a broken installation cannot
//   lock the user out: the user can always approve.
// What no policy can cover: a hook process that never starts, is killed, or times out. The host
// decides those (see README "Limits").
import { readFileSync } from 'node:fs';
import { handle } from '../lib/runtime/claude.mjs';
import { loadConfig } from '../lib/runtime/config.mjs';
import { errorKind, safeMessage } from '../lib/runtime/errors.mjs';
import { attest } from '../lib/runtime/store.mjs';
import { commitOps, detectCompletionClaim } from '../lib/kernel/index.mjs';

const hookArg = process.argv[2];
let payload = null;
let inputError = null;
try {
  const raw = readFileSync(0, 'utf8');
  payload = raw.trim() ? JSON.parse(raw) : {};
} catch (e) {
  inputError = e;
}

function settings(p) {
  try {
    const cfg = loadConfig(p && typeof p.cwd === 'string' ? p.cwd : process.cwd());
    return { level: cfg.level, policy: cfg.failurePolicy };
  } catch {
    const env = process.env;
    return { level: env.LAMBDA_CORE_LEVEL || 'observe', policy: env.LAMBDA_CORE_FAILURE_POLICY === 'closed' ? 'closed' : 'open' };
  }
}

/** Could the failed invocation have been a commit/push gate or a completion gate? */
function relevance(hookEvent, p) {
  if (hookEvent === 'PreToolUse') {
    if (!p || typeof p !== 'object') return 'commit'; // unknown payload: assume the worst
    if (!['Bash', 'PowerShell'].includes(p.tool_name)) return null;
    const cmd = String((p.tool_input && p.tool_input.command) || '');
    try {
      const r = commitOps(cmd);
      return r.ops.length || r.ambiguous.length ? 'commit' : null;
    } catch {
      return /\bgit\b/.test(cmd) ? 'commit' : null;
    }
  }
  if (hookEvent === 'Stop') {
    if (!p || typeof p !== 'object') return 'complete';
    try {
      return detectCompletionClaim(p.last_assistant_message || '') || !p.last_assistant_message ? 'complete' : null;
    } catch {
      return 'complete';
    }
  }
  return null;
}

function failure(hookEvent, p, e, kind) {
  const { level, policy } = settings(p);
  const rel = relevance(hookEvent, p);
  const recorded = attest({
    hook: hookEvent, session: p && typeof p.session_id === 'string' ? p.session_id : null, level,
    error: { kind, message: safeMessage(e) }, failurePolicy: policy, relevant: rel, enforcementApplied: false,
  });
  if (level === 'off' || level === 'observe' || !rel) return null;
  const what = rel === 'commit' ? 'this commit/push' : 'this completion claim';
  const note = `Lambda Core could not evaluate ${what} (${kind}: ${safeMessage(e).slice(0, 120)})${recorded ? '' : ' and could not record the failure'}.`;
  if (policy === 'closed') {
    if (rel === 'commit') {
      return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: `${note} failurePolicy is "closed": the user must approve.` } };
    }
    if (p && p.stop_hook_active === true) return { systemMessage: `${note} Enforcement was NOT applied.` };
    return { decision: 'block', reason: `${note} failurePolicy is "closed". If the work is verified, re-state the evidence; otherwise say \`Cannot verify: <reason>\`.` };
  }
  return { systemMessage: `${note} failurePolicy is "open": enforcement was NOT applied.` };
}

let out = null;
const hookEvent = hookArg || (payload && payload.hook_event_name);
if (inputError) {
  out = failure(hookEvent, null, inputError, 'invalid-input');
} else {
  try {
    out = handle(hookEvent, payload);
  } catch (e) {
    out = failure(hookEvent, payload, e, errorKind(e));
  }
}
if (out) process.stdout.write(JSON.stringify(out));
process.exit(0);
