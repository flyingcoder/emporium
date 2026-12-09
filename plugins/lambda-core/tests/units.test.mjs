import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyCommand, isCommitCommand, isCommitOnly, isTestFile, fingerprint, parseTestSummary,
  parseReport, detectCompletionClaim,
} from '../lib/kernel/index.mjs';

test('classifyCommand: common runners', () => {
  const cases = {
    'npm test': 'test',
    'npm run test:unit': 'test',
    'npx vitest run src/a.test.ts': 'test',
    'node --test tests/': 'test',
    'python -m pytest -q': 'test',
    'pytest tests/test_x.py::test_y': 'test',
    'go test ./...': 'test',
    'cargo test': 'test',
    'npx tsc --noEmit': 'typecheck',
    'npx eslint .': 'lint',
    'npm run build': 'build',
    'git status': 'vcs',
    'node -e "console.log(1)"': 'probe',
    'python3 -c "import x"': 'probe',
    'node scripts/repro-empty.js': 'probe',
    'ls -la': 'other',
    'cat package.json': 'other',
  };
  for (const [cmd, cls] of Object.entries(cases)) assert.equal(classifyCommand(cmd).cls, cls, cmd);
});

test('classifyCommand: compound commands take the strongest class', () => {
  assert.equal(classifyCommand('cd app && npm test').cls, 'test');
  assert.equal(classifyCommand('npm run build && npm test').cls, 'test');
  assert.equal(classifyCommand('FOO=1 CI=true npm test').cls, 'test');
});

test('classifyCommand: piped output hides exit status unless pipefail', () => {
  const pick = ({ cls, piped, attributable }) => ({ cls, piped, attributable });
  assert.deepEqual(pick(classifyCommand('npm test 2>&1 | tail -20')), { cls: 'test', piped: true, attributable: false });
  assert.deepEqual(pick(classifyCommand('set -o pipefail; npm test | tail -20')), { cls: 'test', piped: false, attributable: true });
  // `|| true` hides the test's exit status: not attributable.
  assert.deepEqual(pick(classifyCommand('npm test || true')), { cls: 'test', piped: false, attributable: false });
});

test('classifyCommand: project patterns extend the built-ins', () => {
  assert.equal(classifyCommand('./run-e2e.sh', { test: ['^\\./run-e2e'] }).cls, 'test');
});

test('commit detection', () => {
  assert.ok(isCommitCommand('git commit -m "x"'));
  assert.ok(isCommitCommand('git add -A && git commit -m x'));
  assert.ok(isCommitCommand('git -C repo push origin main'));
  assert.ok(!isCommitCommand('git status'));
  assert.ok(!isCommitCommand('echo "git commit"'));
  assert.ok(isCommitOnly('git commit -am x'));
  assert.ok(!isCommitOnly('git push'));
});

test('isTestFile', () => {
  for (const p of ['src/a.test.ts', 'tests/foo.py', 'pkg/x_test.go', 'test_mod.py', 'spec/a_spec.rb', '__tests__/b.js']) assert.ok(isTestFile(p), p);
  for (const p of ['src/a.ts', 'lib/testing.md', 'README.md']) assert.ok(!isTestFile(p), p);
});

test('fingerprint is stable across volatile details and differs across failures', () => {
  const a = fingerprint('Error at 12:30:01.123 in 42ms\nAssertionError: expected 3 to equal 4\n at foo (x.js:10:5)');
  const b = fingerprint('Error at 09:11:58.004 in 17ms\nAssertionError: expected 5 to equal 6\n at foo (x.js:11:7)');
  const c = fingerprint('TypeError: cannot read properties of undefined');
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.equal(fingerprint(''), null);
});

test('parseTestSummary: jest/vitest, node:test, pytest, cargo, go', () => {
  const pick = (r) => r && { passed: r.passed, failed: r.failed, collected: r.collected };
  assert.deepEqual(pick(parseTestSummary('Tests:       1 failed, 3 passed, 4 total')), { passed: 3, failed: 1, collected: 4 });
  assert.deepEqual(pick(parseTestSummary(' Tests  5 passed (5)')), { passed: 5, failed: 0, collected: 5 });
  assert.deepEqual(pick(parseTestSummary('# tests 3\n# pass 3\n# fail 0')), { passed: 3, failed: 0, collected: 3 });
  assert.deepEqual(pick(parseTestSummary('==== 2 failed, 10 passed in 0.31s ====')), { passed: 10, failed: 2, collected: 12 });
  assert.deepEqual(pick(parseTestSummary('===== no tests ran in 0.01s =====')), { passed: 0, failed: 0, collected: 0 });
  assert.deepEqual(pick(parseTestSummary('test result: ok. 5 passed; 0 failed; 0 ignored')), { passed: 5, failed: 0, collected: 5 });
  assert.equal(parseTestSummary('ok  \tgithub.com/x/y\t0.1s').failed, 0);
  assert.equal(parseTestSummary('hello world'), null);
  // node >= 20 default (spec) reporter, as printed by node 26 when not on a TTY.
  const spec = parseTestSummary('✔ basic (0.8ms)\nℹ tests 1\nℹ suites 0\nℹ pass 1\nℹ fail 0\nℹ cancelled 0\n');
  assert.deepEqual(pick(spec), { passed: 1, failed: 0, collected: 1 });
  assert.equal(spec.ambiguous, false);
  assert.equal(parseTestSummary('ℹ tests 3\nℹ pass 2\nℹ fail 1').failed, 1);
  // A pass line whose fail line was filtered out is ambiguous.
  assert.equal(parseTestSummary('ℹ tests 3\nℹ pass 3').ambiguous, true);
});

test('parseReport', () => {
  const r = parseReport('Done.\n\nVerified: `npm test` (after last edit)\nProbe: node -e "f([])"; tests/new.test.js\nOpen: none');
  assert.equal(r.present, true);
  assert.deepEqual(r.verified, ['npm test']);
  assert.deepEqual(r.probes, ['node -e "f([])"', 'tests/new.test.js']);
  assert.deepEqual(r.open, []);
  assert.equal(parseReport('- **Cannot verify:** no database available').cannotVerify, 'no database available');
  assert.equal(parseReport('just text').present, false);
});

test('detectCompletionClaim', () => {
  for (const t of ['All tests pass now.', 'The bug is fixed.', "I've implemented the endpoint.", 'Ready to merge.', 'Done.', 'Verified: npm test'])
    assert.ok(detectCompletionClaim(t), t);
  for (const t of ['Which database should I use?', 'I read the file; next I will look at the router.', 'The test is failing because of X.'])
    assert.ok(!detectCompletionClaim(t), t);
});
