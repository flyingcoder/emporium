// Lambda Core state is a deterministic fold over the session's event log (SPEC §4.1).
// ingest() never reads the clock, the filesystem or the network.

import { analyzeCommand, commandKey, gitSubcommand, isTestFile, isVerificationConfig } from './classify.mjs';
import { assessReview, assessRun, execOf, outcomeOf, relateProbe, testFileRelated } from './evidence.mjs';
import { extractRefs } from './refs.mjs';
import { mergeParams, VERIFY_CLASSES } from './params.mjs';

const VERIFYISH = new Set(VERIFY_CLASSES);
const ACTIVE = new Set([...VERIFY_CLASSES, 'probe']);
const DEDUPE_MAX = 4000;
const AGENT_CMDS_MAX = 100;

export function initialState(params = {}) {
  return {
    params: mergeParams(params),
    seq: 0,
    turn: 0,
    level: null,
    failurePolicy: null,
    cwd: null,
    taskStartSeq: 0,
    lastEditSeq: -1,
    editsTotal: 0,
    worktreeChanges: 0, // changes seen only through the snapshot (Bash edits, external tools)
    lastTree: null, // last complete snapshot id observed
    lastVerify: null, // last VALID verification of a configured class: { seq, tree, collected, cmd, cls }
    verifyRuns: {}, // cls -> last run of that class: { seq, cmd, status, reason, tree, treeReason, collected, agent }
    firstFailInTaskSeq: null,
    lastProbe: null, // last VALIDATED probe: { seq, cmd, related, kind, agent }
    lastProbeCandidate: null, // last probe that did not validate: { seq, cmd, reason }
    testFiles: {}, // path -> { created, modifiedExisting, seq, refs, config }
    changed: {}, // path -> { seq, test } changed in this task (edits + snapshot change lists)
    files: {}, // path -> { seen: [hash], last, editsSinceVerify, revert }
    failures: {},
    lastActive: null,
    outcomes: {},
    conflicts: {},
    lastReview: null, // { seq, verdict: pass|fail|none|rejected, agent, reasons }
    lastReport: null,
    lastReportSeq: -1,
    lastClaim: null,
    resolvedSeq: -1,
    resolvedTree: null,
    lastBriefKey: null,
    stopBlockedTurns: [],
    notes: [],
    pendingEdits: {},
    pendingCmds: {}, // tool_use_id -> { tree, treeReason, seq }
    pendingCommitTree: undefined,
    agents: {}, // agent_id -> { cmds: [...] }
    agentCommands: {}, // agent_id -> count (kept for compatibility)
    commandLog: [],
    seen: [], // dedupe keys of id-carrying events, bounded
    lastHead: null, // last HEAD commit id observed by the adapter
    headMoves: [], // HEAD changes not explained by an observed gated commit
    errors: [], // recorded evaluation failures (kind only)
  };
}

function startNewTaskIfResolved(s) {
  if (s.resolvedSeq > s.taskStartSeq && s.resolvedSeq >= s.lastEditSeq) {
    s.taskStartSeq = s.seq;
    s.testFiles = {};
    s.changed = {};
    s.firstFailInTaskSeq = null;
    for (const f of Object.values(s.files)) {
      f.seen = f.last ? [f.last] : [];
      f.revert = false;
    }
  }
}

/** A change observed only through the worktree snapshot. `at` may be fractional (before this event). */
function markChange(s, at) {
  startNewTaskIfResolved(s);
  if (at > s.lastEditSeq) s.lastEditSeq = at;
  s.editsTotal += 1;
  s.worktreeChanges += 1;
}

function observeChanged(s, paths) {
  if (!Array.isArray(paths)) return;
  for (const p of paths.slice(0, 500)) {
    if (!s.changed[p]) s.changed[p] = { seq: s.seq, test: isTestFile(p, s.params.testFiles) };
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
  const isTest = e.test ?? isTestFile(e.path, s.params.testFiles);
  s.changed[e.path] = { seq: s.seq, test: !!isTest };
  const isConfig = isVerificationConfig(e.path);
  if (isTest || isConfig) {
    const tf = (s.testFiles[e.path] ||= { created: false, modifiedExisting: false, seq: s.seq, refs: [], config: isConfig && !isTest });
    if (existed) tf.modifiedExisting = true;
    else tf.created = true;
    tf.seq = s.seq;
    if (Array.isArray(e.refs)) tf.refs = e.refs.slice(0, 500);
  }
}

function referencedTaskTest(s, text) {
  return Object.entries(s.testFiles).find(([p, tf]) => {
    if (tf.config) return false;
    const base = p.split('/').pop();
    return text.includes(p) || (base && text.includes(base));
  });
}

const compiledTargeted = new Map();
function targetedPatterns(s) {
  const list = (s.params.patterns && s.params.patterns.targetedProbe) || [];
  const key = JSON.stringify(list);
  if (!compiledTargeted.has(key)) {
    compiledTargeted.set(
      key,
      (Array.isArray(list) ? list : [])
        .map((p) => {
          try {
            return new RegExp(p);
          } catch {
            return null;
          }
        })
        .filter(Boolean),
    );
  }
  return compiledTargeted.get(key);
}

function onCommand(s, e) {
  const key = commandKey(e.cmd);
  const a = analyzeCommand(e.cmd, s.params.patterns);
  const cls = e.cls || a.cls;
  let checks = a.checks;
  if (e.cls && ACTIVE.has(e.cls) && !checks.some((c) => c.cls === e.cls)) checks = [{ cls: e.cls, text: key, attributable: a.attributable }];
  const exec = execOf(e);
  const verification = s.params.verification;

  // Snapshots before/after the run. A change before it is an implicit edit; a change during it
  // means the run did not observe a stable worktree, so it cannot be evidence.
  const pre = e.id ? s.pendingCmds[e.id] : undefined;
  if (e.id) delete s.pendingCmds[e.id];
  const treeBefore = e.treeBefore !== undefined ? e.treeBefore : pre ? pre.tree : undefined;
  if (treeBefore && s.lastTree && treeBefore !== s.lastTree) markChange(s, s.seq - 0.5);
  if (treeBefore === undefined && e.tree && s.lastTree && e.tree !== s.lastTree) markChange(s, s.seq - 0.5);
  const changedDuring = !!(treeBefore && e.tree && treeBefore !== e.tree);
  observeChanged(s, e.changed);

  const blockers = [];
  const hard = a.reasons.filter((r) => r !== 'command-substitution' && r !== 'process-substitution');
  if (!a.certain) blockers.push(`uncertain-shell:${hard.join(',') || 'unknown'}`);
  if (e.shell && e.shell !== 'bash') blockers.push(`unparsed-shell:${e.shell}`);
  if (e.background) blockers.push('background');
  if (e.interrupted) blockers.push('interrupted');
  if (changedDuring) blockers.push('worktree-changed-during-run');
  if (e.id && e.tree !== undefined && !pre && e.treeBefore === undefined) blockers.push('no-pre-snapshot');
  // An incomplete pre-snapshot is not a blocker here: the run is recorded without a tree, and the
  // gate reports SNAPSHOT_INCOMPLETE (user-resolvable) or, if snapshots are optional, a warning.
  const preIncomplete = !!(pre && pre.tree === null);

  const hidden = e.background || e.interrupted || (e.shell && e.shell !== 'bash');
  const outcome = hidden ? 'unknown' : outcomeOf(exec, a.attributable, e.summary && !e.summary.ambiguous ? e.summary : null);
  s.commandLog.push({ seq: s.seq, cmd: key, cls, outcome, exec, agent: e.agent || null });
  if (s.commandLog.length > 200) s.commandLog.shift();

  // Looping: repeated identical failures of the same command.
  if (ACTIVE.has(cls)) {
    s.lastActive = key;
    if (outcome === 'fail') {
      const prev = s.failures[key];
      s.failures[key] = prev && prev.fp === e.fp ? { fp: e.fp, count: prev.count + 1, seq: s.seq } : { fp: e.fp, count: 1, seq: s.seq };
    } else if (outcome === 'pass') {
      delete s.failures[key];
    }
  }

  // Conflicting: same check flips outcome with no edit (and no worktree change) in between.
  if (VERIFYISH.has(cls) && (outcome === 'pass' || outcome === 'fail')) {
    const prev = s.outcomes[key];
    if (prev) {
      const noEdit = prev.editSeq === s.lastEditSeq;
      const sameTree = !(prev.tree && e.tree) || prev.tree === e.tree;
      if (noEdit && sameTree) {
        if (prev.outcome !== outcome) s.conflicts[key] = { seq: s.seq };
        else delete s.conflicts[key];
      }
    }
    s.outcomes[key] = { outcome, seq: s.seq, editSeq: s.lastEditSeq, tree: e.tree ?? null };
  }

  // Verification runs: one per check class present in this call.
  let verifyValid = false;
  let verifyClass = false;
  let probeValid = false;
  let probeClass = false;
  for (const check of checks) {
    if (VERIFYISH.has(check.cls)) {
      verifyClass = true;
      const r = assessRun({ check, exec, blockers, summary: e.summary || null, summaryTrusted: a.summaryTrusted, criteria: verification.criteria });
      s.verifyRuns[check.cls] = {
        seq: s.seq, cmd: key, status: r.status, reason: r.reason, collected: r.collected ?? null,
        tree: preIncomplete ? null : e.tree ?? null, treeReason: preIncomplete ? pre.treeReason || 'pre-snapshot-incomplete' : e.treeReason ?? null, agent: e.agent || null,
      };
      const configured = verification.classes.includes(check.cls);
      if (configured && r.status === 'failed' && s.firstFailInTaskSeq === null) s.firstFailInTaskSeq = s.seq;
      if (r.status === 'valid' && configured) {
        verifyValid = true;
        s.lastVerify = { seq: s.seq, tree: preIncomplete ? null : e.tree ?? null, collected: r.collected ?? null, cmd: key, cls: check.cls };
        for (const f of Object.values(s.files)) {
          f.editsSinceVerify = 0;
          f.revert = false;
        }
      }
      // A valid targeted run of a test file written for this task that references the change.
      if (r.status === 'valid' && check.cls === 'test') {
        const hit = referencedTaskTest(s, check.text);
        if (hit && testFileRelated(s, hit[1])) {
          probeValid = true;
          s.lastProbe = { seq: s.seq, cmd: key, related: hit[0], kind: 'targeted-test', agent: e.agent || null };
        }
      }
    } else if (check.cls === 'probe') {
      probeClass = true;
      if (exec === 'failure' && check.attributable) {
        s.lastProbeCandidate = { seq: s.seq, cmd: key, reason: 'the probe failed' };
        continue;
      }
      if (blockers.length || !check.attributable || exec !== 'success') {
        s.lastProbeCandidate = { seq: s.seq, cmd: key, reason: blockers[0] || (!check.attributable ? 'its exit status is not attributable' : 'no exit status') };
        continue;
      }
      const rel = relateProbe(s, check.text, Array.isArray(e.scriptRefs) ? e.scriptRefs : [], targetedPatterns(s));
      if (rel.related) {
        probeValid = true;
        s.lastProbe = { seq: s.seq, cmd: key, related: rel.related, kind: 'probe', agent: e.agent || null };
      } else {
        s.lastProbeCandidate = { seq: s.seq, cmd: key, reason: rel.why };
      }
    }
  }

  if (changedDuring) markChange(s, s.seq);
  if (e.tree) s.lastTree = e.tree;

  if (e.agent) {
    s.agentCommands[e.agent] = (s.agentCommands[e.agent] || 0) + 1;
    const inspect = exec === 'success' && !hidden && a.commands.some((c) => c.exe === 'git' && ['diff', 'show', 'status', 'log'].includes(gitSubcommand(c.argv).sub));
    const ag = (s.agents[e.agent] ||= { cmds: [] });
    ag.cmds.push({ seq: s.seq, cmd: key, cls, exec, outcome, inspect, verifyClass, verifyValid, probeClass, probeValid, refs: extractRefs(e.cmd).slice(0, 50) });
    if (ag.cmds.length > AGENT_CMDS_MAX) ag.cmds.shift();
  }
}

function dedupeKey(e) {
  if (!e.id) return null;
  if (e.t === 'command' || e.t === 'edit' || e.t === 'pre_edit' || e.t === 'pre_command') return `${e.t}:${e.id}`;
  return null;
}

/** Apply one event. Returns a new state object (the input is not mutated). */
export function ingest(state, event) {
  const s = structuredClone(state);
  s.seq += 1;
  const e = event || {};
  const dk = dedupeKey(e);
  if (dk) {
    if (s.seen.includes(dk)) return s; // duplicate delivery (e.g. the plugin installed in two scopes)
    s.seen.push(dk);
    if (s.seen.length > DEDUPE_MAX) s.seen.shift();
  }
  switch (e.t) {
    case 'session_start':
      if (e.cwd) s.cwd = e.cwd;
      if (e.level) s.level = e.level;
      if (e.failurePolicy) s.failurePolicy = e.failurePolicy;
      if (e.params) s.params = mergeParams({ ...s.params, ...e.params });
      break;
    case 'prompt':
      s.turn += 1;
      break;
    case 'pre_edit':
      if (e.id) s.pendingEdits[e.id] = !!e.existed;
      break;
    case 'pre_command':
      if (e.id) {
        s.pendingCmds[e.id] = { tree: e.tree ?? null, treeReason: e.treeReason ?? null, seq: s.seq };
        const ids = Object.keys(s.pendingCmds);
        if (ids.length > 50) delete s.pendingCmds[ids[0]];
      }
      if (e.tree && s.lastTree && e.tree !== s.lastTree) markChange(s, s.seq);
      if (e.tree) s.lastTree = e.tree;
      break;
    case 'edit':
      onEdit(s, e);
      break;
    case 'command':
      onCommand(s, e);
      break;
    case 'commit_attempt':
      s.pendingCommitTree = e.tree ?? null;
      if (e.tree && s.lastTree && e.tree !== s.lastTree) markChange(s, s.seq);
      if (e.tree) s.lastTree = e.tree;
      break;
    case 'commit_done':
      // A commit moves HEAD, which changes the snapshot without changing content. Carry evidence
      // over iff it matched the tree right before the commit AND the command line ran nothing else
      // that could change content (the adapter sets `pure: false` otherwise).
      if (s.pendingCommitTree && e.treeAfter && e.pure !== false) {
        if (s.lastVerify && s.lastVerify.tree === s.pendingCommitTree) s.lastVerify.tree = e.treeAfter;
        for (const r of Object.values(s.verifyRuns)) if (r.tree === s.pendingCommitTree) r.tree = e.treeAfter;
        if (s.resolvedTree === s.pendingCommitTree) s.resolvedTree = e.treeAfter;
        if (s.lastTree === s.pendingCommitTree) s.lastTree = e.treeAfter;
      }
      s.pendingCommitTree = undefined;
      break;
    case 'head':
      s.lastHead = e.head ?? null;
      break;
    case 'head_moved':
      s.headMoves.push({ seq: s.seq, from: e.from ?? null, to: e.to ?? null, cmd: e.cmd ?? null });
      if (s.headMoves.length > 20) s.headMoves.shift();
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
          s.resolvedTree = (e.tree && typeof e.tree === 'object' ? e.tree.id : e.tree) ?? null;
        }
      }
      break;
    case 'review': {
      const r = assessReview(s, e);
      s.lastReview = { seq: s.seq, verdict: r.verdict, agent: e.agent ?? null, reasons: r.reasons, detail: r.detail ?? null };
      break;
    }
    case 'brief':
      s.lastBriefKey = e.key ?? null;
      break;
    case 'stop_block':
      if (!s.stopBlockedTurns.includes(s.turn)) s.stopBlockedTurns.push(s.turn);
      if (s.stopBlockedTurns.length > 20) s.stopBlockedTurns.shift();
      break;
    case 'error':
      s.errors.push({ seq: s.seq, kind: e.kind ?? 'internal' });
      if (s.errors.length > 20) s.errors.shift();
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
