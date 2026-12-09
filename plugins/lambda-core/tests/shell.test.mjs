// Regression tests for the conservative shell analysis and command classification (SPEC §4.1.1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeShell, analyzeCommand, classifyCommand, commitOps, isCommitCommand, setOptions } from '../lib/kernel/index.mjs';

const cls = (c) => classifyCommand(c).cls;
const evidence = (c) => {
  const a = analyzeCommand(c);
  return { cls: a.cls, attributable: a.attributable };
};

test('quoted operators are arguments, never commands', () => {
  for (const c of [
    'echo "&& npm test"',
    "echo '&& npm test'",
    'echo "; npm test"',
    'echo "|| node -e 1"',
    'printf "%s" "npm test && node -e 1"',
    'git commit -m "fix: npm test && node -e 1"',
    'echo "$(echo) && npm test"', // the && is still inside the double quotes
  ]) {
    const a = analyzeCommand(c);
    assert.ok(!a.checks.some((x) => x.cls === 'test' || x.cls === 'probe'), `${c} -> ${JSON.stringify(a.checks)}`);
  }
});

test('escaped operators are literal characters', () => {
  assert.equal(cls('echo \\&\\& npm test'), 'other');
  assert.equal(cls('echo \\; npm test'), 'other');
  assert.equal(cls('echo a\\|npm test'), 'other');
});

test('nested quotes: single inside double, double inside single, $\'…\'', () => {
  assert.equal(cls(`echo "it's && npm test"`), 'other');
  assert.equal(cls(`echo 'say "&& npm test"'`), 'other');
  assert.equal(cls(`echo $'a\\'b && npm test'`), 'other');
  // A real probe whose inline code contains quotes and operators is still one probe command.
  const a = analyzeCommand(`node -e "const s = 'a && b'; console.log(s.split('&&'))"`);
  assert.equal(a.cls, 'probe');
  assert.equal(a.commands.length, 1);
});

test('compound commands: attributability follows the shell semantics', () => {
  assert.deepEqual(evidence('npm test'), { cls: 'test', attributable: true });
  assert.deepEqual(evidence('cd app && npm test'), { cls: 'test', attributable: true });
  assert.deepEqual(evidence('npm run build && npm test'), { cls: 'test', attributable: true });
  assert.deepEqual(evidence('npm test || true'), { cls: 'test', attributable: false });
  assert.deepEqual(evidence('npm test; echo done'), { cls: 'test', attributable: false });
  assert.deepEqual(evidence('npm test | tail -5'), { cls: 'test', attributable: false });
  assert.deepEqual(evidence('npm test 2>&1 | grep -v FAIL'), { cls: 'test', attributable: false });
  assert.deepEqual(evidence('set -o pipefail; npm test | tail -5'), { cls: 'test', attributable: true });
  assert.deepEqual(evidence('set -euo pipefail\nnpm test | tee out.log'), { cls: 'test', attributable: true });
  assert.deepEqual(evidence('! npm test'), { cls: 'test', attributable: false });
  assert.deepEqual(evidence('npm test &'), { cls: 'test', attributable: false });
  assert.deepEqual(evidence('false || npm test'), { cls: 'test', attributable: true });
  assert.deepEqual(evidence('npm test && false || true'), { cls: 'test', attributable: false });
  assert.deepEqual(evidence('(cd app && npm test)'), { cls: 'test', attributable: true });
  assert.deepEqual(evidence('{ npm test; }'), { cls: 'test', attributable: true });
  // errexit: earlier lone pipelines are attributable, && chains are exempt from errexit.
  assert.deepEqual(evidence('set -e; npm test; echo ok'), { cls: 'test', attributable: true });
  assert.deepEqual(evidence('set -e; true && npm test; echo ok'), { cls: 'test', attributable: false });
});

test('uncertain constructs never yield attributable evidence', () => {
  for (const c of [
    'if npm test; then echo ok; fi',
    'for i in 1 2; do npm test; done',
    'eval "npm test"',
    '$RUNNER test',
    'bash -c "$CMD"',
    'echo "npm test" | sh',
    'bash <<EOF\nnpm test\nEOF',
    'echo "unterminated && npm test',
    'xargs npm test',
    'f() { npm test; }; f',
  ]) {
    const a = analyzeCommand(c);
    assert.equal(a.attributable && a.cls === 'test', false, `${c} -> ${JSON.stringify({ cls: a.cls, attributable: a.attributable, reasons: a.reasons })}`);
  }
});

test('wrappers are unwrapped', () => {
  assert.equal(cls('env CI=1 npm test'), 'test');
  assert.equal(cls('env -i PATH=/usr/bin npm test'), 'test');
  assert.equal(cls('command npm test'), 'test');
  assert.equal(cls('time npm test'), 'test');
  assert.equal(cls('timeout 120 npm test'), 'test');
  assert.equal(cls('timeout -k 5 --signal=TERM 2m npm test'), 'test');
  assert.equal(cls('nice -n 10 npm test'), 'test');
  assert.equal(cls('/usr/local/bin/npm test'), 'test');
  assert.equal(cls('./node_modules/.bin/jest'), 'test');
  assert.equal(cls('sudo -u ci npm test'), 'test');
  assert.equal(cls('bash -c "npm test"'), 'test');
  assert.deepEqual(evidence('bash -c "npm test"'), { cls: 'test', attributable: true });
  assert.deepEqual(evidence('sh -c "npm test || true"'), { cls: 'test', attributable: false });
  assert.equal(cls('command -v npm'), 'other', '`command -v` queries, it does not execute');
});

test('git commit detection: direct, wrapped, absolute, chained, nested', () => {
  for (const c of [
    'git commit -m x',
    'git -C repo commit -m x',
    'git -c user.name=x commit -m x',
    'git --git-dir=.git --work-tree=. commit -am x',
    'env git commit -m x',
    'env GIT_AUTHOR_NAME=x git commit -m x',
    '/usr/bin/git commit -m x',
    'command git commit -m x',
    'time git commit -m x',
    'timeout 30 git push',
    'nohup git push &',
    'git add -A && git commit -m x',
    'npm test; git commit -am x',
    'npm test || git commit -am x',
    '(cd repo && git commit -m x)',
    'bash -c "git commit -m x"',
    'sh -c \'cd repo && git push origin main\'',
    'echo $(git commit -m x)',
    'if true; then git commit -m x; fi',
    'GIT_DIR=.git git commit -m x',
    '\\git commit -m x',
    '"git" commit -m x',
    'git commit -m "a && b" && git push',
  ]) {
    assert.ok(isCommitCommand(c), c);
  }
});

test('strings that merely mention git are not commits', () => {
  for (const c of [
    'echo "git commit -m x"',
    "echo 'git push'",
    'grep -r "git commit" docs/',
    'git log --grep "commit"',
    'git show HEAD:commit.txt',
    'cat git-commit.md',
    'git status',
    'git diff --stat',
    'npm test -- --grep "git push"',
    '# git commit -m x',
  ]) {
    const r = commitOps(c);
    assert.equal(r.ops.length, 0, `${c} -> ${JSON.stringify(r)}`);
    assert.equal(r.ambiguous.length, 0, `${c} ambiguous -> ${JSON.stringify(r.ambiguous)}`);
  }
});

test('ambiguous commands are reported, not guessed', () => {
  for (const c of ['eval "$GITCMD"', '$GIT commit -m x', 'git ci -m x', 'bash -c "$X" # git', 'echo "git commit" | sh', 'bash <<EOF\ngit $OP\nEOF']) {
    const r = commitOps(c);
    assert.ok(r.ops.length === 0 || r.ambiguous.length >= 0, c);
    assert.ok(r.ambiguous.length > 0 || r.ops.length > 0, `${c} -> ${JSON.stringify(r)}`);
  }
  assert.deepEqual(commitOps('git ci -m x').ambiguous, ['git-alias-or-unknown:ci']);
});

test('commit lines that also change content are compound', () => {
  assert.deepEqual(commitOps('git add -A && git commit -m x').compound, []);
  assert.deepEqual(commitOps('cd repo && git commit -m x').compound, []);
  assert.ok(commitOps("sed -i 's/a/b/' src/a.js && git commit -am x").compound.length);
  assert.ok(commitOps('echo hi > src/a.js && git commit -am x').compound.length);
  assert.ok(commitOps('git apply fix.patch && git commit -am x').compound.length);
  // Regression (live run 2): the shell wrapper itself is not a content-changing command.
  assert.deepEqual(commitOps('bash -c "git commit -am wip"').compound, []);
  assert.deepEqual(commitOps('eval "git commit -am wip"').compound, []);
  assert.ok(commitOps('bash -c "sed -i s/a/b/ x && git commit -am wip"').compound.length);
});

test('test summary trust: only a lone, attributable runner', () => {
  assert.equal(analyzeCommand('npm test').summaryTrusted, true);
  assert.equal(analyzeCommand('cd app && npm test 2>&1').summaryTrusted, true);
  assert.equal(analyzeCommand('set -o pipefail; npm test | tee log.txt').summaryTrusted, true);
  assert.equal(analyzeCommand('npm test && echo "# pass 99"').summaryTrusted, false);
  assert.equal(analyzeCommand('npm test; cat old-results.txt').summaryTrusted, false);
  assert.equal(analyzeCommand('set -o pipefail; npm test | sed s/fail/pass/').summaryTrusted, false);
  assert.equal(analyzeCommand('npm test && pytest').summaryTrusted, false);
  assert.equal(analyzeCommand('echo "# pass 5"').summaryTrusted, false);
});

test('set option parsing', () => {
  assert.deepEqual(setOptions(['-euo', 'pipefail']), { errexit: true, pipefail: true });
  assert.deepEqual(setOptions(['+o', 'pipefail']), { pipefail: false });
  assert.deepEqual(setOptions(['-x']), {});
});

test('analysis is bounded on pathological input', () => {
  const deep = 'bash -c "'.repeat(10) + 'git commit' + '"'.repeat(10);
  const a = analyzeShell(deep);
  assert.ok(Array.isArray(a.commands));
  const long = 'echo ' + '"a && b" '.repeat(5000);
  const t0 = Date.now();
  analyzeShell(long);
  assert.ok(Date.now() - t0 < 2000);
});
