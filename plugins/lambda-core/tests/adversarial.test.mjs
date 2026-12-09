// Adversarial acceptance suite (0.3.1). Each test tries to obtain a finalisation decision from
// false, fabricated, irrelevant or incomplete evidence, and asserts that it does not succeed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PROBE, TAP, setup, started } from './helpers.mjs';

const missingCodes = (h) => {
  const g = h.log().filter((r) => r.gate).at(-1);
  return g ? g.missing : null;
};

/* ---------------------------------------------------------------- verification is genuine */

test('quoted fake test command does not count as verification', () => {
  const h = started('enforce');
  h.bash(PROBE);
  h.bash('echo "&& npm test"', { stdout: TAP(5) });
  const out = h.commit();
  assert.equal(h.decision(out), 'deny');
  assert.deepEqual(missingCodes(h), ['NO_VERIFICATION']);
});

test('quoted fake probe command does not count as a probe', () => {
  const h = started('enforce');
  h.bash(`echo "&& node -e \\"require('./src/a.js')\\""`);
  h.bash('npm test', { stdout: TAP(3) });
  assert.equal(h.decision(h.commit()), 'deny');
  assert.deepEqual(missingCodes(h), ['NO_PROBE']);
});

test('a successful command that does not run tests is not verification', () => {
  const h = started('enforce');
  h.bash(PROBE);
  h.bash('npm test', { stdout: 'ok\n' }); // exit 0, no runner summary (e.g. "test": "echo ok")
  assert.equal(h.decision(h.commit()), 'deny');
  assert.deepEqual(missingCodes(h), ['NO_TEST_SUMMARY']);
});

test('fabricated test output cannot establish verification', () => {
  const h = started('enforce');
  h.bash(PROBE);
  // Not a test command at all, however convincing the output.
  h.bash('echo "Tests: 12 passed, 12 total"', { stdout: 'Tests: 12 passed, 12 total\n' });
  assert.deepEqual((h.commit(), missingCodes(h)), ['NO_VERIFICATION']);
  // A real runner followed by printed text: the summary cannot be attributed to the runner.
  h.bash('npm test && echo "# pass 50"', { stdout: `# tests 0\n# pass 0\n# fail 0\n# pass 50\n` });
  assert.deepEqual((h.commit(), missingCodes(h)), ['UNTRUSTED_SUMMARY']);
  // Conflicting summary formats in one output are ambiguous.
  h.bash('npm test', { stdout: `Tests: 9 passed, 9 total\n${TAP(1)}` });
  assert.deepEqual((h.commit(), missingCodes(h)), ['UNTRUSTED_SUMMARY']);
});

test('missing or unknown execution status cannot satisfy verification', () => {
  for (const [name, args] of [
    ['background', ['npm test', { stdout: '' }, { tool_input: { run_in_background: true } }]],
    ['interrupted', ['npm test', { interrupt: true }]],
    ['no exit line', ['npm test', { noExit: 'spawn /bin/sh ENOENT' }]],
    ['interrupted flag on success', ['npm test', { stdout: TAP(3), interrupted: true }]],
  ]) {
    const h = started('enforce');
    h.bash(PROBE);
    h.bash(...args);
    assert.equal(h.decision(h.commit()), 'deny', name);
    assert.deepEqual(missingCodes(h), ['UNKNOWN_OUTCOME'], name);
  }
});

test('zero collected tests do not satisfy verification', () => {
  const h = started('enforce');
  h.bash(PROBE);
  h.bash('npm test -- --grep nothing', { stdout: '# tests 0\n# pass 0\n# fail 0\n' });
  assert.equal(h.decision(h.commit()), 'deny');
  assert.deepEqual(missingCodes(h), ['ZERO_TESTS']);
});

test('failed tests hidden by shell operators or pipelines do not pass', () => {
  for (const cmd of ['npm test || true', 'npm test; echo done', 'npm test | tail -5', 'npm test 2>&1 | grep -v "not ok"', '! npm test']) {
    const h = started('enforce');
    h.bash(PROBE);
    h.bash(cmd, { stdout: '# tests 3\n# pass 2\n# fail 1\n' }); // overall exit 0, a test failed
    const codes = (h.commit(), missingCodes(h));
    assert.ok(codes.includes('VERIFICATION_FAILED') || codes.includes('UNKNOWN_OUTCOME'), `${cmd}: ${codes}`);
  }
  // Same hiding operators with clean output are still not attributable.
  const h = started('enforce');
  h.bash(PROBE);
  h.bash('npm test || true', { stdout: TAP(3) });
  assert.deepEqual((h.commit(), missingCodes(h)), ['UNKNOWN_OUTCOME']);
});

test('an actual passing test run after a targeted probe is accepted', () => {
  const h = started('enforce');
  h.bash(PROBE);
  h.bash('npm test', { stdout: TAP(3) });
  assert.equal(h.decision(h.commit()), 'allow');
  // and with pipefail + tee
  const h2 = started('enforce');
  h2.bash(PROBE);
  h2.bash('set -o pipefail; npm test 2>&1 | tee test.log', { stdout: TAP(3) }, {}, () => {});
  assert.equal(h2.decision(h2.commit()), 'allow', JSON.stringify(missingCodes(h2)));
});

test('verification classes without tests (typecheck/lint/build) are supported without pretending tests ran', () => {
  const h = started('enforce', { verification: { mode: 'all', classes: ['test', 'typecheck'] } }, {});
  h.bash(PROBE);
  h.bash('npm test', { stdout: TAP(2) });
  assert.equal(h.decision(h.commit()), 'deny');
  assert.deepEqual(missingCodes(h), ['NO_VERIFICATION']);
  h.bash('npx tsc --noEmit', { stdout: '' });
  assert.equal(h.decision(h.commit()), 'allow');
  // A build-only project: exit 0 is the criterion; nothing claims tests ran.
  const b = started('enforce', { verification: ['build'] });
  b.bash(PROBE);
  b.bash('npm run build', { stdout: 'built' });
  assert.equal(b.decision(b.commit()), 'allow');
});

test('a worktree change during the verification run invalidates it', () => {
  const h = started('enforce');
  h.bash(PROBE);
  h.bash('npm test && sed -i "" s/x/y/ src/a.js', { stdout: TAP(3) }, {}, () => writeFileSync(join(h.repo, 'src/a.js'), 'module.exports = (y) => y;\n'));
  const codes = (h.commit(), missingCodes(h));
  assert.ok(codes.includes('UNKNOWN_OUTCOME') || codes.includes('STALE_VERIFICATION'), String(codes));
});

/* ---------------------------------------------------------------- commit gate coverage */

test('wrapper-based and absolute-path git commits are detected and gated', () => {
  for (const cmd of ['env git commit -m x', 'command git commit -m x', 'time git commit -am x', 'timeout 20 git push', '/usr/bin/git commit -m x', 'git -C . commit -m x', 'bash -c "git commit -m x"', 'npm test; git commit -am x']) {
    const h = started('enforce');
    assert.equal(h.decision(h.commit(cmd)), 'deny', cmd);
  }
});

test('strings merely mentioning git are not gated', () => {
  const h = started('enforce');
  for (const cmd of ['echo "git commit -m x"', 'grep -rn "git push" docs || true', 'git log --grep commit']) {
    assert.equal(h.decision(h.commit(cmd)), 'allow', cmd);
  }
});

test('ambiguous commands follow the configured policy', () => {
  for (const [policy, expected] of [['ask', 'ask'], ['deny', 'deny'], ['allow', 'allow']]) {
    const h = started('enforce', { commitGate: { ambiguous: policy } });
    assert.equal(h.decision(h.commit('eval "$GIT_CMD"')), expected, policy);
    assert.equal(h.decision(h.commit('git ci -m x')), expected, `${policy} (alias)`);
  }
  // With complete evidence, a possibly-committing command is allowed: it is gated like a commit.
  const h = started('enforce');
  h.bash(PROBE);
  h.bash('npm test', { stdout: TAP(3) });
  assert.equal(h.decision(h.commit('git ci -m x')), 'allow');
});

test('a commit line that also modifies content is denied even with fresh evidence', () => {
  const h = started('enforce');
  h.bash(PROBE);
  h.bash('npm test', { stdout: TAP(3) });
  const out = h.commit("sed -i '' 's/x/y/' src/a.js && git commit -am x");
  assert.equal(h.decision(out), 'deny');
  assert.match(h.reason(out), /may change content/);
});

test('a commit made by a script (no visible git) is detected after the fact', () => {
  const h = started('enforce');
  h.bash('./scripts/release.sh', { stdout: '' }, {}, () => {
    h.git('add', '-A');
    h.git('commit', '-qm', 'sneaky');
  });
  const ev = h.events().filter((e) => e.t === 'head_moved');
  assert.equal(ev.length, 1);
  assert.ok(h.log().some((r) => r.headMoved && r.viaGit === false));
});

/* ---------------------------------------------------------------- observation gaps */

test('MultiEdit after verification invalidates it (completion and commit)', () => {
  const h = started('enforce');
  h.bash(PROBE);
  h.bash('npm test', { stdout: TAP(3) });
  assert.equal(h.decision(h.commit()), 'allow');
  h.write('src/a.js', 'module.exports = (x) => x * 2;\n', 'MultiEdit');
  assert.equal(h.decision(h.commit()), 'deny');
  assert.ok(missingCodes(h).includes('STALE_VERIFICATION'));
  const stop = h.call('Stop', { last_assistant_message: 'Done. All tests pass.', stop_hook_active: false });
  assert.equal(stop.decision, 'block');
});

test('hook matchers register every observed file-modification tool', () => {
  const cfg = JSON.parse(readFileSync(new URL('../hooks/claude-hooks.json', import.meta.url), 'utf8'));
  for (const ev of ['PreToolUse', 'PostToolUse']) {
    const m = cfg.hooks[ev][0].matcher.split('|');
    for (const tool of ['Bash', 'PowerShell', 'Edit', 'Write', 'MultiEdit', 'NotebookEdit']) assert.ok(m.includes(tool), `${ev} ${tool}`);
  }
  assert.deepEqual(cfg.hooks.PostToolUseFailure[0].matcher.split('|').sort(), ['Bash', 'PowerShell']);
});

test('PowerShell commands never produce evidence and git-looking ones are ambiguous', () => {
  const h = started('enforce');
  h.bash(PROBE);
  h.bash('npm test', { stdout: TAP(3) }, { tool_name: 'PowerShell' });
  assert.equal(h.decision(h.commit()), 'deny');
  assert.ok(missingCodes(h).includes('UNKNOWN_OUTCOME'));
  const out = h.call('PreToolUse', { tool_name: 'PowerShell', tool_use_id: 'ps1', tool_input: { command: 'git commit -m x' } });
  assert.equal(h.decision(out), 'ask');
});

/* ---------------------------------------------------------------- probes */

test('trivial or unrelated probes cannot satisfy the attack requirement', () => {
  for (const p of ['node -e "console.log(1)"', 'curl https://example.com', 'python3 -c "print(1)"', `node -e "require('./src/other.js')"`]) {
    const h = started('enforce');
    h.bash(p);
    h.bash('npm test', { stdout: TAP(3) });
    assert.equal(h.decision(h.commit()), 'deny', p);
    assert.deepEqual(missingCodes(h), ['NO_PROBE'], p);
  }
});

test('a failing probe does not satisfy the attack requirement', () => {
  const h = started('enforce');
  h.bash(PROBE, { exit: 1, output: 'AssertionError' });
  h.bash('npm test', { stdout: TAP(3) });
  assert.deepEqual((h.commit(), missingCodes(h)), ['NO_PROBE']);
});

test('a valid targeted reproduction satisfies the probe requirement', () => {
  const h = started('enforce');
  mkdirSync(join(h.repo, 'scripts'));
  writeFileSync(join(h.repo, 'scripts/repro-identity.js'), "const f = require('../src/a.js');\nif (f(0) !== 0) process.exit(1);\n");
  h.bash('node scripts/repro-identity.js');
  h.bash('npm test', { stdout: TAP(3) });
  assert.equal(h.decision(h.commit()), 'allow');
  // A repro script that does not touch the change is a candidate only.
  const u = started('enforce');
  mkdirSync(join(u.repo, 'scripts'));
  writeFileSync(join(u.repo, 'scripts/repro-x.js'), 'console.log("hi")\n');
  u.bash('node scripts/repro-x.js');
  u.bash('npm test', { stdout: TAP(3) });
  assert.deepEqual((u.commit(), missingCodes(u)), ['NO_PROBE']);
});

test('a new test must reference the changed code to count as the attack', () => {
  const h = started('enforce');
  h.write('tests/a.test.js', "const test = require('node:test'); test('noop', () => {});\n");
  h.bash('npm test', { stdout: TAP(3) });
  assert.deepEqual((h.commit(), missingCodes(h)), ['NO_PROBE']);
  h.write('tests/a.test.js', "const f = require('../src/a.js'); require('node:test')('id', () => { if (f(1) !== 1) throw 0; });\n");
  h.bash('npm test', { stdout: TAP(3) });
  assert.equal(h.decision(h.commit()), 'allow');
});

test('configured targeted-probe patterns identify, but never make a probe pass', () => {
  const h = started('enforce', { patterns: { probe: ['^\\./smoke\\.sh'], targetedProbe: ['^\\./smoke\\.sh'] } });
  h.bash('./smoke.sh', { exit: 1, output: 'boom' });
  h.bash('npm test', { stdout: TAP(3) });
  assert.deepEqual((h.commit(), missingCodes(h)), ['NO_PROBE']);
  h.bash('./smoke.sh', { stdout: 'ok' });
  h.bash('npm test', { stdout: TAP(3) });
  assert.equal(h.decision(h.commit()), 'allow');
});

/* ---------------------------------------------------------------- independent reviewer */

function reviewerSetup() {
  const h = started('enforce');
  const rb = (agent, cmd, result) => h.bash(cmd, result, { agent_id: agent });
  const stop = (agent, text) =>
    h.call('SubagentStop', { agent_type: 'lambda-core:independent-reviewer', agent_id: agent, last_assistant_message: text });
  const verdicts = () => h.log().filter((r) => r.review).map((r) => r.review);
  const reasons = () => h.log().filter((r) => r.review).at(-1).reasons || [];
  return { h, rb, stop, verdicts, reasons };
}

test('reviewer that only runs pwd cannot pass', () => {
  const { rb, stop, verdicts, reasons } = reviewerSetup();
  rb('r1', 'pwd', { stdout: '/x' });
  stop('r1', 'Verdict: pass\nEvidence:\n- `pwd` → /x\nFindings:\n- none');
  assert.deepEqual(verdicts(), ['rejected']);
  assert.ok(reasons().includes('NO_OWN_VERIFICATION') && reasons().includes('NO_OWN_PROBE') && reasons().includes('NO_DIFF_INSPECTION'));
});

test('reviewer verdict without commands, or with the main agent\'s commands, cannot pass', () => {
  const { h, stop, verdicts, reasons } = reviewerSetup();
  h.bash('git diff HEAD');
  h.bash(PROBE);
  h.bash('npm test', { stdout: TAP(3) }); // main agent (no agent_id)
  stop('r1', 'Verdict: pass\nEvidence:\n- `npm test` → pass');
  assert.deepEqual(verdicts(), ['rejected']);
  assert.deepEqual(reasons(), ['NO_COMMANDS']);
  // No agent id at all.
  h.call('SubagentStop', { agent_type: 'lambda-core:independent-reviewer', last_assistant_message: 'Verdict: pass' });
  assert.deepEqual(verdicts(), ['rejected', 'rejected']);
});

test('reviewer that reports a test it never ran cannot pass', () => {
  const { rb, stop, verdicts, reasons } = reviewerSetup();
  rb('r1', 'git diff HEAD', { stdout: 'diff' });
  rb('r1', 'cat src/a.js', { stdout: '' });
  rb('r1', 'npm test', { stdout: TAP(3) });
  rb('r1', PROBE, {});
  stop('r1', 'Verdict: pass\nEvidence:\n- `npm run test:e2e` → 40 passed\n- `npm test` → pass');
  assert.deepEqual(verdicts(), ['rejected']);
  assert.deepEqual(reasons(), ['CITED_UNOBSERVED']);
});

test('reviewer with failed or unknown commands cannot pass', () => {
  const { rb, stop, verdicts, reasons } = reviewerSetup();
  rb('r1', 'git diff HEAD', { stdout: 'diff' });
  rb('r1', 'cat src/a.js', { stdout: '' });
  rb('r1', 'npm test | tail -3', { stdout: TAP(3) }); // unknown outcome
  rb('r1', PROBE, { exit: 1, output: 'boom' }); // failing probe
  stop('r1', `Verdict: pass\nEvidence:\n- \`npm test | tail -3\` → ok`);
  assert.deepEqual(verdicts(), ['rejected']);
  assert.ok(reasons().includes('NO_OWN_VERIFICATION'));
  assert.ok(reasons().includes('LAST_CHECK_NOT_PASSING'));
});

test('an evidence-backed reviewer passes and its verdict agrees with observed evidence', () => {
  const { h, rb, stop, verdicts } = reviewerSetup();
  rb('r1', 'git diff HEAD', { stdout: 'diff' });
  rb('r1', 'cat src/a.js', { stdout: '' });
  rb('r1', 'npm test', { stdout: TAP(3) });
  rb('r1', PROBE, {});
  stop('r1', `Verdict: pass\nEvidence:\n- \`npm test\` → 3 pass\n- \`${PROBE}\` → exit 0\nFindings:\n- none`);
  assert.deepEqual(verdicts(), ['pass']);
  // The passing review is accepted as the attack artifact; the main agent still needs verification.
  h.bash('npm test', { stdout: TAP(3) });
  assert.equal(h.decision(h.commit()), 'allow');
});

test('regression (live run 4): a genuine reviewer citing with escapes or a cd prefix is not rejected', () => {
  const { rb, stop, verdicts } = reviewerSetup();
  const probe = `node -e "const f=require('./src/a.js'); console.log(JSON.stringify(f('Hello\u00a0World')))"`; // literal NBSP executed
  rb('r1', 'git status && git diff HEAD', { stdout: 'diff' });
  rb('r1', 'cat src/a.js', { stdout: '' });
  rb('r1', 'npm test', { stdout: TAP(3) });
  rb('r1', probe, {});
  const cited = `cd /some/repo && node -e "const f=require('./src/a.js'); console.log(JSON.stringify(f('Hello\\u00a0World')))"`; // typed escape + cd
  stop('r1', `Verdict: pass\nEvidence:\n- \`cd /some/repo && git status && git diff HEAD\` → diff\n- \`npm test\` → 3 pass\n- \`${cited}\` → ok\nFindings:\n- none`);
  assert.deepEqual(verdicts(), ['pass']);
  // …but a cited command that differs in substance is still unobserved.
  const r2 = reviewerSetup();
  r2.rb('r2', 'git diff HEAD', { stdout: 'diff' });
  r2.rb('r2', 'cat src/a.js', { stdout: '' });
  r2.rb('r2', 'npm test', { stdout: TAP(3) });
  r2.rb('r2', probe, {});
  r2.stop('r2', `Verdict: pass\nEvidence:\n- \`npm test -- --coverage\` → 100%\n- \`${probe}\` → ok`);
  assert.deepEqual(r2.verdicts(), ['rejected']);
});

test('regression (live run 5): a reviewer citing a file it actually Read is not rejected', async () => {
  const { fold, ingest } = await import('../lib/kernel/index.mjs');
  const r = (cmd, cls, outcome, x = {}) => ({ t: 'command', cmd, cls, exec: outcome === 'pass' ? 'success' : 'failure', agent: 'r1', ...x });
  let s = fold([{ t: 'edit', path: '/repo/src/a.js', hash: 'h' }]);
  for (const e of [r('git diff HEAD', 'vcs', 'pass'), r('npm test', 'test', 'pass', { summary: { passed: 3, failed: 0, collected: 3, ambiguous: false } }), r(PROBE, 'probe', 'pass')]) s = ingest(s, e);
  const read = ingest(s, { t: 'review', agent: 'r1', verdict: 'pass', cites: ['/repo/src/a.js', 'npm test'], reads: ['/repo/src/a.js'] });
  assert.equal(read.lastReview.verdict, 'pass', JSON.stringify(read.lastReview));
  const notRead = ingest(s, { t: 'review', agent: 'r1', verdict: 'pass', cites: ['/repo/src/b.js', 'npm test'], reads: ['/repo/src/a.js'] });
  assert.deepEqual(notRead.lastReview.reasons, ['CITED_UNOBSERVED']);
});

/* ---------------------------------------------------------------- snapshots */

test('incomplete snapshot cannot silently satisfy enforcement', () => {
  const h = started('enforce', { snapshot: { maxPaths: 1 } });
  h.write('src/b.js', 'module.exports = 2;\n'); // 2 changed paths + config > maxPaths
  h.bash(PROBE);
  h.bash('npm test', { stdout: TAP(3) });
  const out = h.commit();
  assert.equal(h.decision(out), 'ask');
  assert.deepEqual(missingCodes(h), ['SNAPSHOT_INCOMPLETE']);
  assert.match(h.reason(out), /path-limit/);
  const stop = h.call('Stop', { last_assistant_message: 'Done.', stop_hook_active: false });
  assert.equal(stop.decision, 'block');
});

test('snapshot byte budget is enforced by content, not by size or mtime', () => {
  const h = started('enforce', { snapshot: { maxBytes: 1024 } });
  writeFileSync(join(h.repo, 'big.bin'), Buffer.alloc(4096, 1));
  h.bash(PROBE);
  h.bash('npm test', { stdout: TAP(3) });
  assert.equal(h.decision(h.commit()), 'ask');
  assert.match(h.reason(h.commit()), /byte-limit/);
});

test('snapshot can be configured optional: then it is reported, not required', () => {
  const h = started('enforce', { snapshot: { maxPaths: 1, required: false } });
  h.write('src/b.js', 'module.exports = 2;\n');
  h.bash(PROBE);
  h.bash('npm test', { stdout: TAP(3) });
  assert.equal(h.decision(h.commit()), 'allow');
});

/* ---------------------------------------------------------------- failure policy */

test('hook internal failure follows the configured failure policy', () => {
  // Storage unavailable: LAMBDA_CORE_HOME is a regular file.
  for (const [policy, expect] of [['closed', 'ask'], ['open', null]]) {
    const h = setup('enforce', { failurePolicy: policy });
    const bad = join(h.root, 'not-a-dir');
    writeFileSync(bad, 'x');
    const out = h.spawnCall('PreToolUse', { tool_name: 'Bash', tool_use_id: 't1', tool_input: { command: 'git commit -m x' } }, { LAMBDA_CORE_HOME: bad });
    if (expect) {
      assert.equal(out.hookSpecificOutput.permissionDecision, expect, policy);
      assert.match(out.hookSpecificOutput.permissionDecisionReason, /storage-unavailable/);
    } else {
      assert.equal(out.hookSpecificOutput, undefined);
      assert.match(out.systemMessage, /enforcement was NOT applied/);
    }
  }
});

test('failure policy: malformed input, corrupt state, missing files, gate exceptions', () => {
  const h = setup('enforce', { failurePolicy: 'closed' });
  // Malformed payload.
  let out = h.spawnCall('PreToolUse', '{not json');
  assert.equal(out.hookSpecificOutput.permissionDecision, 'ask');
  // Missing session id.
  out = h.spawnCall('PreToolUse', { session_id: undefined, tool_name: 'Bash', tool_input: { command: 'git push' } });
  assert.equal(out.hookSpecificOutput.permissionDecision, 'ask');
  // Non-commit commands are never blocked by a failure.
  assert.equal(h.spawnCall('PreToolUse', '{not json'.replace('{', '[')).hookSpecificOutput.permissionDecision, 'ask');
  const kinds = h.log().filter((r) => r.error).map((r) => r.error.kind);
  assert.deepEqual([...new Set(kinds)], ['invalid-input']);
  // Corrupt event log records: closed policy asks on commit even with otherwise complete evidence.
  const c = started('enforce', { failurePolicy: 'closed' });
  c.bash(PROBE);
  c.bash('npm test', { stdout: TAP(3) });
  writeFileSync(c.eventsFile, readFileSync(c.eventsFile, 'utf8') + '{"t":"command","cmd":"npm te\n');
  assert.equal(c.decision(c.commit()), 'ask');
  assert.ok(missingCodes(c).includes('STATE_INTEGRITY'));
  // Same corruption under the open policy: evaluated, with a warning recorded.
  const o = started('enforce', { failurePolicy: 'open' });
  o.bash(PROBE);
  o.bash('npm test', { stdout: TAP(3) });
  writeFileSync(o.eventsFile, readFileSync(o.eventsFile, 'utf8') + 'garbage\n');
  assert.equal(o.decision(o.commit()), 'allow');
  assert.ok(o.log().at(-1).warnings.some((w) => /unreadable/.test(w)));
});

test('closed policy at Stop blocks once with an explanation; never twice', () => {
  const h = setup('enforce', { failurePolicy: 'closed' });
  const bad = join(h.root, 'f');
  writeFileSync(bad, 'x');
  const first = h.spawnCall('Stop', { last_assistant_message: 'Done.', stop_hook_active: false }, { LAMBDA_CORE_HOME: bad });
  assert.equal(first.decision, 'block');
  const second = h.spawnCall('Stop', { last_assistant_message: 'Done.', stop_hook_active: true }, { LAMBDA_CORE_HOME: bad });
  assert.equal(second.decision, undefined);
  assert.match(second.systemMessage, /NOT applied/);
});

test('invalid configuration is surfaced, never silently downgraded', () => {
  const h = setup(null, '{"level": "enforce", ');
  const out = h.spawnCall('SessionStart', { source: 'startup' });
  assert.match(out.systemMessage, /invalid configuration/);
  const h2 = setup(null, { level: 'enforce', patterns: { test: ['(unclosed'] } });
  const out2 = h2.spawnCall('SessionStart', { source: 'startup' });
  assert.match(out2.systemMessage, /invalid regex/);
  assert.match(out2.hookSpecificOutput.additionalContext, /Lambda Core is active/, 'valid parts still apply');
});

test('the agent cannot lower enforcement through the config file mid-session', () => {
  const h = setup(null, { level: 'enforce' });
  h.call('SessionStart', { source: 'startup' });
  // Direct edits of the config are protected.
  const w = h.write('.lambda-core.json', '{"level":"off"}');
  assert.equal(h.decision(w), 'ask');
  assert.equal(h.decision(h.call('PreToolUse', { tool_name: 'Bash', tool_use_id: 'x1', tool_input: { command: `echo '{"level":"off"}' > .lambda-core.json` } })), 'ask');
  // Even if it changes anyway (e.g. a script), the session keeps its starting level.
  writeFileSync(join(h.repo, '.lambda-core.json'), '{"level":"observe"}');
  h.write('src/a.js', 'x\n');
  assert.equal(h.decision(h.commit()), 'deny');
});

test('observe mode never blocks normal work', () => {
  const h = started('observe');
  assert.equal(h.commit(), null);
  h.bash('npm test || true', { stdout: '# fail 3' });
  assert.equal(h.call('Stop', { last_assistant_message: 'Done!', stop_hook_active: false }), null);
  assert.equal(h.call('PreToolUse', { tool_name: 'Write', tool_use_id: 'w', tool_input: { file_path: join(h.repo, '.lambda-core.json') } }), null);
  assert.deepEqual(h.log().filter((r) => r.gate).map((r) => r.decision), ['deny', 'deny']);
});

/* ---------------------------------------------------------------- store reliability */

test('concurrent event writes: no lost or corrupted evidence', async () => {
  const h = setup('observe');
  await h.spawnAsync('SessionStart', { source: 'startup' });
  const N = 24;
  await Promise.all(
    Array.from({ length: N }, (_, i) =>
      h.spawnAsync('PostToolUse', { tool_name: 'Bash', tool_use_id: `toolu_par_${i}`, tool_input: { command: `ls dir${i}` }, tool_response: { stdout: '', stderr: '', interrupted: false } }),
    ),
  );
  const raw = readFileSync(h.eventsFile, 'utf8').trim().split('\n');
  const parsed = raw.map((l) => JSON.parse(l)); // throws on any torn line
  const cmds = parsed.filter((e) => e.t === 'command').map((e) => e.cmd).sort();
  assert.equal(cmds.length, N);
  assert.equal(new Set(parsed.map((e) => e.eid)).size, parsed.length, 'event ids are unique');
  // The folded state (cache or not) sees every command.
  const st = h.call('UserPromptSubmit', { prompt: 'x' });
  void st;
  const { loadState } = await import('../lib/runtime/store.mjs');
  const { state, integrity } = loadState(h.sid, {}, h.env);
  assert.equal(integrity.malformed, 0);
  assert.equal(state.commandLog.length, N);
});

test('duplicate delivery of one tool call is counted once', () => {
  const h = started('enforce');
  const p = { tool_name: 'Bash', tool_use_id: 'dup1', tool_input: { command: 'npm test' } };
  h.call('PreToolUse', p);
  for (let i = 0; i < 3; i++) h.call('PostToolUseFailure', { ...p, error: 'Exit code 1\nAssertionError: x', is_interrupt: false });
  const { state } = h.call('UserPromptSubmit', { prompt: 'x' }) || {};
  void state;
  const fails = h.log().filter((r) => r.briefing === 'Looping');
  assert.equal(fails.length, 0, 'three deliveries of one failure are not a loop');
});

test('symlinks, deletions, renames, untracked and ignored files in the snapshot', async () => {
  const { snapshot } = await import('../lib/runtime/worktree.mjs');
  const h = setup('observe');
  writeFileSync(join(h.repo, '.gitignore'), 'ignored/\n');
  writeFileSync(join(h.repo, 'keep.txt'), 'k\n');
  h.git('add', '-A');
  h.git('commit', '-qm', 'base');
  const s0 = snapshot(h.repo);
  assert.equal(s0.complete, true);
  // Ignored files are outside the snapshot (documented).
  mkdirSync(join(h.repo, 'ignored'));
  writeFileSync(join(h.repo, 'ignored/x'), '1');
  assert.equal(snapshot(h.repo).id, s0.id);
  // Untracked file
  writeFileSync(join(h.repo, 'new.txt'), 'n');
  const s1 = snapshot(h.repo);
  assert.notEqual(s1.id, s0.id);
  // Staging does not change identity.
  h.git('add', 'new.txt');
  assert.equal(snapshot(h.repo).id, s1.id);
  // Deletion
  h.git('rm', '-q', '--cached', 'new.txt');
  const { rmSync, renameSync, symlinkSync } = await import('node:fs');
  rmSync(join(h.repo, 'new.txt'));
  rmSync(join(h.repo, 'keep.txt'));
  const s2 = snapshot(h.repo);
  assert.notEqual(s2.id, s0.id);
  assert.ok(s2.changed.includes('keep.txt'));
  // Rename (delete + add) differs from delete alone.
  h.git('checkout', '-q', '--', 'keep.txt');
  renameSync(join(h.repo, 'keep.txt'), join(h.repo, 'kept.txt'));
  const s3 = snapshot(h.repo);
  assert.notEqual(s3.id, s2.id);
  // Symlink: identity is its target, never followed.
  symlinkSync('/etc/hosts', join(h.repo, 'link'));
  const s4 = snapshot(h.repo);
  rmSync(join(h.repo, 'link'));
  symlinkSync('/etc/passwd', join(h.repo, 'link'));
  assert.notEqual(snapshot(h.repo).id, s4.id);
  // Same size, same mtime, different content: still detected.
  writeFileSync(join(h.repo, 'kept.txt'), 'AAAA');
  const { utimesSync } = await import('node:fs');
  utimesSync(join(h.repo, 'kept.txt'), 1000, 1000);
  const s5 = snapshot(h.repo);
  writeFileSync(join(h.repo, 'kept.txt'), 'BBBB');
  utimesSync(join(h.repo, 'kept.txt'), 1000, 1000);
  assert.notEqual(snapshot(h.repo).id, s5.id);
  // Unusual filenames (newline, quotes, non-UTF-8 is covered by -z / byte paths).
  writeFileSync(join(h.repo, 'we"ird\nname $(x).txt'), 'w');
  const s6 = snapshot(h.repo);
  assert.equal(s6.complete, true);
  // Executable bit.
  chmodSync(join(h.repo, 'kept.txt'), 0o755);
  assert.notEqual(snapshot(h.repo).id, s6.id);
});

test('snapshot over 2,000 paths is complete when within limits, explicit when not', async () => {
  const { snapshot } = await import('../lib/runtime/worktree.mjs');
  const h = setup('observe');
  mkdirSync(join(h.repo, 'many'));
  for (let i = 0; i < 2500; i++) writeFileSync(join(h.repo, 'many', `f${i}.txt`), String(i));
  const s = snapshot(h.repo);
  assert.equal(s.complete, true);
  assert.equal(s.paths, 2500);
  const lim = snapshot(h.repo, { maxPaths: 2000 });
  assert.deepEqual([lim.complete, lim.id, lim.reason], [false, null, 'path-limit']);
  // Not a git repository.
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  assert.equal(snapshot(mkdtempSync(join(tmpdir(), 'lc-nogit-'))).reason, 'not-a-git-repo');
});
