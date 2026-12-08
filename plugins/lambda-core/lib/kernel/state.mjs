// Lambda Core state is a deterministic fold over the session's event log (SPEC §4.1).
// ingest() never reads the clock, the filesystem or the network.

import { commandKey, isTestFile } from './classify.mjs';
import { mergeParams } from './params.mjs';

const VERIFYISH = new Set(['test', 'typecheck', 'lint', 'build']);
const ACTIVE = new Set(['test', 'typecheck', 'lint', 'build', 'probe']);

export function initialState(params = {}) {
  return {
    params: mergeParams(params),
    seq: 0,
    turn: 0,
    level: null,
    cwd: null,
    taskStartSeq: 0,
    lastEditSeq: -1,
    editsTotal: 0,
    lastVerify: null, // { seq, tree, collected, cmd }
    firstFailInTaskSeq: null, // first failing verification in the current task
    lastProbe: null, // { seq, cmd }
    testFiles: {}, // path -> { created, modifiedExisting, seq }
    files: {}, // path -> { seen: [hash], last, editsSinceVerify, revert }
    failures: {}, // cmdKey -> { fp, count, seq }
    lastActive: null, // cmdKey of the most recent active-class command
    outcomes: {}, // cmdKey -> { outcome, seq, editSeq, tree }
    conflicts: {}, // cmdKey -> { seq }
    lastReview: null, // { seq, verdict, agent }
    lastReport: null, // parsed report (self-reported)
    lastReportSeq: -1,
    lastClaim: null, // { seq, turn, allow, missing }
    resolvedSeq: -1,
    resolvedTree: null,
    lastBriefKey: null,
    stopBlockedTurns: [],
    notes: [],
    pendingEdits: {}, // tool_use_id -> existed
    pendingCommitTree: undefined,
    agentCommands: {}, // agent_id -> count
    commandLog: [], // last 200 commands: { seq, cmd, cls, outcome }
  };
}

function startNewTaskIfResolved(s) {
  if (s.resolvedSeq > s.taskStartSeq && s.resolvedSeq >= s.lastEditSeq) {
    s.taskStartSeq = s.seq;
    s.testFiles = {};
    s.firstFailInTaskSeq = null;
    for (const f of Object.values(s.files)) {
      f.seen = f.last ? [f.last] : [];
      f.revert = false;
    }
  }
}

function onEdit(s, e) {
  startNewTaskIfResolved(s);
  s.lastEditSeq = s.seq;
  s.editsTotal += 1;
  const existed = e.id && e.id in s.pendingEdits ? s.pendingEdits[e.id] : e.created === undefined ? true : !e.created;
  if (e.id) delete s.pendingEdits[e.id];
  const f = (s.files[e.path] ||= { seen: [], last: null, editsSinceVerify: 0, revert: false });
  if (e.hash) {
    if (f.seen.includes(e.hash) && f.last !== e.hash) f.revert = true;
    if (!f.seen.includes(e.hash)) f.seen.push(e.hash);
    f.last = e.hash;
  }
  f.editsSinceVerify += 1;
  if (e.test ?? isTestFile(e.path)) {
    const tf = (s.testFiles[e.path] ||= { created: false, modifiedExisting: false, seq: s.seq });
    if (existed) tf.modifiedExisting = true;
    else tf.created = true;
    tf.seq = s.seq;
  }
}

function referencesTaskTest(s, cmd) {
  return Object.keys(s.testFiles).some((p) => {
    const base = p.split('/').pop();
    return cmd.includes(p) || (base && cmd.includes(base));
  });
}

function onCommand(s, e) {
  const key = commandKey(e.cmd);
  const isVerify = s.params.verification.includes(e.cls);
  s.commandLog.push({ seq: s.seq, cmd: key, cls: e.cls, outcome: e.outcome });
  if (s.commandLog.length > 200) s.commandLog.shift();
  if (e.agent) s.agentCommands[e.agent] = (s.agentCommands[e.agent] || 0) + 1;

  // Looping: repeated identical failures of the same command.
  if (ACTIVE.has(e.cls)) {
    s.lastActive = key;
    if (e.outcome === 'fail') {
      const prev = s.failures[key];
      s.failures[key] = prev && prev.fp === e.fp ? { fp: e.fp, count: prev.count + 1, seq: s.seq } : { fp: e.fp, count: 1, seq: s.seq };
    } else if (e.outcome === 'pass') {
      delete s.failures[key];
    }
  }

  // Conflicting: same check flips outcome with no edit (and no worktree change) in between.
  if (VERIFYISH.has(e.cls) && (e.outcome === 'pass' || e.outcome === 'fail')) {
    const prev = s.outcomes[key];
    if (prev) {
      const noEdit = prev.editSeq === s.lastEditSeq;
      const sameTree = !(prev.tree && e.tree) || prev.tree === e.tree;
      if (noEdit && sameTree) {
        if (prev.outcome !== e.outcome) s.conflicts[key] = { seq: s.seq };
        else delete s.conflicts[key];
      }
    }
    s.outcomes[key] = { outcome: e.outcome, seq: s.seq, editSeq: s.lastEditSeq, tree: e.tree ?? null };
  }

  if (isVerify && e.outcome === 'fail' && s.firstFailInTaskSeq === null) s.firstFailInTaskSeq = s.seq;

  if (isVerify && e.outcome === 'pass') {
    s.lastVerify = { seq: s.seq, tree: e.tree ?? null, collected: e.summary?.collected ?? null, cmd: e.cmd };
    for (const f of Object.values(s.files)) {
      f.editsSinceVerify = 0;
      f.revert = false;
    }
  }

  // Probe: an executed attack — an ad-hoc probe, or a targeted run of a test touched in this task.
  if (e.outcome === 'pass' && (e.cls === 'probe' || (e.cls === 'test' && referencesTaskTest(s, e.cmd)))) {
    s.lastProbe = { seq: s.seq, cmd: e.cmd };
  }
}

/** Apply one event. Returns a new state object (the input is not mutated). */
export function ingest(state, event) {
  const s = structuredClone(state);
  s.seq += 1;
  const e = event || {};
  switch (e.t) {
    case 'session_start':
      if (e.cwd) s.cwd = e.cwd;
      if (e.level) s.level = e.level;
      if (e.params) s.params = mergeParams({ ...s.params, ...e.params });
      break;
    case 'prompt':
      s.turn += 1;
      break;
    case 'pre_edit':
      if (e.id) s.pendingEdits[e.id] = !!e.existed;
      break;
    case 'edit':
      onEdit(s, e);
      break;
    case 'command':
      onCommand(s, e);
      break;
    case 'commit_attempt':
      s.pendingCommitTree = e.tree ?? null;
      break;
    case 'commit_done':
      // A commit changes the worktree snapshot without changing content. Carry verification and
      // resolution over iff they matched the tree right before the commit.
      if (s.pendingCommitTree && e.treeAfter) {
        if (s.lastVerify && s.lastVerify.tree === s.pendingCommitTree) s.lastVerify.tree = e.treeAfter;
        if (s.resolvedTree === s.pendingCommitTree) s.resolvedTree = e.treeAfter;
      }
      s.pendingCommitTree = undefined;
      break;
    case 'turn_end':
      if (e.report && e.report.present) {
        s.lastReport = e.report;
        s.lastReportSeq = s.seq;
      }
      if (e.claim) {
        s.lastClaim = { seq: s.seq, turn: s.turn, allow: !!e.verdict?.allow, missing: e.verdict?.missing?.map((m) => m.code) ?? [] };
        if (e.verdict?.allow && !e.verdict?.escaped) {
          s.resolvedSeq = s.seq;
          s.resolvedTree = e.tree ?? null;
        }
      }
      break;
    case 'review':
      s.lastReview = { seq: s.seq, verdict: e.verdict, agent: e.agent ?? null, commands: e.agent ? s.agentCommands[e.agent] || 0 : null };
      break;
    case 'brief':
      s.lastBriefKey = e.key ?? null;
      break;
    case 'stop_block':
      if (!s.stopBlockedTurns.includes(s.turn)) s.stopBlockedTurns.push(s.turn);
      if (s.stopBlockedTurns.length > 20) s.stopBlockedTurns.shift();
      break;
    case 'note':
      s.notes.push(e.key);
      if (s.notes.length > 20) s.notes.shift();
      break;
    default:
      break;
  }
  return s;
}

export function fold(events, params) {
  return (events || []).reduce(ingest, initialState(params));
}
