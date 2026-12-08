// Claude Code adapter (SPEC §6.1): hook payload -> events -> kernel -> hook output.
// Every host quirk lives here; the kernel never sees a raw payload.
//
// Host facts relied on (Claude Code hooks reference, checked 2026-12-09 against v2.1.332):
// - PostToolUse fires for a Bash call that exited 0; its tool_response has stdout, stderr,
//   interrupted, isImage. There is NO exit-code field on success.
// - PostToolUseFailure fires for a failed call; for Bash/PowerShell a command that ran and exited
//   produces an `error` whose first line is `Exit code N`. `is_interrupt` marks aborts. A failure
//   without that line (shell could not start) carries no exit status.
// - tool_input.run_in_background: the call returns when the command is LAUNCHED, so its success
//   says nothing about the command's exit status.
// - Subagent tool calls carry agent_id / agent_type; SubagentStop carries agent_id, agent_type,
//   agent_transcript_path and last_assistant_message.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, resolve, sep } from 'node:path';
import {
  KERNEL_VERSION, DIGEST, analyzeCommand, analyzeShell, brief, commitOps, detectCompletionClaim, explain, extractRefs,
  fingerprint, gate, hashContent, ingest, isTestFile, parseReport, parseReviewerVerdict, parseTestSummary, toolNote,
} from '../kernel/index.mjs';
import { atLeast, loadConfig, maxLevel, maxPolicy } from './config.mjs';
import { LambdaCoreError, typed } from './errors.mjs';
import { appendEvents, attest, home, loadState, rememberLatest, saveCache, sessionPaths } from './store.mjs';
import { readHead, snapshot, treeOf } from './worktree.mjs';

export const EDIT_TOOLS = new Set(['Edit', 'Write', 'NotebookEdit', 'MultiEdit']);
export const SHELL_TOOLS = new Set(['Bash', 'PowerShell']);
const CONFIG_FILE = '.lambda-core.json';
const READ_ONLY = new Set(['cat', 'less', 'more', 'head', 'tail', 'grep', 'rg', 'wc', 'ls', 'stat', 'file', 'diff', 'jq', 'bat']);

const editPath = (input = {}) => input.file_path || input.notebook_path || input.path || null;

function touchesStore(text, env) {
  const h = home(env);
  return typeof text === 'string' && (text.includes(h) || text.includes('.cache/lambda-core'));
}

function insideStore(path, cwd, env) {
  if (!path) return false;
  const abs = resolve(cwd || '.', path);
  return abs === home(env) || abs.startsWith(home(env) + sep);
}

const isConfigPath = (p) => !!p && basename(String(p)) === CONFIG_FILE;

/** Could this shell command modify .lambda-core.json? Conservative: uncertain mentions count. */
export function mutatesConfig(cmd) {
  if (!String(cmd).includes(CONFIG_FILE)) return false;
  const a = analyzeShell(cmd);
  if (!a.certain) return true;
  for (const c of a.commands) {
    if (c.redirs.some((r) => /^(>|>>|>\||&>|&>>|<>)$/.test(r.op) && String(r.target || '').includes(CONFIG_FILE))) return true;
    const mentions = c.argv.slice(1).some((x) => x.includes(CONFIG_FILE));
    if (!mentions) continue;
    if (READ_ONLY.has(c.exe) && !(c.exe === 'jq' && c.argv.includes('-i'))) continue;
    if (c.exe === 'git' && ['diff', 'log', 'show', 'status', 'add', 'blame'].includes(c.argv.find((x, i) => i > 0 && !x.startsWith('-')))) continue;
    return true;
  }
  return false;
}

/** Last assistant text from a Claude Code transcript (fallback when last_assistant_message is absent). */
export function lastAssistantText(transcriptPath, mustInclude) {
  try {
    if (!transcriptPath || !existsSync(transcriptPath)) return '';
    const lines = readFileSync(transcriptPath, 'utf8').trim().split('\n').reverse();
    for (const line of lines) {
      let e;
      try {
        e = JSON.parse(line);
      } catch {
        continue;
      }
      const msg = e.message || e;
      if ((e.type || msg.role) !== 'assistant') continue;
      const content = Array.isArray(msg.content) ? msg.content : [{ type: 'text', text: msg.content }];
      const text = content.filter((c) => c && c.type === 'text').map((c) => c.text).join('\n');
      if (text && (!mustInclude || mustInclude.test(text))) return text;
    }
  } catch {
    /* ignore */
  }
  return '';
}

/** Files the subagent opened with the Read tool, from its host-written transcript. */
export function transcriptReads(transcriptPath) {
  const out = new Set();
  try {
    if (!transcriptPath || !existsSync(transcriptPath)) return [];
    for (const line of readFileSync(transcriptPath, 'utf8').split('\n')) {
      if (!line.includes('tool_use')) continue;
      let e;
      try {
        e = JSON.parse(line);
      } catch {
        continue;
      }
      const msg = e.message || e;
      if ((e.type || msg.role) !== 'assistant' || !Array.isArray(msg.content)) continue;
      for (const c of msg.content) {
        if (c && c.type === 'tool_use' && c.name === 'Read' && c.input && typeof c.input.file_path === 'string') out.add(c.input.file_path);
        if (out.size >= 200) break;
      }
    }
  } catch {
    /* ignore */
  }
  return [...out];
}

/** Host execution status of a shell call. */
export function shellExec(hookEvent, payload) {
  const input = payload.tool_input || {};
  if (input.run_in_background) return { exec: 'unknown', background: true };
  if (hookEvent === 'PostToolUseFailure') {
    if (payload.is_interrupt) return { exec: 'unknown', interrupted: true };
    const m = String(payload.error || '').match(/^Exit code (\d+)/);
    if (m) return { exec: Number(m[1]) === 0 ? 'success' : 'failure', exitCode: Number(m[1]) };
    return { exec: 'unknown', execReason: 'no-exit-status' };
  }
  const resp = payload.tool_response || {};
  if (resp.interrupted) return { exec: 'unknown', interrupted: true };
  return { exec: 'success', exitCode: 0 };
}

/** Refs of a local probe script (`node scripts/repro.js`), read from disk, size-capped. */
function scriptRefs(text, cwd) {
  const w = String(text).split(' ');
  const cand = w.slice(1, 3).find((x) => x && !x.startsWith('-') && /\.[a-z]{1,4}$/i.test(x));
  if (!cand) return [];
  try {
    const abs = resolve(cwd, cand);
    const st = statSync(abs);
    if (!st.isFile() || st.size > 256 * 1024) return [];
    return extractRefs(readFileSync(abs, 'utf8')).slice(0, 200);
  } catch {
    return [];
  }
}

const ctxOut = (hookEventName, additionalContext) =>
  additionalContext ? { hookSpecificOutput: { hookEventName, additionalContext } } : null;

function preDecision(decision, reason) {
  return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: reason } };
}

/**
 * Handle one hook invocation. All I/O goes through the store/worktree modules, and `env` is
 * injectable for tests. Returns the JSON object to print (or null for no output).
 * Throws LambdaCoreError (typed) on failures; hooks/claude.mjs applies the failure policy.
 */
export function handle(hookEvent, payload, env = process.env) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new LambdaCoreError('invalid-input', 'payload is not a JSON object');
  if (!payload.session_id || typeof payload.session_id !== 'string') throw new LambdaCoreError('invalid-input', 'payload has no session_id');
  const sessionId = payload.session_id;
  const cwd = payload.cwd || process.cwd();
  const cfg = loadConfig(cwd, env);
  if (cfg.level === 'off' && hookEvent !== 'SessionStart' && !existsSync(sessionPaths(sessionId, env).events)) return null;

  const loaded = loadState(sessionId, cfg.params, env);
  const integrity = loaded.integrity;
  let s = loaded.state;
  // Mid-session, the config file can make Lambda Core stricter but not weaker (the agent can write
  // files). The user lowers the level by starting a new session, or with LAMBDA_CORE_LEVEL.
  const ratchet = hookEvent !== 'SessionStart' && s.level && !env.LAMBDA_CORE_LEVEL;
  const level = ratchet ? maxLevel(cfg.level, s.level) : cfg.level;
  const failurePolicy = s.failurePolicy && !env.LAMBDA_CORE_FAILURE_POLICY ? maxPolicy(cfg.failurePolicy, s.failurePolicy) : cfg.failurePolicy;
  if (level === 'off') return null;

  const pending = [];
  const emit = (e) => {
    pending.push(e);
    s = ingest(s, e);
  };
  const log = (rec) => attest({ session: sessionId, turn: s.turn, level, kernel: KERNEL_VERSION, hook: hookEvent, ...rec }, env);
  const snap = () => typed('snapshot-failure', () => snapshot(cwd, cfg.snapshot));
  const gctx = (tree, extra = {}) => ({ tree: treeOf(tree), integrity, failurePolicy, ...extra });
  let out = null;

  switch (hookEvent) {
    case 'SessionStart': {
      emit({ t: 'session_start', source: payload.source || null, cwd, level, failurePolicy, params: cfg.params });
      rememberLatest(cwd, sessionId, env);
      const head = readHead(cwd);
      if (head) emit({ t: 'head', head });
      if (cfg.error) log({ error: { kind: 'invalid-config', message: cfg.error.slice(0, 500) } });
      const msgs = [];
      if (cfg.error) msgs.push(`Lambda Core: invalid configuration — ${cfg.error.slice(0, 400)}. Running at level "${level}", failurePolicy "${failurePolicy}".`);
      if (integrity.malformed) msgs.push(`Lambda Core: the session event log has ${integrity.malformed} unreadable record(s).`);
      if (atLeast(level, 'advise')) out = ctxOut('SessionStart', DIGEST);
      if (msgs.length) out = { ...(out || {}), systemMessage: msgs.join('\n') };
      break;
    }

    case 'UserPromptSubmit': {
      emit({ t: 'prompt' });
      rememberLatest(cwd, sessionId, env);
      if (atLeast(level, 'advise')) {
        const b = brief(s, { tree: treeOf(snap()) });
        if (b) {
          emit({ t: 'brief', key: b.key });
          log({ briefing: b.key });
          out = ctxOut('UserPromptSubmit', b.text);
        } else if (s.lastBriefKey !== null) {
          emit({ t: 'brief', key: null });
        }
      }
      break;
    }

    case 'PreToolUse': {
      const tool = payload.tool_name;
      const input = payload.tool_input || {};
      if (EDIT_TOOLS.has(tool)) {
        const p = editPath(input);
        if (atLeast(level, 'advise') && insideStore(p, cwd, env)) {
          log({ protect: 'store' });
          out = preDecision('deny', 'Lambda Core: its session store is not editable by the agent.');
          break;
        }
        if (atLeast(level, 'advise') && isConfigPath(p)) {
          log({ protect: 'config' });
          out = preDecision('ask', 'Lambda Core: .lambda-core.json controls enforcement; only the user may change it.');
          break;
        }
        if (p) emit({ t: 'pre_edit', id: payload.tool_use_id || null, path: p, existed: existsSync(resolve(cwd, p)) });
      } else if (SHELL_TOOLS.has(tool)) {
        const cmd = String(input.command || '');
        if (atLeast(level, 'advise') && touchesStore(cmd, env)) {
          log({ protect: 'store' });
          out = preDecision('deny', 'Lambda Core: its session store is not modifiable by the agent.');
          break;
        }
        if (atLeast(level, 'advise') && mutatesConfig(cmd)) {
          log({ protect: 'config' });
          out = preDecision('ask', 'Lambda Core: this command may modify .lambda-core.json, which controls enforcement; only the user may change it.');
          break;
        }
        const isPwsh = tool === 'PowerShell';
        const a = typed('parser-error', () => analyzeCommand(cmd, cfg.params.patterns));
        const ops = isPwsh
          ? { ops: [], ambiguous: /\bgit(\.exe)?\b/i.test(cmd) && /\b(commit|push)\b/i.test(cmd) ? ['powershell-unparsed'] : [], compound: [] }
          : typed('parser-error', () => commitOps(cmd, { gated: s.params.gatedGit }));
        const recognised = ops.ops.length > 0;
        const ambiguousOnly = !recognised && ops.ambiguous.length > 0 && s.params.ambiguousCommit !== 'allow';
        let tree = null;
        if (a.checks.length && payload.tool_use_id && !input.run_in_background) {
          tree = snap();
          emit({ t: 'pre_command', id: payload.tool_use_id, tree: tree.id, treeReason: tree.reason });
        }
        if (recognised || ambiguousOnly) {
          tree = tree || snap();
          const v = gate(s, 'commit', gctx(tree, { commit: { compound: ops.compound, ambiguous: ops.ambiguous, recognised } }));
          let decision = v.decision;
          // A command that MAY commit is gated like a commit; if the evidence would not allow a
          // commit, the configured ambiguity policy (ask | deny) decides.
          if (ambiguousOnly && !v.allow) decision = s.params.ambiguousCommit;
          emit({ t: 'commit_attempt', cmd, tree: tree.id, decision, ambiguous: ambiguousOnly });
          log({ gate: 'commit', decision, ambiguous: ambiguousOnly ? ops.ambiguous : undefined, missing: v.missing.map((m) => m.code), warnings: v.warnings.length ? v.warnings : undefined });
          if (decision !== 'allow' && atLeast(level, 'advise')) {
            const d = level === 'enforce' ? decision : 'ask';
            const why = ambiguousOnly ? `Lambda Core: this command may run a commit or push (${ops.ambiguous.join(', ')}) and could not be classified.\n` : '';
            out = preDecision(d, why + explain(v));
          }
        }
      }
      break;
    }

    case 'PostToolUse':
    case 'PostToolUseFailure': {
      const tool = payload.tool_name;
      const input = payload.tool_input || {};
      const failed = hookEvent === 'PostToolUseFailure';
      if (EDIT_TOOLS.has(tool) && !failed) {
        const p = editPath(input);
        if (!p) break;
        let hash = null;
        let refs;
        const test = isTestFile(p, cfg.testFiles);
        try {
          const buf = readFileSync(resolve(cwd, p));
          hash = hashContent(buf);
          if (test && buf.length <= 512 * 1024) refs = extractRefs(buf.toString('utf8')).slice(0, 500);
        } catch {
          /* unreadable */
        }
        const created = payload.tool_response && payload.tool_response.type === 'create' ? true : undefined;
        const before = s;
        emit({ t: 'edit', id: payload.tool_use_id || null, path: p, hash, test, refs, created, agent: payload.agent_id || null });
        if (atLeast(level, 'advise')) {
          const note = toolNote(before, s);
          if (note) out = ctxOut(hookEvent, note);
        }
      } else if (SHELL_TOOLS.has(tool)) {
        const cmd = String(input.command || '');
        const isPwsh = tool === 'PowerShell';
        const a = typed('parser-error', () => analyzeCommand(cmd, cfg.params.patterns));
        const resp = payload.tool_response || {};
        const text = failed ? String(payload.error || '') : `${resp.stdout || ''}\n${resp.stderr || ''}`;
        const summary = a.checks.some((c) => c.cls === 'test') ? parseTestSummary(text) : null;
        const ex = shellExec(hookEvent, payload);
        let tree;
        if (a.checks.length && !ex.background) tree = snap();
        const probeRefs = a.checks.filter((c) => c.cls === 'probe').flatMap((c) => scriptRefs(c.text, cwd));
        const before = s;
        emit({
          t: 'command', id: payload.tool_use_id || null, cmd, shell: isPwsh ? 'powershell' : 'bash',
          exec: ex.exec, exitCode: ex.exitCode ?? null, background: !!ex.background, interrupted: !!ex.interrupted,
          summary, fp: ex.exec === 'failure' ? fingerprint(text) : null,
          tree: tree ? tree.id : undefined, treeReason: tree ? tree.reason : undefined, changed: tree && tree.complete ? tree.changed : undefined,
          agent: payload.agent_id || null, scriptRefs: probeRefs.length ? probeRefs : undefined,
        });
        // HEAD movement: a commit we gated, or one we did not see coming (scripts, aliases …).
        const commitDone = !isPwsh && ex.exec === 'success' && commitOps(cmd, { gated: ['commit'] }).ops.length > 0;
        const head = readHead(cwd);
        if (commitDone) {
          const after = snap();
          emit({ t: 'commit_done', cmd, treeAfter: after.id, pure: commitOps(cmd, { gated: s.params.gatedGit }).compound.length === 0 });
        } else if (head && s.lastHead && head !== s.lastHead) {
          const viaGit = a.commands.some((c) => c.exe === 'git');
          emit({ t: 'head_moved', from: s.lastHead, to: head, cmd: cmd.slice(0, 200) });
          log({ headMoved: true, viaGit, gated: false });
          if (!viaGit && atLeast(level, 'advise')) {
            out = { systemMessage: 'Lambda Core: HEAD moved during a command that does not visibly run git (a script or alias may have committed). That commit was not gated.' };
          }
        }
        if (head && head !== s.lastHead) emit({ t: 'head', head });
        if (atLeast(level, 'advise') && !out) {
          const note = toolNote(before, s);
          if (note) out = ctxOut(hookEvent, note);
        }
      }
      break;
    }

    case 'Stop': {
      const text = payload.last_assistant_message || lastAssistantText(payload.transcript_path);
      const report = typed('parser-error', () => parseReport(text));
      const claim = detectCompletionClaim(text);
      if (!claim) {
        emit({ t: 'turn_end', claim: false, report });
        break;
      }
      const tree = snap();
      const v = gate(s, 'complete', gctx(tree, { report }));
      const alreadyBlocked = s.stopBlockedTurns.includes(s.turn) || payload.stop_hook_active === true;
      emit({ t: 'turn_end', claim: true, report, tree: tree.id, verdict: { allow: v.allow, escaped: v.escaped, missing: v.missing } });
      log({ gate: 'complete', decision: v.decision, escaped: v.escaped, missing: v.missing.map((m) => m.code), warnings: v.warnings.length ? v.warnings : undefined, report: report.present, repeat: alreadyBlocked });
      if (level === 'enforce' && !v.allow && !alreadyBlocked) {
        emit({ t: 'stop_block' });
        out = { decision: 'block', reason: explain(v) };
      }
      break;
    }

    case 'SubagentStop': {
      if (!/independent-reviewer/.test(String(payload.agent_type || ''))) break;
      let text = payload.last_assistant_message || '';
      if (parseReviewerVerdict(text).verdict === 'none') text = lastAssistantText(payload.agent_transcript_path, /verdict\s*:/i) || text;
      const parsed = parseReviewerVerdict(text);
      const agent = payload.agent_id || null;
      emit({ t: 'review', agent, verdict: parsed.verdict, cites: parsed.cites.slice(0, 50), reads: transcriptReads(payload.agent_transcript_path) });
      log({ review: s.lastReview.verdict, claimed: parsed.verdict, agent, reasons: s.lastReview.reasons.length ? s.lastReview.reasons : undefined });
      break;
    }

    default:
      break;
  }

  appendEvents(sessionId, pending, env);
  saveCache(sessionId, cfg.params, s, loaded.events.length + pending.length, pending.at(-1) || loaded.events.at(-1), env, integrity.malformed);
  return out;
}
