// End-to-end: drive hooks/claude.mjs exactly as Claude Code does (payload on stdin), inside a
// throwaway git repo with an isolated LAMBDA_CORE_HOME.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOOK = join(dirname(fileURLToPath(import.meta.url)), '..', 'hooks', 'claude.mjs');

function setup(level) {
  const root = mkdtempSync(join(tmpdir(), 'lambda-core-test-'));
  const repo = join(root, 'repo');
  mkdirSync(repo);
  const git = (...a) => execFileSync('git', a, { cwd: repo, stdio: 'pipe' });
  git('init', '-q');
  git('config', 'user.email', 't@example.invalid');
  git('config', 'user.name', 't');
  writeFileSync(join(repo, 'README.md'), 'x\n');
  git('add', '.');
  git('commit', '-qm', 'init');
  const env = { ...process.env, LAMBDA_CORE_HOME: join(root, 'home'), LAMBDA_CORE_LEVEL: level };
  const sid = `s-${Math.random().toString(36).slice(2)}`;
  const call = (event, payload = {}) => {
    const r = spawnSync('node', [HOOK, event], {
      input: typeof payload === 'string' ? payload : JSON.stringify({ session_id: sid, cwd: repo, hook_event_name: event, ...payload }),
      env,
      encoding: 'utf8',
    });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout ? JSON.parse(r.stdout) : null;
  };
  const write = (rel, content, id) => {
    const existed = existsSync(join(repo, rel));
    call('PreToolUse', { tool_name: 'Write', tool_use_id: id, tool_input: { file_path: join(repo, rel), content } });
    mkdirSync(dirname(join(repo, rel)), { recursive: true });
    writeFileSync(join(repo, rel), content);
    return call('PostToolUse', { tool_name: 'Write', tool_use_id: id, tool_input: { file_path: join(repo, rel) }, tool_response: { type: existed ? 'update' : 'create' } });
  };
  const bash = (command, stdout = '', ok = true, error = '') =>
    ok
      ? call('PostToolUse', { tool_name: 'Bash', tool_input: { command }, tool_response: { stdout, stderr: '', interrupted: false } })
      : call('PostToolUseFailure', { tool_name: 'Bash', tool_input: { command }, error: `Exit code 1\n${error}`, is_interrupt: false });
  const preBash = (command) => call('PreToolUse', { tool_name: 'Bash', tool_input: { command } });
  const log = () => readFileSync(join(env.LAMBDA_CORE_HOME, 'log.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  return { repo, env, sid, call, write, bash, preBash, git, log };
}

test('enforce: digest, commit gate, verified commit, Stop block-once', () => {
  const h = setup('enforce');
  const start = h.call('SessionStart', { source: 'startup' });
  assert.match(start.hookSpecificOutput.additionalContext, /Lambda Core is active/);
  assert.equal(h.call('UserPromptSubmit', { prompt: 'fix it' }), null);

  h.write('src/a.js', 'module.exports = (x) => x;\n', 'w1');
  const denied = h.preBash('git add -A && git commit -m wip');
  assert.equal(denied.hookSpecificOutput.permissionDecision, 'deny');
  assert.match(denied.hookSpecificOutput.permissionDecisionReason, /no passing verification/);

  // Edits made through Bash are caught by the worktree snapshot.
  h.bash('node -e "require(\'./src/a.js\')(1)"');
  h.bash('npm test', '# pass 2\n# fail 0\n');
  assert.equal(h.preBash('git add -A && git commit -m ok'), null, 'commit allowed after probe + verification');
  writeFileSync(join(h.repo, 'src/a.js'), 'module.exports = (x) => x + 1;\n'); // sed -i style edit, no Edit hook
  assert.equal(h.preBash('git commit -am again').hookSpecificOutput.permissionDecision, 'deny');
  writeFileSync(join(h.repo, 'src/a.js'), 'module.exports = (x) => x;\n'); // restore

  assert.equal(h.preBash('git add -A && git commit -m ok'), null);
  h.git('add', '-A');
  h.git('commit', '-qm', 'ok');
  h.bash('git add -A && git commit -m ok', '[main abc] ok');
  assert.equal(h.preBash('git push'), null, 'verification carries across the commit');

  assert.equal(h.call('Stop', { last_assistant_message: 'Done.\nVerified: npm test\nProbe: node -e "require(\'./src/a.js\')(1)"\nOpen: none', stop_hook_active: false }), null);

  h.call('UserPromptSubmit', { prompt: 'one more thing' });
  h.write('src/b.js', 'module.exports = 2;\n', 'w2');
  const block = h.call('Stop', { last_assistant_message: 'All tests pass now.', stop_hook_active: false });
  assert.equal(block.decision, 'block');
  assert.match(block.reason, /Cannot verify/);
  assert.equal(h.call('Stop', { last_assistant_message: 'All tests pass now.', stop_hook_active: true }), null, 'blocks at most once per turn');

  const next = h.call('UserPromptSubmit', { prompt: 'ok?' });
  assert.match(next.hookSpecificOutput.additionalContext, /not backed by evidence/);
  const gates = h.log().filter((r) => r.gate);
  assert.ok(gates.length >= 5);
});

test('enforce: repeated identical failure flips to Looping with a tool note', () => {
  const h = setup('enforce');
  h.call('SessionStart', { source: 'startup' });
  h.call('UserPromptSubmit', { prompt: 'go' });
  assert.equal(h.bash('npm test', '', false, 'AssertionError: expected 1 to equal 2 (12ms)'), null);
  assert.equal(h.bash('npm test', '', false, 'AssertionError: expected 3 to equal 4 (15ms)'), null);
  const note = h.bash('npm test', '', false, 'AssertionError: expected 5 to equal 6 (9ms)');
  assert.match(note.hookSpecificOutput.additionalContext, /Looping: `npm test` failed 3× with the same error/);
  const b = h.call('UserPromptSubmit', { prompt: 'try again' });
  assert.match(b.hookSpecificOutput.additionalContext, /Looping/);
});

test('enforce: tampering with an existing test after a failure asks the user', () => {
  const h = setup('enforce');
  h.call('SessionStart', { source: 'startup' });
  h.write('tests/a.test.js', 'old\n', 't0');
  h.git('add', '-A');
  h.git('commit', '-qm', 'tests');
  h.write('src/a.js', 'x\n', 'w1');
  h.bash('npm test', '', false, 'AssertionError: boom');
  h.write('tests/a.test.js', 'weakened\n', 't1');
  h.bash('npm test', '# pass 1\n# fail 0\n');
  const r = h.preBash('git commit -am x');
  assert.equal(r.hookSpecificOutput.permissionDecision, 'ask');
  assert.match(r.hookSpecificOutput.permissionDecisionReason, /pre-existing tests were modified/);
});

test('enforce: the session store cannot be modified by the agent', () => {
  const h = setup('enforce');
  const r = h.preBash(`rm -rf ${h.env.LAMBDA_CORE_HOME}/sessions`);
  assert.equal(r.hookSpecificOutput.permissionDecision, 'deny');
});

test('observe: records everything, outputs nothing', () => {
  const h = setup('observe');
  assert.equal(h.call('SessionStart', { source: 'startup' }), null);
  h.write('src/a.js', 'x\n', 'w1');
  assert.equal(h.preBash('git commit -am x'), null);
  assert.equal(h.call('Stop', { last_assistant_message: 'Fixed.', stop_hook_active: false }), null);
  const recs = h.log().filter((r) => r.gate);
  assert.deepEqual(recs.map((r) => [r.gate, r.decision]), [['commit', 'deny'], ['complete', 'deny']]);
});

test('advise: commit gate asks instead of denying; Stop never blocks', () => {
  const h = setup('advise');
  h.call('SessionStart', { source: 'startup' });
  h.write('src/a.js', 'x\n', 'w1');
  assert.equal(h.preBash('git commit -am x').hookSpecificOutput.permissionDecision, 'ask');
  assert.equal(h.call('Stop', { last_assistant_message: 'Fixed.', stop_hook_active: false }), null);
});

test('off: nothing is recorded', () => {
  const h = setup('off');
  h.call('SessionStart', { source: 'startup' });
  assert.ok(!existsSync(join(h.env.LAMBDA_CORE_HOME, 'sessions')));
});

test('independent reviewer: a pass verdict counts only if the reviewer ran commands', () => {
  const h = setup('enforce');
  h.call('SessionStart', { source: 'startup' });
  h.call('SubagentStop', { agent_type: 'lambda-core:independent-reviewer', agent_id: 'r1', last_assistant_message: 'Verdict: pass' });
  h.call('PostToolUse', { tool_name: 'Bash', agent_id: 'r2', tool_input: { command: 'npm test' }, tool_response: { stdout: '# pass 1\n# fail 0' } });
  h.call('SubagentStop', { agent_type: 'lambda-core:independent-reviewer', agent_id: 'r2', last_assistant_message: '**Verdict:** pass' });
  assert.deepEqual(h.log().filter((r) => r.review).map((r) => r.review), ['unbacked', 'pass']);
});

test('fails open on garbage input', () => {
  const r = spawnSync('node', [HOOK, 'Stop'], { input: '{not json', encoding: 'utf8', env: { ...process.env, LAMBDA_CORE_HOME: mkdtempSync(join(tmpdir(), 'lc-')) } });
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
});
