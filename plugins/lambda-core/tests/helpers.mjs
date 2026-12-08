// Test harness: a throwaway git repo + isolated LAMBDA_CORE_HOME, driving the Claude Code adapter
// the way the host does (PreToolUse -> tool runs -> PostToolUse/PostToolUseFailure).
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle } from '../lib/runtime/claude.mjs';
import { gitBinary } from '../lib/runtime/worktree.mjs';

export const HOOK = join(dirname(fileURLToPath(import.meta.url)), '..', 'hooks', 'claude.mjs');

export function setup(level = 'enforce', config = null, opts = {}) {
  const root = mkdtempSync(join(tmpdir(), 'lambda-core-adv-'));
  const repo = join(root, 'repo');
  mkdirSync(repo);
  const git = (...a) => execFileSync(gitBinary(), a, { cwd: repo, stdio: 'pipe' }).toString();
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@example.invalid');
  git('config', 'user.name', 't');
  git('config', 'commit.gpgsign', 'false');
  writeFileSync(join(repo, 'README.md'), 'x\n');
  if (config) writeFileSync(join(repo, '.lambda-core.json'), typeof config === 'string' ? config : JSON.stringify(config));
  git('add', '.');
  git('commit', '-qm', 'init');
  const env = { ...process.env, LAMBDA_CORE_HOME: join(root, 'home'), ...(level ? { LAMBDA_CORE_LEVEL: level } : {}), ...(opts.env || {}) };
  if (!level) delete env.LAMBDA_CORE_LEVEL;
  delete env.LAMBDA_CORE_FAILURE_POLICY;
  if (opts.env && opts.env.LAMBDA_CORE_FAILURE_POLICY) env.LAMBDA_CORE_FAILURE_POLICY = opts.env.LAMBDA_CORE_FAILURE_POLICY;
  const sid = `s-${Math.random().toString(36).slice(2)}`;
  const payloadOf = (event, payload) => ({ session_id: sid, cwd: repo, hook_event_name: event, ...payload });

  // In-process: the full adapter, without the process wrapper (fast).
  const call = (event, payload = {}) => handle(event, payloadOf(event, payload), env);
  // Out-of-process: exactly as Claude Code runs it.
  const spawnCall = (event, payload = {}, extraEnv = {}) => {
    const r = spawnSync('node', [HOOK, event], {
      input: typeof payload === 'string' ? payload : JSON.stringify(payloadOf(event, payload)),
      env: { ...env, ...extraEnv }, encoding: 'utf8', cwd: repo, // the host runs hooks in the project directory
    });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout ? JSON.parse(r.stdout) : null;
  };
  const spawnAsync = (event, payload = {}) =>
    new Promise((res, rej) => {
      const p = spawn('node', [HOOK, event], { env, cwd: repo });
      let out = '';
      p.stdout.on('data', (d) => (out += d));
      p.on('error', rej);
      p.on('close', (code) => (code === 0 ? res(out) : rej(new Error(`exit ${code}`))));
      p.stdin.end(JSON.stringify(payloadOf(event, payload)));
    });

  let n = 0;
  const write = (rel, content, tool = 'Write', extra = {}) => {
    const id = `toolu_w${++n}`;
    const abs = join(repo, rel);
    const existed = existsSync(abs);
    const input = tool === 'MultiEdit' ? { file_path: abs, edits: [{ old_string: 'a', new_string: 'b' }] } : { file_path: abs, content };
    const pre = call('PreToolUse', { tool_name: tool, tool_use_id: id, tool_input: input, ...extra });
    if (pre && pre.hookSpecificOutput && pre.hookSpecificOutput.permissionDecision) return pre;
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, content);
    return call('PostToolUse', { tool_name: tool, tool_use_id: id, tool_input: input, tool_response: { type: existed ? 'update' : 'create', filePath: abs }, ...extra });
  };
  /**
   * Run a Bash call like the host. `effect` runs between Pre and Post (simulating what the command
   * does to the worktree). `result`: { stdout } | { exit: N, output } | { interrupt: true } | { noExit: 'msg' }.
   */
  const bash = (command, result = {}, extra = {}, effect = null) => {
    const id = `toolu_b${++n}`;
    const input = { command, ...(extra.tool_input || {}) };
    const common = { tool_name: extra.tool_name || 'Bash', tool_use_id: id, tool_input: input, ...(extra.agent_id ? { agent_id: extra.agent_id, agent_type: extra.agent_type || 'lambda-core:independent-reviewer' } : {}) };
    const pre = call('PreToolUse', common);
    if (pre && pre.hookSpecificOutput && ['deny', 'ask'].includes(pre.hookSpecificOutput.permissionDecision)) return { pre };
    if (effect) effect();
    let post;
    if (result.exit !== undefined && result.exit !== 0) post = call('PostToolUseFailure', { ...common, error: `Exit code ${result.exit}\n${result.output || ''}`, is_interrupt: false });
    else if (result.interrupt) post = call('PostToolUseFailure', { ...common, error: 'Interrupted', is_interrupt: true });
    else if (result.noExit) post = call('PostToolUseFailure', { ...common, error: result.noExit, is_interrupt: false });
    else post = call('PostToolUse', { ...common, tool_response: { stdout: result.stdout || '', stderr: result.stderr || '', interrupted: !!result.interrupted, isImage: false } });
    return { pre, post };
  };
  const commit = (command = 'git commit -am x') => call('PreToolUse', { tool_name: 'Bash', tool_use_id: `toolu_c${++n}`, tool_input: { command } });
  const decision = (out) => (out && out.hookSpecificOutput ? out.hookSpecificOutput.permissionDecision : 'allow');
  const reason = (out) => (out && out.hookSpecificOutput ? out.hookSpecificOutput.permissionDecisionReason : '');
  const log = () => {
    const f = join(env.LAMBDA_CORE_HOME, 'log.jsonl');
    return existsSync(f) ? readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
  };
  const eventsFile = join(env.LAMBDA_CORE_HOME, 'sessions', `${sid}.events.jsonl`);
  const events = () => (existsSync(eventsFile) ? readFileSync(eventsFile, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
  return { root, repo, env, sid, git, call, spawnCall, spawnAsync, write, bash, commit, decision, reason, log, events, eventsFile };
}

export const TAP = (n = 3) => `# tests ${n}\n# suites 0\n# pass ${n}\n# fail 0\n`;

/** Standard opening: a session with one source edit. */
export function started(level, config, opts) {
  const h = setup(level, config, opts);
  h.call('SessionStart', { source: 'startup' });
  h.call('UserPromptSubmit', { prompt: 'fix it' });
  h.write('src/a.js', 'module.exports = (x) => x;\n');
  return h;
}

/** A probe that targets src/a.js. */
export const PROBE = `node -e "const f = require('./src/a.js'); if (f(2) !== 2) process.exit(1)"`;
