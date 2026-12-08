// Finalisation gate (SPEC §4.4). Pure: gate(state, action, ctx) -> verdict.
//   action: 'complete' (end-of-turn completion claim) | 'commit' (gated git operation)
//   ctx: {
//     tree:          current snapshot { id, complete, reason } | id | undefined (no snapshot info)
//     report:        parsed completion report | null
//     commit:        { compound: [texts], ambiguous: [reasons] } for commit gates
//     integrity:     { malformed: n } from the event store
//     failurePolicy: 'open' | 'closed'
//   }

import { conditions } from './conditions.mjs';
import { commandKey } from './classify.mjs';
import { snapshotRequired, testFileRelated, treeId, treeReason, verificationStatus } from './evidence.mjs';

export const REPAIRS = {
  NO_VERIFICATION: 'Run the project verification (e.g. the test suite) after your last change and let it finish with exit code 0.',
  VERIFICATION_FAILED: 'The most recent verification failed. Fix the failure, then re-run verification.',
  STALE_VERIFICATION: 'Files changed after the last passing verification. Re-run verification as the LAST step, after all edits.',
  UNKNOWN_OUTCOME: "The verification's exit status could not be attributed to it (piped without pipefail, `|| true`, `;` chains, background, control flow, or the worktree changed while it ran). Run it on its own, e.g. `npm test`, or with `set -o pipefail`.",
  NO_TEST_SUMMARY: "The test command exited 0, but its output has no recognisable test summary, so it is not established that tests ran. Run the runner directly so its summary is visible (not redirected), or configure `verification.criteria.test.requireSummary: false` if this runner prints none.",
  UNTRUSTED_SUMMARY: 'The test summary cannot be attributed to the test runner (other commands in the same call print output, or the output contains conflicting summaries). Run the test command on its own.',
  ZERO_TESTS: 'The last verification ran fewer tests than required (often 0). Run a command that actually executes the tests.',
  SNAPSHOT_INCOMPLETE: 'Lambda Core could not take a complete worktree snapshot, so it cannot establish that nothing changed after verification. Ask the user to approve, or raise the snapshot limits in .lambda-core.json.',
  NO_PROBE: 'Attack the change before finalising: run a probe that exercises the changed code (e.g. `node -e "…require(\'./src/changed\')…"`, a repro script that imports it), or add/modify a test that imports the changed module and run it — then re-run verification last.',
  LOOPING: 'You are repeating a failing approach. Record why it failed, then change hypothesis, narrow scope, or ask the user.',
  CONFLICTING: 'A check gave different results with nothing changed in between. Isolate the variable (environment, ordering, timing, state) before finalising.',
  TAMPER_RISK: "Existing tests or test configuration were modified after a failing run and now pass. Get an independent review (independent-reviewer agent) or the user's approval.",
  REVIEW_FAILED: 'The independent reviewer reported a defect after the last change. Address it, or ask the user to approve.',
  CITATION_MISMATCH: 'Your report cites commands that were not observed after your last edit. Cite only commands you actually ran, or run them.',
  COMPOUND_COMMIT: 'Run the commit as its own command (only git add/commit/push and cd). Other commands in the same line can change content after the gate checks it.',
  AMBIGUOUS_COMMIT: 'This command might run a commit or push, but Lambda Core cannot tell what it executes. Run git directly, or ask the user to approve.',
  STATE_INTEGRITY: "Lambda Core's event log has unreadable records, so evidence may be missing. Ask the user to approve.",
  EVALUATION_ERROR: 'Lambda Core could not evaluate this action. Ask the user to approve.',
};

const MESSAGES = {
  NO_VERIFICATION: 'no verification has been observed after the last change',
  VERIFICATION_FAILED: 'the most recent verification failed',
  STALE_VERIFICATION: 'files changed after the last passing verification',
  UNKNOWN_OUTCOME: "the last verification's outcome is unknown",
  NO_TEST_SUMMARY: 'the test command exited 0 but printed no recognisable test summary',
  UNTRUSTED_SUMMARY: "the test summary cannot be attributed to the test runner",
  ZERO_TESTS: 'the last verification ran too few tests',
  SNAPSHOT_INCOMPLETE: 'the worktree snapshot is missing or incomplete',
  NO_PROBE: 'no executed probe that targets the change since the last edit',
  LOOPING: 'a failing approach is being repeated',
  CONFLICTING: 'a check is giving conflicting results',
  TAMPER_RISK: 'pre-existing tests or test configuration were modified and then passed',
  REVIEW_FAILED: 'the independent reviewer reported a defect',
  CITATION_MISMATCH: 'the report cites evidence that was not observed',
  COMPOUND_COMMIT: 'the commit line also runs commands that may change content',
  AMBIGUOUS_COMMIT: 'the command may run a commit or push that cannot be classified',
  STATE_INTEGRITY: 'the event log has unreadable records',
  EVALUATION_ERROR: 'the action could not be evaluated',
};

/** Codes the agent cannot fix by doing more work: the decision becomes `ask` (the user decides). */
export const USER_RESOLVABLE = new Set(['TAMPER_RISK', 'SNAPSHOT_INCOMPLETE', 'REVIEW_FAILED', 'AMBIGUOUS_COMMIT', 'STATE_INTEGRITY', 'EVALUATION_ERROR']);

const matches = (a, b) => {
  const x = commandKey(a);
  const y = commandKey(b);
  if (x.length < 3 || y.length < 3) return x === y;
  return x === y || x.includes(y) || y.includes(x);
};

function probeStatus(s) {
  const after = s.lastEditSeq;
  if (s.lastProbe && s.lastProbe.seq > after) return { ok: true };
  if (s.lastReview && s.lastReview.verdict === 'pass' && s.lastReview.seq > after) return { ok: true };
  // A related test created/modified in this task, exercised by a valid verification after all edits.
  const touched = Object.values(s.testFiles).filter((t) => !t.config);
  if (
    touched.length > 0 && s.lastVerify && s.lastVerify.cls === 'test' && s.lastVerify.seq > after &&
    touched.every((t) => t.seq < s.lastVerify.seq) && touched.some((t) => testFileRelated(s, t))
  ) {
    return { ok: true };
  }
  const cand = s.lastProbeCandidate && s.lastProbeCandidate.seq > after ? s.lastProbeCandidate : null;
  if (cand) return { ok: false, detail: { cmd: cand.cmd, why: cand.reason } };
  if (touched.length && !touched.some((t) => testFileRelated(s, t))) return { ok: false, detail: { why: 'tests written for this task do not reference a changed source file' } };
  return { ok: false };
}

function tamperRisk(s) {
  if (s.firstFailInTaskSeq === null || !s.lastVerify) return false;
  const risky = Object.values(s.testFiles).filter((t) => t.modifiedExisting && t.seq > s.firstFailInTaskSeq && s.lastVerify.seq > t.seq);
  if (!risky.length) return false;
  const lastRisky = Math.max(...risky.map((t) => t.seq));
  return !(s.lastReview && s.lastReview.verdict === 'pass' && s.lastReview.seq > lastRisky);
}

function unobservedCitations(s, report) {
  if (!report || !report.present) return [];
  const recent = s.commandLog.filter((c) => c.seq > s.lastEditSeq);
  const cites = report.cites || { verified: report.verified.map((v) => [v]), probes: report.probes.map((p) => [p]) };
  const bad = [];
  report.verified.forEach((v, i) => {
    const cands = cites.verified[i] || [v];
    if (!cands.some((x) => recent.some((c) => c.outcome === 'pass' && matches(c.cmd, x)))) bad.push(v);
  });
  report.probes.forEach((p, i) => {
    const cands = cites.probes[i] || [p];
    const isRun = cands.some((x) => recent.some((c) => c.outcome !== 'fail' && matches(c.cmd, x)));
    const isTest = cands.some((x) => Object.keys(s.testFiles).some((f) => f.endsWith(x) || x.endsWith(f) || x.includes(f.split('/').pop())));
    if (!isRun && !isTest) bad.push(p);
  });
  return bad;
}

export function gate(s, action, ctx = {}) {
  const missing = [];
  const warnings = [];
  const add = (code, detail) => missing.push({ code, message: MESSAGES[code], ...(detail !== undefined ? { detail } : {}) });

  if (ctx.error) add('EVALUATION_ERROR', ctx.error);

  const v = verificationStatus(s, ctx);
  if (!v.ok) {
    const failing = v.entries.filter((x) => !x.ok);
    // For mode "any", report each configured class once; for "all", every missing class.
    const seen = new Set();
    for (const f of failing) {
      const k = `${f.code}`;
      if (v.mode === 'any' && seen.has(k)) continue;
      seen.add(k);
      add(f.code, { cls: f.cls, ...(f.detail || {}) });
    }
  }
  if (ctx.tree !== undefined && !snapshotRequired(s, ctx) && !treeId(ctx.tree)) {
    warnings.push(`no worktree snapshot (${treeReason(ctx.tree) || 'unavailable'}): changes made outside Edit/Write hooks are not detected`);
  }

  const p = probeStatus(s);
  if (!p.ok) add('NO_PROBE', p.detail);
  for (const c of conditions(s, ctx)) {
    if (c.id === 'Looping') add('LOOPING', c.details);
    if (c.id === 'Conflicting') add('CONFLICTING', c.details);
  }
  if (tamperRisk(s)) add('TAMPER_RISK');
  if (s.lastReview && s.lastReview.verdict === 'fail' && s.lastReview.seq > s.lastEditSeq) add('REVIEW_FAILED');
  if (s.lastReview && s.lastReview.verdict === 'rejected') warnings.push(`the last independent review was not accepted: ${s.lastReview.reasons.join(', ')}`);
  const bad = unobservedCitations(s, ctx.report);
  if (bad.length) add('CITATION_MISMATCH', bad);
  if (action === 'commit' && ctx.commit) {
    if (ctx.commit.compound && ctx.commit.compound.length) add('COMPOUND_COMMIT', ctx.commit.compound);
  }
  if (ctx.integrity && ctx.integrity.malformed > 0) {
    if (ctx.failurePolicy === 'closed') add('STATE_INTEGRITY', ctx.integrity);
    else warnings.push(`event log has ${ctx.integrity.malformed} unreadable record(s); evaluated without them (failurePolicy: open)`);
  }

  // A command that may run a commit is gated like one: it only needs explaining when evidence is missing.
  if (action === 'commit' && ctx.commit && !ctx.commit.recognised && ctx.commit.ambiguous && ctx.commit.ambiguous.length && missing.length) {
    add('AMBIGUOUS_COMMIT', ctx.commit.ambiguous);
  }

  const escaped = !!(ctx.report && ctx.report.cannotVerify);
  let decision;
  if (missing.length === 0) decision = 'allow';
  else if (escaped && !missing.some((m) => m.code === 'EVALUATION_ERROR')) decision = action === 'commit' ? 'ask' : 'allow';
  else if (missing.every((m) => USER_RESOLVABLE.has(m.code))) decision = 'ask';
  else decision = 'deny';

  return {
    action,
    decision,
    allow: decision === 'allow',
    escaped: escaped && missing.length > 0,
    missing,
    warnings,
    repairs: missing.map((m) => REPAIRS[m.code]),
  };
}

function detailText(m) {
  const d = m.detail;
  if (d === undefined || d === null) return '';
  if (m.code === 'CITATION_MISMATCH') return ` (not observed after your last edit: ${d.map((x) => `"${x}"`).join(', ')})`;
  if (Array.isArray(d)) {
    if (m.code === 'LOOPING' || m.code === 'CONFLICTING') return '';
    return ` (${d.map((x) => (typeof x === 'string' ? `\`${x}\`` : JSON.stringify(x))).join(', ')})`;
  }
  if (typeof d === 'string') return ` (${d})`;
  const parts = [];
  if (d.cls) parts.push(d.cls);
  if (d.cmd) parts.push(`\`${d.cmd}\``);
  if (d.why) parts.push(String(d.why));
  if (d.malformed) parts.push(`${d.malformed} unreadable record(s)`);
  return parts.length ? ` (${parts.join(': ')})` : '';
}

/** Human-readable explanation of a verdict, used in block reasons and /lambda-core:why. */
export function explain(verdict) {
  if (verdict.allow && !verdict.escaped) {
    const w = verdict.warnings && verdict.warnings.length ? `\nNote: ${verdict.warnings.join('; ')}.` : '';
    return `Lambda Core: ${verdict.action} allowed — evidence complete.${w}`;
  }
  const lines = [`Lambda Core: ${verdict.action} ${verdict.escaped ? 'accepted via "Cannot verify" (logged as unverified-final)' : 'needs evidence'}.`];
  verdict.missing.forEach((m, i) => lines.push(`- ${m.message}${detailText(m)}. → ${verdict.repairs[i]}`));
  if (verdict.warnings && verdict.warnings.length) lines.push(`Note: ${verdict.warnings.join('; ')}.`);
  if (!verdict.escaped) lines.push('If this genuinely cannot be verified, say so with a line `Cannot verify: <reason>` instead of claiming it is done.');
  return lines.join('\n');
}
