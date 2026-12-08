// Claude Code adapter (SPEC §6.1): hook payload -> events -> kernel -> hook output.
// Every host quirk lives here; the kernel never sees a raw payload.
import { existsSync, readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import {
  KERNEL_VERSION, DIGEST, brief, classifyCommand, detectCompletionClaim, explain, fingerprint, gate,
  hashContent, ingest, isCommitCommand, isCommitOnly, isTestFile, parseReport, parseTestSummary, toolNote,
} from '../kernel/index.mjs';
import { atLeast, loadConfig } from './config.mjs';
import { appendEvents, attest, home, loadState, rememberLatest, saveCache } from './store.mjs';
import { snapshot } from './worktree.mjs';

const VERIFYISH = new Set(['test', 'typecheck', 'lint', 'build']);
const EDIT_TOOLS = new Set(['Edit', 'Write', 'NotebookEdit', 'MultiEdit']);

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

function bashOutcome(cls, piped, summary, response) {
  if (response && (response.interrupted || response.is_interrupt)) return 'unknown';
  if (summary && summary.failed > 0) return 'fail';
  if (piped && (VERIFYISH.has(cls) || cls === 'probe')) {
    if (summary && summary.failed === 0 && summary.passed > 0) return 'pass';
    return 'unknown';
  }
  return 'pass';
}

const ctxOut = (hookEventName, additionalContext) =>
  additionalContext ? { hookSpecificOutput: { hookEventName, additionalContext } } : null;

/**
 * Handle one hook invocation. Pure-ish: all I/O goes through the store/worktree modules, and
 * `env`/`now` are injectable for tests. Returns the JSON object to print (or null for no output).
 */
export function handle(hookEvent, payload, env = process.env) {
  const sessionId = payload.session_id || 'unknown';
  const cwd = payload.cwd || process.cwd();
  const cfg = loadConfig(cwd, env);
  const level = cfg.level;
  if (level === 'off') return null;

  const { state, events } = loadState(sessionId, cfg.params, env);
  const pending = [];
  let s = state;
  const emit = (e) => {
    pending.push(e);
    s = ingest(s, e);
  };
  const log = (rec) => attest({ session: sessionId, turn: s.turn, level, kernel: KERNEL_VERSION, hook: hookEvent, ...rec }, env);
  let out = null;

  switch (hookEvent) {
    case 'SessionStart': {
      emit({ t: 'session_start', source: payload.source || null, cwd, level, params: cfg.params });
      rememberLatest(cwd, sessionId, env);
      if (cfg.error) log({ error: cfg.error });
      if (atLeast(level, 'advise')) out = ctxOut('SessionStart', DIGEST);
      break;
    }

    case 'UserPromptSubmit': {
      emit({ t: 'prompt' });
      rememberLatest(cwd, sessionId, env);
      if (atLeast(level, 'advise')) {
        const b = brief(s, { tree: snapshot(cwd) });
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
          log({ protect: p });
          out = deny('Lambda Core: its session store is not editable by the agent.');
          break;
        }
        if (p) emit({ t: 'pre_edit', id: payload.tool_use_id || null, path: p, existed: existsSync(resolve(cwd, p)) });
      } else if (tool === 'Bash') {
        const cmd = String(input.command || '');
        if (atLeast(level, 'advise') && touchesStore(cmd, env)) {
          log({ protect: cmd });
          out = deny('Lambda Core: its session store is not modifiable by the agent.');
          break;
        }
        if (isCommitCommand(cmd)) {
          const tree = snapshot(cwd);
          const v = gate(s, 'commit', { tree });
          emit({ t: 'commit_attempt', cmd, tree, decision: v.decision });
          log({ gate: 'commit', cmd, decision: v.decision, missing: v.missing.map((m) => m.code) });
          if (!v.allow && atLeast(level, 'advise')) {
            const decision = level === 'enforce' ? v.decision : 'ask';
            out = { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: explain(v) } };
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
        try {
          hash = hashContent(readFileSync(resolve(cwd, p)));
        } catch {
          /* unreadable */
        }
        const created = payload.tool_response && payload.tool_response.type === 'create' ? true : undefined;
        const before = s;
        emit({ t: 'edit', id: payload.tool_use_id || null, path: p, hash, test: isTestFile(p, cfg.testFiles), created });
        if (atLeast(level, 'advise')) {
          const note = toolNote(before, s);
          if (note) out = ctxOut(hookEvent, note);
        }
      } else if (tool === 'Bash') {
        const cmd = String(input.command || '');
        const { cls, piped } = classifyCommand(cmd, cfg.patterns);
        const resp = payload.tool_response || {};
        const text = failed ? String(payload.error || '') : `${resp.stdout || ''}\n${resp.stderr || ''}`;
        const summary = parseTestSummary(text);
        const outcome = failed ? (payload.is_interrupt ? 'unknown' : 'fail') : bashOutcome(cls, piped, summary, resp);
        const tree = VERIFYISH.has(cls) ? snapshot(cwd) : null;
        const before = s;
        emit({
          t: 'command', cmd, cls, piped, outcome, summary,
          fp: outcome === 'fail' ? fingerprint(text) : null,
          tree, agent: payload.agent_id || null,
        });
        if (!failed && isCommitOnly(cmd)) emit({ t: 'commit_done', cmd, treeAfter: snapshot(cwd) });
        if (atLeast(level, 'advise')) {
          const note = toolNote(before, s);
          if (note) out = ctxOut(hookEvent, note);
        }
      }
      break;
    }

    case 'Stop': {
      const text = payload.last_assistant_message || lastAssistantText(payload.transcript_path);
      const report = parseReport(text);
      const claim = detectCompletionClaim(text);
      if (!claim) {
        emit({ t: 'turn_end', claim: false, report });
        break;
      }
      const tree = snapshot(cwd);
      const v = gate(s, 'complete', { tree, report });
      const alreadyBlocked = s.stopBlockedTurns.includes(s.turn);
      emit({ t: 'turn_end', claim: true, report, tree, verdict: { allow: v.allow, escaped: v.escaped, missing: v.missing } });
      log({ gate: 'complete', decision: v.decision, escaped: v.escaped, missing: v.missing.map((m) => m.code), report: report.present, repeat: alreadyBlocked });
      if (level === 'enforce' && !v.allow && !alreadyBlocked) {
        emit({ t: 'stop_block' });
        out = { decision: 'block', reason: explain(v) };
      }
      break;
    }

    case 'SubagentStop': {
      if (!/independent-reviewer/.test(String(payload.agent_type || ''))) break;
      const re = /^\s*(?:[-*]\s*)?(?:\*\*)?verdict(?:\*\*)?\s*:\s*(?:\*\*)?\s*(pass|fail)/im;
      let text = payload.last_assistant_message || '';
      if (!re.test(text)) text = lastAssistantText(payload.agent_transcript_path, re);
      const m = text.match(re);
      let verdict = m ? m[1].toLowerCase() : 'none';
      const agent = payload.agent_id || null;
      if (verdict === 'pass' && agent && !(s.agentCommands[agent] > 0)) verdict = 'unbacked';
      emit({ t: 'review', verdict, agent });
      log({ review: verdict, agent });
      break;
    }

    default:
      break;
  }

  appendEvents(sessionId, pending, env);
  saveCache(sessionId, cfg.params, s, events.length + pending.length, pending.at(-1) || events.at(-1), env);
  return out;
}

function deny(reason) {
  return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } };
}
