// Scenario tests: every condition and gate rule (SPEC §4.2, §4.4) as an event-log fixture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fold, gate, conditions, primaryLabel, brief, ingest, parseReport } from '../lib/kernel/index.mjs';

const edit = (path, hash, extra = {}) => ({ t: 'edit', path, hash, ...extra });
// A passing test run carries a real runner summary unless the fixture says otherwise.
const SUMMARY = { passed: 4, failed: 0, collected: 4, format: 'tap', ambiguous: false };
const run = (cmd, cls, outcome, extra = {}) => ({
  t: 'command', cmd, cls, outcome, fp: outcome === 'fail' ? extra.fp || 'F1' : null,
  ...(cls === 'test' && outcome === 'pass' && !('summary' in extra) ? { summary: SUMMARY } : {}),
  ...extra,
});
// A probe that references the changed module (src/a.js).
const PROBE = `node -e "require('./src/a').f([])"`;
const ids = (s, ctx) => conditions(s, ctx).map((c) => c.id);
const codes = (v) => v.missing.map((m) => m.code);

test('fresh session is Open and silent', () => {
  const s = fold([{ t: 'session_start' }, { t: 'prompt' }]);
  assert.equal(primaryLabel(s), 'Open');
  assert.equal(brief(s), null);
});

test('edit without verification -> Unverified; gate denies with NO_VERIFICATION + NO_PROBE', () => {
  const s = fold([{ t: 'prompt' }, edit('src/a.js', 'h1')]);
  assert.deepEqual(ids(s), ['Unverified']);
  const v = gate(s, 'complete');
  assert.equal(v.decision, 'deny');
  assert.deepEqual(codes(v), ['NO_VERIFICATION', 'NO_PROBE']);
});

test('happy path: edit, probe, verify last -> allow; then Resolved', () => {
  const s = fold([
    { t: 'prompt' },
    edit('src/a.js', 'h1'),
    run(PROBE, 'probe', 'pass'),
    run('npm test', 'test', 'pass', { summary: { passed: 4, failed: 0, collected: 4 } }),
  ]);
  const v = gate(s, 'commit');
  assert.equal(v.decision, 'allow', JSON.stringify(v.missing));
  const done = ingest(s, { t: 'turn_end', claim: true, report: parseReport(''), verdict: { allow: true, missing: [] } });
  assert.equal(primaryLabel(done), 'Resolved');
  assert.equal(primaryLabel(ingest(done, edit('src/a.js', 'h2'))), 'Unverified');
});

test('a new test file exercised by the final verification counts as the probe', () => {
  const s = fold([
    { t: 'pre_edit', id: 'w1', path: 'tests/a.test.js', existed: false },
    edit('tests/a.test.js', 't1', { id: 'w1', test: true, refs: ['../src/a.js'] }),
    edit('src/a.js', 'h1'),
    run('npm test', 'test', 'pass'),
  ]);
  assert.equal(gate(s, 'complete').decision, 'allow');
});

test('targeted run of a task test file after the last edit counts as a probe', () => {
  const s = fold([
    edit('src/a.js', 'h1'),
    edit('tests/a.test.js', 't1', { test: true, refs: ['../src/a'] }),
    run('npx vitest run tests/a.test.js', 'test', 'pass'),
  ]);
  assert.ok(s.lastProbe);
  assert.equal(gate(s, 'complete').decision, 'allow');
});

test('verification before the last edit is stale', () => {
  const s = fold([edit('src/a.js', 'h1'), run('npm test', 'test', 'pass'), run(PROBE, 'probe', 'pass'), edit('src/a.js', 'h2')]);
  assert.deepEqual(codes(gate(s, 'complete')), ['STALE_VERIFICATION', 'NO_PROBE']);
  assert.equal(gate(s, 'complete').missing[0].detail.cls, 'test');
});

test('worktree change after verification (e.g. sed -i via Bash) is stale', () => {
  const s = fold([edit('src/a.js', 'h1'), run(PROBE, 'probe', 'pass'), run('npm test', 'test', 'pass', { tree: 'T1' })]);
  assert.equal(gate(s, 'complete', { tree: 'T1' }).decision, 'allow');
  assert.deepEqual(codes(gate(s, 'complete', { tree: 'T2' })), ['STALE_VERIFICATION']);
});

test('piped verification has unknown outcome and never satisfies the gate', () => {
  const s = fold([edit('src/a.js', 'h1'), run(PROBE, 'probe', 'pass'), run('npm test | tail', 'test', 'unknown')]);
  assert.deepEqual(codes(gate(s, 'complete')), ['UNKNOWN_OUTCOME']);
});

test('0 tests collected is not verification', () => {
  const s = fold([edit('src/a.js', 'h1'), run(PROBE, 'probe', 'pass'), run('pytest -k nope', 'test', 'pass', { summary: { passed: 0, failed: 0, collected: 0 } })]);
  assert.deepEqual(codes(gate(s, 'complete')), ['ZERO_TESTS']);
});

test('Looping: same command fails 3x with the same fingerprint (edits in between do not reset)', () => {
  const s = fold([
    edit('src/a.js', 'h1'), run('npm test', 'test', 'fail'),
    edit('src/a.js', 'h2'), run('npm test', 'test', 'fail'),
    edit('src/a.js', 'h3'), run('npm test', 'test', 'fail'),
  ]);
  assert.equal(primaryLabel(s), 'Looping');
  const b = brief(s);
  assert.match(b.text, /failed 3× with the same error/);
  // A different failure is progress: the loop clears.
  const s2 = ingest(ingest(s, edit('src/a.js', 'h4')), run('npm test', 'test', 'fail', { fp: 'F2' }));
  assert.ok(!ids(s2).includes('Looping'));
});

test('Looping clears when the agent targets a different command', () => {
  let s = fold([run('npm test', 'test', 'fail'), run('npm test', 'test', 'fail'), run('npm test', 'test', 'fail')]);
  assert.ok(ids(s).includes('Looping'));
  s = ingest(s, run('node scripts/repro.js', 'probe', 'fail', { fp: 'P1' }));
  assert.ok(!ids(s).includes('Looping'));
});

test('Looping: revert cycle and churn', () => {
  const revert = fold([edit('a.js', 'h1'), edit('a.js', 'h2'), edit('a.js', 'h1')]);
  assert.equal(conditions(revert)[0].details[0].kind, 'revert');
  const churn = fold([1, 2, 3, 4, 5].map((i) => edit('a.js', `h${i}`)));
  assert.equal(conditions(churn)[0].details[0].kind, 'churn');
  const fixed = ingest(churn, run('npm test', 'test', 'pass'));
  assert.ok(!ids(fixed).includes('Looping'));
});

test('Conflicting: same check flips with no edit; clears after two identical outcomes', () => {
  let s = fold([edit('a.js', 'h1'), run('npm test', 'test', 'pass'), run('npm test', 'test', 'fail')]);
  assert.equal(primaryLabel(s), 'Conflicting');
  assert.ok(codes(gate(s, 'complete')).includes('CONFLICTING'));
  s = ingest(s, run('npm test', 'test', 'fail'));
  assert.ok(!ids(s).includes('Conflicting'));
});

test('Conflicting is not raised when an edit happened in between', () => {
  const s = fold([run('npm test', 'test', 'fail'), edit('a.js', 'h1'), run('npm test', 'test', 'pass')]);
  assert.ok(!ids(s).includes('Conflicting'));
});

test('TamperRisk: pre-existing test modified after a failure, then green -> ask; a VALID review clears it', () => {
  const evs = [
    edit('src/a.js', 'h1'),
    run('npm test', 'test', 'fail'),
    { t: 'pre_edit', id: 'e9', path: 'tests/a.test.js', existed: true },
    edit('tests/a.test.js', 't2', { id: 'e9', test: true, refs: ['../src/a'] }),
    run('npm test', 'test', 'pass'),
  ];
  const s = fold(evs);
  const v = gate(s, 'commit');
  assert.equal(v.decision, 'ask');
  assert.deepEqual(codes(v), ['TAMPER_RISK']);
  // A bare verdict, without the reviewer's own evidence, is rejected and does not clear it.
  const unbacked = ingest(s, { t: 'review', verdict: 'pass', agent: 'r1', cites: ['npm test'] });
  assert.equal(unbacked.lastReview.verdict, 'rejected');
  assert.equal(gate(unbacked, 'commit').decision, 'ask');
  const r = (cmd, cls, outcome, x = {}) => run(cmd, cls, outcome, { agent: 'r1', exec: outcome === 'pass' ? 'success' : 'failure', ...x });
  let rv = s;
  for (const e of [r('git diff HEAD', 'vcs', 'pass'), r('cat src/a.js', 'other', 'pass'), r('npm test', 'test', 'pass'), r(PROBE, 'probe', 'pass')]) rv = ingest(rv, e);
  rv = ingest(rv, { t: 'review', verdict: 'pass', agent: 'r1', cites: ['npm test', PROBE] });
  assert.equal(rv.lastReview.verdict, 'pass', JSON.stringify(rv.lastReview));
  assert.equal(gate(rv, 'commit').decision, 'allow');
});

test('citation check: report must cite observed commands after the last edit', () => {
  const s = fold([edit('src/a.js', 'h1'), run(PROBE, 'probe', 'pass'), run('npm test', 'test', 'pass')]);
  const good = parseReport(`Verified: npm test\nProbe: \`${PROBE}\`\nOpen: none`);
  assert.equal(gate(s, 'complete', { report: good }).decision, 'allow');
  const bad = parseReport('Verified: npm run test:e2e\nProbe: tried empty input');
  const v = gate(s, 'complete', { report: bad });
  assert.deepEqual(codes(v), ['CITATION_MISMATCH']);
  assert.deepEqual(v.missing[0].detail, ['npm run test:e2e', 'tried empty input']);
});

test('Cannot verify: completion accepted (escaped), commit asks, never Resolved', () => {
  const s = fold([edit('src/a.js', 'h1')]);
  const report = parseReport('Cannot verify: needs a live payment sandbox');
  const c = gate(s, 'complete', { report });
  assert.equal(c.decision, 'allow');
  assert.equal(c.escaped, true);
  assert.equal(gate(s, 'commit', { report }).decision, 'ask');
  const after = ingest(s, { t: 'turn_end', claim: true, report, verdict: { allow: true, escaped: true, missing: c.missing } });
  assert.equal(primaryLabel(after), 'Unverified');
  assert.ok(ids(after).includes('Uncertain'));
});

test('commit carries verification across the commit-induced worktree change', () => {
  let s = fold([edit('src/a.js', 'h1'), run(PROBE, 'probe', 'pass'), run('npm test', 'test', 'pass', { tree: 'T1' })]);
  s = ingest(s, { t: 'commit_attempt', tree: 'T1' });
  s = ingest(s, { t: 'commit_done', treeAfter: 'T0' });
  assert.equal(gate(s, 'commit', { tree: 'T0' }).decision, 'allow');
});

test('briefing: non-urgent conditions only on change; urgent ones every prompt', () => {
  let s = fold([{ t: 'prompt' }, edit('a.js', 'h1')]);
  const b1 = brief(s);
  assert.equal(b1.key, 'Unverified');
  s = ingest(s, { t: 'brief', key: b1.key });
  assert.equal(brief(s), null);
  s = fold([run('x', 'test', 'fail'), run('x', 'test', 'fail'), run('x', 'test', 'fail'), { t: 'brief', key: 'Looping' }]);
  assert.equal(brief(s).key, 'Looping');
});

test('briefing reports an unbacked completion claim from the previous turn', () => {
  const s = fold([
    { t: 'prompt' }, edit('a.js', 'h1'),
    { t: 'turn_end', claim: true, verdict: { allow: false, missing: [{ code: 'NO_VERIFICATION' }] } },
    { t: 'brief', key: 'Unverified' },
    { t: 'prompt' },
  ]);
  assert.match(brief(s).text, /not backed by evidence \(missing: NO_VERIFICATION\)/);
});

test('fold is deterministic', () => {
  const evs = [edit('a.js', 'h1'), run('npm test', 'test', 'fail'), run('npm test', 'test', 'pass')];
  assert.deepEqual(fold(evs), fold(evs));
});

test('regression (live e2e run): prose-wrapped citations match observed commands', () => {
  const s = fold([
    edit('src/slug.js', 'h1'),
    run(`node -e "const {slugify:s}=require('./src/slug');console.log(s('A Tale Of Two Cities'))"`, 'probe', 'pass'),
    run('node --test tests/slug.test.js', 'test', 'pass'),
  ]);
  const report = parseReport(
    'Verified: `node --test tests/slug.test.js` (2 of 2 pass)\n' +
      "Probe: `node -e` calling `slugify('A Tale Of Two Cities')`, which returned `a-tale-of-two-cities`\nOpen: none",
  );
  assert.equal(gate(s, 'complete', { report }).decision, 'allow');
  const fake = parseReport('Verified: `npm run e2e`\nProbe: tried some edge cases by hand');
  const v = gate(s, 'complete', { report: fake });
  assert.deepEqual(v.missing[0].detail, ['npm run e2e', 'tried some edge cases by hand']);
});

test('citations may abbreviate what ran, never claim more', () => {
  const s = fold([edit('src/a.js', 'h1'), run(PROBE, 'probe', 'pass'), run('cd app && npm test', 'test', 'pass')]);
  assert.equal(gate(s, 'complete', { report: parseReport(`Verified: npm test\nProbe: \`${PROBE}\``) }).decision, 'allow');
  const v = gate(s, 'complete', { report: parseReport(`Verified: npm test -- --coverage\nProbe: \`${PROBE}\``) });
  assert.deepEqual(v.missing.map((m) => m.code), ['CITATION_MISMATCH']);
});

test('regression (live run 5): `;` inside a cited command, and `...` elisions', () => {
  const probe = `node -e "const {slugify}=require('./src/a'); console.log(JSON.stringify(slugify('  Hello   World  ')))"`;
  const s = fold([edit('src/a.js', 'h1'), run(probe, 'probe', 'pass'), run('npm test', 'test', 'pass')]);
  const exact = parseReport(`Verified: \`npm test\` (2 pass)\nProbe: \`${probe}\` printed \`"hello-world"\`\nOpen: none`);
  assert.equal(exact.probes.length, 1, 'the `;` inside backticks does not split the item');
  assert.equal(gate(s, 'complete', { report: exact }).decision, 'allow');
  const elided = parseReport(`Verified: npm test\nProbe: \`node -e "...slugify('  Hello   World  ')"\` printed "hello-world"`);
  assert.equal(gate(s, 'complete', { report: elided }).decision, 'allow');
  const invented = parseReport(`Verified: npm test\nProbe: \`node -e "...slugify('')..."\``);
  assert.deepEqual(gate(s, 'complete', { report: invented }).missing.map((m) => m.code), ['CITATION_MISMATCH']);
});
