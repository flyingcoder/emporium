// Evidence model (SPEC §4.4). Pure functions over events and folded state.
//
// Separation of concerns:
//   exec      — what the HOST reported about the whole Bash call: success | failure | unknown
//   check     — one verification/probe command inside the call, and whether that exec status is
//               attributable to it (shell.mjs)
//   run       — the assessed result of a check: valid | failed | unknown | unconfirmed | untrusted | zero
// Only `valid` runs are evidence. Everything else explains what is missing.

import { extractRefs, relatedPath } from './refs.mjs';
import { citationMatches } from './classify.mjs';

export const treeId = (t) => (typeof t === 'string' ? t : t && typeof t === 'object' ? t.id ?? null : null);
export const treeReason = (t) => (t && typeof t === 'object' ? t.reason ?? null : null);

/** Host execution status of an event, supporting legacy `outcome`-only events. */
export function execOf(e) {
  if (e.exec === 'success' || e.exec === 'failure' || e.exec === 'unknown') return e.exec;
  if (e.outcome === 'pass') return 'success';
  if (e.outcome === 'fail') return 'failure';
  return 'unknown';
}

/** Outcome of the command's primary class, given its attributability. */
export function outcomeOf(exec, attributable, summary) {
  const visibleFailure = summary && summary.failed > 0;
  if (exec === 'unknown') return visibleFailure ? 'fail' : 'unknown';
  if (exec === 'failure') return attributable || visibleFailure ? 'fail' : 'unknown';
  return attributable ? (visibleFailure ? 'fail' : 'pass') : visibleFailure ? 'fail' : 'unknown';
}

/**
 * Assess one verification check.
 *   check:    { cls, attributable }
 *   exec:     host status of the whole call
 *   blockers: reasons the run cannot be evidence regardless of exit status (background, tree changed …)
 *   summary:  parsed test summary (or null); summaryTrusted: whether it can be attributed to the runner
 */
export function assessRun({ check, exec, blockers, summary, summaryTrusted, criteria }) {
  const visibleFailure = summary && summary.failed > 0 && !summary.ambiguous;
  if (exec === 'failure' && (check.attributable || visibleFailure)) return { status: 'failed', reason: 'exit-status' };
  if (visibleFailure && check.cls === 'test' && summaryTrusted) return { status: 'failed', reason: 'summary-failures' };
  if (blockers.length) return { status: 'unknown', reason: blockers[0] };
  if (!check.attributable) return { status: 'unknown', reason: 'not-attributable' };
  if (exec !== 'success') return { status: 'unknown', reason: 'no-exit-status' };
  if (check.cls !== 'test') return { status: 'valid', reason: null, collected: null };
  const c = (criteria && criteria.test) || { requireSummary: true, minTests: 1 };
  if (!summary) return c.requireSummary ? { status: 'unconfirmed', reason: 'no-summary' } : { status: 'valid', reason: 'summary-not-required', collected: null };
  if (!summaryTrusted || summary.ambiguous) return { status: 'untrusted', reason: summary.ambiguous ? 'ambiguous-summary' : 'mixed-output' };
  if (summary.failed > 0) return { status: 'failed', reason: 'summary-failures' };
  if (summary.collected < (c.minTests ?? 1)) return { status: 'zero', reason: `collected ${summary.collected}`, collected: summary.collected };
  return { status: 'valid', reason: null, collected: summary.collected };
}

const RUN_CODE = {
  failed: 'VERIFICATION_FAILED',
  unknown: 'UNKNOWN_OUTCOME',
  unconfirmed: 'NO_TEST_SUMMARY',
  untrusted: 'UNTRUSTED_SUMMARY',
  zero: 'ZERO_TESTS',
};

/** Is the snapshot mandatory in this context? (Inside a git worktree, unless configured optional.) */
export function snapshotRequired(s, ctx) {
  return ctx.tree !== undefined && s.params.snapshot === 'required' && treeReason(ctx.tree) !== 'not-a-git-repo';
}

/**
 * Per-class verification status for the gate.
 * Returns { ok, mode, entries: [{ cls, ok, code?, detail? }] }.
 */
export function verificationStatus(s, ctx = {}) {
  const { mode, classes } = s.params.verification;
  const cur = treeId(ctx.tree);
  const needSnap = snapshotRequired(s, ctx);
  const entries = classes.map((cls) => {
    const r = s.verifyRuns[cls];
    if (!r) return { cls, ok: false, code: 'NO_VERIFICATION' };
    if (r.seq < s.lastEditSeq) return { cls, ok: false, code: 'STALE_VERIFICATION', detail: { cmd: r.cmd, why: 'files changed after it ran' } };
    if (r.status !== 'valid') return { cls, ok: false, code: RUN_CODE[r.status] || 'UNKNOWN_OUTCOME', detail: { cmd: r.cmd, why: r.reason } };
    if (ctx.tree !== undefined) {
      if (cur && r.tree && cur !== r.tree) return { cls, ok: false, code: 'STALE_VERIFICATION', detail: { cmd: r.cmd, why: 'the worktree changed after it ran' } };
      if (needSnap && (!cur || !r.tree)) {
        return { cls, ok: false, code: 'SNAPSHOT_INCOMPLETE', detail: { cmd: r.cmd, why: !cur ? treeReason(ctx.tree) || 'unavailable' : r.treeReason || 'no snapshot when it ran' } };
      }
    }
    return { cls, ok: true, collected: r.collected ?? null };
  });
  const ok = mode === 'all' ? entries.every((x) => x.ok) : entries.some((x) => x.ok);
  return { ok, mode, entries };
}

/** Changed non-test paths in the current task (the "change" a probe must relate to). */
export function changeTargets(s) {
  return Object.entries(s.changed)
    .filter(([, v]) => !v.test)
    .map(([p]) => p);
}

/** First argument of an interpreter invocation (the probe script itself), excluded from relation. */
function scriptArg(text) {
  const w = String(text).split(' ');
  if (w.length < 2) return [];
  const i = w[0] === 'deno' || (w[0] === 'bun' && w[1] === 'run') || (w[0] === 'npx' && w[1] === 'tsx') ? 2 : 1;
  const a = w[i];
  return a && !a.startsWith('-') ? [a] : [];
}

/**
 * Relate a probe candidate to the change. Returns { related: path | 'configured' | null, why }.
 * A configured `targetedProbe` pattern identifies a command as targeted; it never makes it pass.
 */
export function relateProbe(s, text, scriptRefs = [], targeted = []) {
  if (targeted.some((re) => re.test(text))) return { related: 'configured', why: 'matches a configured targetedProbe pattern' };
  const targets = changeTargets(s);
  if (!targets.length) return { related: null, why: 'no changed source files are known' };
  const refs = [...extractRefs(text), ...scriptRefs];
  const hit = relatedPath(refs, targets, scriptArg(text));
  return hit ? { related: hit, why: `references ${hit}` } : { related: null, why: 'does not reference any changed file' };
}

/** A created/modified test file counts as an attack only if it references a changed source file. */
export function testFileRelated(s, tf) {
  if (tf.configured) return true;
  const targets = changeTargets(s);
  if (!targets.length) return false;
  return !!relatedPath(tf.refs || [], targets);
}

/* ------------------------------------------------------------------------------------------------ */
/* Independent reviewer attestation                                                                  */
/* ------------------------------------------------------------------------------------------------ */

export const REVIEW_REASONS = {
  NO_AGENT_ID: 'the review has no agent id, so its commands cannot be attributed',
  NO_COMMANDS: 'the reviewer ran no commands after the last change',
  NO_DIFF_INSPECTION: 'the reviewer did not inspect the change (no passing git diff / git show / git status)',
  NO_SOURCE_INSPECTION: 'the reviewer did not read or reference any changed source file',
  NO_OWN_VERIFICATION: 'the reviewer did not run a valid verification itself',
  NO_OWN_PROBE: 'the reviewer did not run a probe that targets the change',
  LAST_CHECK_NOT_PASSING: "the reviewer's most recent verification or probe did not pass",
  NO_EVIDENCE_LINES: 'the verdict has no Evidence lines',
  CITED_UNOBSERVED: 'the verdict cites commands the reviewer was not observed running successfully',
};

const looseMatch = (observed, cited) => citationMatches(observed, cited);

/**
 * Validate a reviewer verdict against the reviewer's own observed events.
 *   e: { agent, verdict: 'pass'|'fail'|'none', cites: [command strings], reads: [paths] }
 * Returns { verdict: 'pass'|'fail'|'none'|'rejected', reasons: [codes], detail }.
 */
export function assessReview(s, e) {
  const verdict = e.verdict === 'pass' || e.verdict === 'fail' ? e.verdict : 'none';
  if (verdict !== 'pass') return { verdict, reasons: [] };
  const reasons = [];
  const detail = {};
  if (!e.agent) return { verdict: 'rejected', reasons: ['NO_AGENT_ID'] };
  const cmds = ((s.agents[e.agent] && s.agents[e.agent].cmds) || []).filter((c) => c.seq > s.lastEditSeq);
  if (!cmds.length) return { verdict: 'rejected', reasons: ['NO_COMMANDS'] };

  if (!cmds.some((c) => c.inspect)) reasons.push('NO_DIFF_INSPECTION');
  const targets = changeTargets(s);
  if (targets.length) {
    const reads = e.reads || [];
    const viaRead = relatedPath(reads, targets);
    const viaCmd = cmds.some((c) => c.exec === 'success' && relatedPath(c.refs || [], targets));
    if (!viaRead && !viaCmd) reasons.push('NO_SOURCE_INSPECTION');
  }
  if (!cmds.some((c) => c.verifyValid)) reasons.push('NO_OWN_VERIFICATION');
  if (!cmds.some((c) => c.probeValid)) reasons.push('NO_OWN_PROBE');
  const lastVerify = [...cmds].reverse().find((c) => c.verifyClass);
  const lastProbe = [...cmds].reverse().find((c) => c.probeClass);
  if ((lastVerify && !lastVerify.verifyValid) || (lastProbe && lastProbe.outcome !== 'pass')) reasons.push('LAST_CHECK_NOT_PASSING');

  const cites = (e.cites || []).filter(Boolean);
  if (!cites.length) reasons.push('NO_EVIDENCE_LINES');
  // A cited file the reviewer actually Read (host transcript) is observed evidence of reading.
  const reads = (e.reads || []).map((r) => String(r));
  const wasRead = (x) => reads.some((r) => r === x || (x.length >= 4 && (r.endsWith(`/${x}`) || r.endsWith(x))));
  const unobserved = cites.filter((x) => !wasRead(x) && !cmds.some((c) => c.outcome === 'pass' && looseMatch(c.cmd, x)));
  if (unobserved.length) {
    reasons.push('CITED_UNOBSERVED');
    detail.unobserved = unobserved;
  }
  return { verdict: reasons.length ? 'rejected' : 'pass', reasons: [...new Set(reasons)], detail };
}
