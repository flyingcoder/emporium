// Briefings: short, concrete interventions (SPEC §4.3). Quiet unless something needs saying.

import { conditions } from './conditions.mjs';
import { REPAIRS } from './gate.mjs';

export const DIGEST = `Lambda Core is active (evidence-gated completion).
- Your working condition is derived from what you actually do: edits, commands, exit codes. It is never self-reported.
- Before you claim work is done or commit: (1) attack the change with a probe or test that loads the changed code, (2) run the project verification LAST, after all edits, on its own: no pipes, \`|| true\`, \`;\` chains or background, and with the runner's test summary visible.
- When you claim completion, end with a short report that cites only commands you ran:
    Verified: <verification command>
    Probe: <probe command or test file>
    Open: none | <open items>
  If something genuinely cannot be verified, write \`Cannot verify: <reason>\` and do not claim it is done.
- If you are told you are Looping: stop repeating the failing approach; record why it failed; change hypothesis, narrow scope, or ask the user.
- If a check gives conflicting results: find the hidden variable (environment, order, timing, state) before picking a side.`;

const URGENT = new Set(['Looping', 'Conflicting']);

function describe(c) {
  switch (c.id) {
    case 'Looping': {
      const parts = c.details.map((d) =>
        d.kind === 'repeat'
          ? `\`${d.command}\` failed ${d.count}× with the same error`
          : d.kind === 'revert'
            ? `${d.path} was edited back to an earlier version`
            : `${d.path} was edited ${d.edits}× without a passing check`,
      );
      return `Lambda Core — Looping: ${parts.join('; ')}.\n→ ${REPAIRS.LOOPING}`;
    }
    case 'Conflicting':
      return `Lambda Core — Conflicting: ${c.details.map((d) => `\`${d.command}\``).join(', ')} gave different results with nothing changed.\n→ ${REPAIRS.CONFLICTING}`;
    case 'Unverified':
      return `Lambda Core — Unverified: ${c.details[0].kind === 'never' ? 'no passing verification yet' : 'files changed since the last passing verification'}.\n→ Verify after your last edit before claiming completion.`;
    case 'Uncertain':
      return `Lambda Core — Uncertain (self-reported): ${[...(c.details[0].open || []), c.details[0].cannotVerify].filter(Boolean).join('; ')}.\n→ Gather information for open items, or carry them forward explicitly; don't claim done while they are open.`;
    default:
      return null;
  }
}

/**
 * Compose the per-prompt briefing. Returns { text, key } or null when there is nothing to say.
 * Urgent conditions repeat every prompt while they hold; others only when the condition changes.
 */
export function brief(s, ctx = {}) {
  const cs = conditions(s, ctx);
  const lines = [];
  let key = cs.length ? cs[0].id : null;
  if (cs.length) {
    const top = cs[0];
    if (URGENT.has(top.id) || top.id !== s.lastBriefKey) lines.push(describe(top));
  }
  if (s.lastClaim && !s.lastClaim.allow && s.lastClaim.turn === s.turn - 1 && s.lastClaim.missing.length) {
    lines.push(`Lambda Core — your last completion claim was not backed by evidence (missing: ${s.lastClaim.missing.join(', ')}).`);
    key = key || 'Claim';
  }
  const text = lines.filter(Boolean).join('\n');
  return text ? { text, key } : null;
}

/** One-line note after a tool call when the condition flips to Looping. */
export function toolNote(prev, next, ctx = {}) {
  const was = conditions(prev, ctx).some((c) => c.id === 'Looping');
  const now = conditions(next, ctx).find((c) => c.id === 'Looping');
  if (!was && now) return describe(now);
  return null;
}
