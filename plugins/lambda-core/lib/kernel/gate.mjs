// Finalisation gate (SPEC §4.4). Pure: gate(state, action, ctx) -> verdict.
//   action: 'complete' (end-of-turn completion claim) | 'commit' (git commit / push)
//   ctx:    { tree: current worktree snapshot | null, report: parsed completion report | null }

import { conditions, isStale } from './conditions.mjs';
import { commandKey } from './classify.mjs';

export const REPAIRS = {
  NO_VERIFICATION: 'Run the project verification (e.g. the test suite) and let it finish with exit code 0.',
  STALE_VERIFICATION: 'Files changed after the last passing verification. Re-run verification as the LAST step, after all edits.',
  UNKNOWN_OUTCOME: 'The verification output was piped (e.g. `| tail`), so its exit status was hidden. Re-run it without a pipe, or with `set -o pipefail`.',
  ZERO_TESTS: 'The last verification collected 0 tests. Run a command that actually executes the tests.',
  NO_PROBE: 'Attack the change before finalising: run an ad-hoc probe or reproduction (e.g. `node -e …`, `python -c …`, `node scripts/repro-….js`), or add/modify a test for the change and run it — then re-run verification last.',
  LOOPING: 'You are repeating a failing approach. Record why it failed, then change hypothesis, narrow scope, or ask the user.',
  CONFLICTING: 'A check gave different results with nothing changed in between. Isolate the variable (environment, ordering, timing, state) before finalising.',
  TAMPER_RISK: 'Existing tests were modified after a failing run and now pass. Get an independent review (independent-reviewer agent) or the user\'s approval.',
  CITATION_MISMATCH: 'Your report cites commands that were not observed after your last edit. Cite only commands you actually ran, or run them.',
};

const MESSAGES = {
  NO_VERIFICATION: 'no passing verification has been observed',
  STALE_VERIFICATION: 'files changed after the last passing verification',
  UNKNOWN_OUTCOME: 'the last verification run had a hidden exit status',
  ZERO_TESTS: 'the last verification ran 0 tests',
  NO_PROBE: 'no executed probe or new/changed test since the last edit',
  LOOPING: 'a failing approach is being repeated',
  CONFLICTING: 'a check is giving conflicting results',
  TAMPER_RISK: 'pre-existing tests were modified and then passed',
  CITATION_MISMATCH: 'the report cites evidence that was not observed',
};

const matches = (a, b) => {
  const x = commandKey(a);
  const y = commandKey(b);
  return x === y || x.includes(y) || y.includes(x);
};

function probed(s) {
  const after = s.lastEditSeq;
  if (s.lastProbe && s.lastProbe.seq > after) return true;
  if (s.lastReview && s.lastReview.verdict === 'pass' && s.lastReview.seq > after) return true;
  // A test created/modified in this task, then exercised by a passing verification after all edits.
  const touched = Object.values(s.testFiles);
  return touched.length > 0 && s.lastVerify && s.lastVerify.seq > after && touched.every((t) => t.seq < s.lastVerify.seq);
}

function tamperRisk(s) {
  if (s.firstFailInTaskSeq === null || !s.lastVerify) return false;
  const risky = Object.values(s.testFiles).filter(
    (t) => t.modifiedExisting && t.seq > s.firstFailInTaskSeq && s.lastVerify.seq > t.seq,
  );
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
  const add = (code, detail) => missing.push({ code, message: MESSAGES[code], ...(detail ? { detail } : {}) });

  const lastVerifyRun = [...s.commandLog].reverse().find((c) => s.params.verification.includes(c.cls));
  if (!s.lastVerify) {
    if (lastVerifyRun && lastVerifyRun.outcome === 'unknown') add('UNKNOWN_OUTCOME', lastVerifyRun.cmd);
    else add('NO_VERIFICATION');
  } else if (isStale(s, ctx)) {
    if (lastVerifyRun && lastVerifyRun.outcome === 'unknown' && lastVerifyRun.seq > s.lastVerify.seq) add('UNKNOWN_OUTCOME', lastVerifyRun.cmd);
    else add('STALE_VERIFICATION');
  } else if (s.lastVerify.collected === 0) {
    add('ZERO_TESTS', s.lastVerify.cmd);
  }
  if (!probed(s)) add('NO_PROBE');
  for (const c of conditions(s, ctx)) {
    if (c.id === 'Looping') add('LOOPING', c.details);
    if (c.id === 'Conflicting') add('CONFLICTING', c.details);
  }
  if (tamperRisk(s)) add('TAMPER_RISK');
  const bad = unobservedCitations(s, ctx.report);
  if (bad.length) add('CITATION_MISMATCH', bad);

  const escaped = !!(ctx.report && ctx.report.cannotVerify);
  let decision;
  if (missing.length === 0) decision = 'allow';
  else if (escaped) decision = action === 'commit' ? 'ask' : 'allow';
  else if (missing.every((m) => m.code === 'TAMPER_RISK')) decision = 'ask';
  else decision = 'deny';

  return {
    action,
    decision,
    allow: decision === 'allow',
    escaped: escaped && missing.length > 0,
    missing,
    repairs: missing.map((m) => REPAIRS[m.code]),
  };
}

/** Human-readable explanation of a verdict, used in block reasons and /lambda-core:why. */
export function explain(verdict) {
  if (verdict.allow && !verdict.escaped) return `Lambda Core: ${verdict.action} allowed — evidence complete.`;
  const lines = [`Lambda Core: ${verdict.action} ${verdict.escaped ? 'accepted via "Cannot verify" (logged as unverified-final)' : 'needs evidence'}.`];
  verdict.missing.forEach((m, i) => {
    const detail =
      m.code === 'CITATION_MISMATCH' ? ` (not observed after your last edit: ${m.detail.map((d) => `"${d}"`).join(', ')})`
      : m.code === 'UNKNOWN_OUTCOME' ? ` (\`${m.detail}\`)`
      : m.code === 'ZERO_TESTS' ? ` (\`${m.detail}\`)`
      : '';
    lines.push(`- ${m.message}${detail}. → ${verdict.repairs[i]}`);
  });
  if (!verdict.escaped) lines.push('If this genuinely cannot be verified, say so with a line `Cannot verify: <reason>` instead of claiming it is done.');
  return lines.join('\n');
}
