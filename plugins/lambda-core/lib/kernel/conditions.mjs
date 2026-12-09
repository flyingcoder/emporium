// Conditions: deterministic predicates over the folded state (SPEC §4.2).
// ctx.tree is the current worktree snapshot: { id, complete, reason } (or a bare id), or undefined.

import { treeId } from './evidence.mjs';

export const PRECEDENCE = ['Looping', 'Conflicting', 'Unverified', 'Uncertain'];

function loopingDetails(s) {
  const d = [];
  const f = s.lastActive && s.failures[s.lastActive];
  if (f && f.count >= s.params.nRepeat) d.push({ kind: 'repeat', command: s.lastActive, count: f.count });
  for (const [path, file] of Object.entries(s.files)) {
    if (file.revert) d.push({ kind: 'revert', path });
    if (file.editsSinceVerify >= s.params.nChurn) d.push({ kind: 'churn', path, edits: file.editsSinceVerify });
  }
  return d;
}

export function isStale(s, ctx = {}) {
  if (s.editsTotal === 0 && !s.lastVerify) return false; // nothing changed yet
  if (!s.lastVerify) return s.editsTotal > 0;
  if (s.lastEditSeq > s.lastVerify.seq) return true;
  const cur = treeId(ctx.tree);
  if (cur && s.lastVerify.tree && cur !== s.lastVerify.tree) return true;
  return false;
}

export function isResolved(s, ctx = {}) {
  if (s.resolvedSeq < 0 || s.lastEditSeq > s.resolvedSeq) return false;
  const cur = treeId(ctx.tree);
  if (cur && s.resolvedTree && cur !== s.resolvedTree) return false;
  return true;
}

/** Returns the conditions that hold, ordered by precedence: [{ id, details }]. */
export function conditions(s, ctx = {}) {
  const out = [];
  const loop = loopingDetails(s);
  if (loop.length) out.push({ id: 'Looping', details: loop });
  const conflicts = Object.keys(s.conflicts);
  if (conflicts.length) out.push({ id: 'Conflicting', details: conflicts.map((command) => ({ kind: 'flip', command })) });
  if (isStale(s, ctx)) out.push({ id: 'Unverified', details: [{ kind: s.lastVerify ? 'stale' : 'never' }] });
  const r = s.lastReport;
  if (r && (r.open.length || r.cannotVerify)) {
    out.push({ id: 'Uncertain', details: [{ kind: 'self-reported', open: r.open, cannotVerify: r.cannotVerify }] });
  }
  return out;
}

/** The single label shown to people: highest-precedence condition, else Resolved, else Open. */
export function primaryLabel(s, ctx = {}) {
  const c = conditions(s, ctx);
  if (c.length) return c[0].id;
  return isResolved(s, ctx) ? 'Resolved' : 'Open';
}
