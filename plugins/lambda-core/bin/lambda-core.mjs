#!/usr/bin/env node
// Lambda Core CLI.
//   lambda-core status [--session ID] [--cwd DIR]    current condition, gate verdict, missing evidence
//   lambda-core why    [--session ID] [--cwd DIR]    explain the most recent gate decision
//   lambda-core replay <events.jsonl> [--json]        fold a recorded event log deterministically
//   lambda-core check-chain "<A → B → C>" [--json]    check a reasoning chain (SPEC §5.6)
//   lambda-core build-style [--check]                 regenerate output-styles/lambda-core.md from the profile
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  KERNEL_VERSION, PROVENANCE, conditions, explain, fold, gate, primaryLabel,
} from '../lib/kernel/index.mjs';
import { loadConfig } from '../lib/runtime/config.mjs';
import { home, latestSession, loadState } from '../lib/runtime/store.mjs';
import { snapshot, treeOf } from '../lib/runtime/worktree.mjs';
import { STYLE_PATH, buildStyle, checkChain, renderCheck } from '../lib/flow/profile.mjs';

const [, , cmd = 'status', ...rest] = process.argv;
const opt = (name) => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 ? rest[i + 1] : undefined;
};
const usable = (v) => v && !/^\$\{.*\}$/.test(v);

function resolveSession(cwd) {
  const given = opt('session');
  if (usable(given)) return given;
  return latestSession(cwd);
}

function summary(s, ctx, cfg) {
  const label = primaryLabel(s, ctx);
  const conds = conditions(s, ctx);
  const commit = gate(s, 'commit', ctx);
  const lines = [
    `Lambda Core ${KERNEL_VERSION} · level: ${cfg.level}${cfg.file ? ` (${cfg.file})` : ' (default)'}`,
    `Condition: ${label}`,
  ];
  for (const c of conds) lines.push(`  - ${c.id}: ${JSON.stringify(c.details)}`);
  lines.push(`Turn ${s.turn} · ${s.editsTotal} edits · ${s.commandLog.length} commands observed`);
  lines.push(`Last passing verification: ${s.lastVerify ? `\`${s.lastVerify.cmd}\`` : 'none'}`);
  lines.push(`Last probe: ${s.lastProbe ? `\`${s.lastProbe.cmd}\` (targets ${s.lastProbe.related})` : 'none'}${s.lastProbeCandidate && (!s.lastProbe || s.lastProbeCandidate.seq > s.lastProbe.seq) ? ` · last candidate \`${s.lastProbeCandidate.cmd}\` not counted: ${s.lastProbeCandidate.reason}` : ''}`);
  for (const [cls, r] of Object.entries(s.verifyRuns || {})) lines.push(`  ${cls}: \`${r.cmd}\` → ${r.status}${r.reason ? ` (${r.reason})` : ''}`);
  if (ctx.tree && !ctx.tree.complete) lines.push(`Worktree snapshot: incomplete (${ctx.tree.reason})`);
  if (s.lastReview) lines.push(`Last review: ${s.lastReview.verdict}${s.lastReview.reasons && s.lastReview.reasons.length ? ` (${s.lastReview.reasons.join(', ')})` : ''}`);
  lines.push(`Commit gate now: ${commit.decision}`);
  for (let i = 0; i < commit.missing.length; i++) lines.push(`  - ${commit.missing[i].message} → ${commit.repairs[i]}`);
  lines.push(
    `Parameters: ${Object.entries(s.params)
      .map(([k, v]) => `${k}=${JSON.stringify(v)} (${PROVENANCE[k] || 'authored'})`)
      .join(', ')}`,
  );
  return lines.join('\n');
}

function lastDecision(sessionId) {
  const f = join(home(), 'log.jsonl');
  if (!existsSync(f)) return null;
  const lines = readFileSync(f, 'utf8').trim().split('\n').reverse();
  for (const l of lines) {
    try {
      const r = JSON.parse(l);
      if (r.session === sessionId && r.gate) return r;
    } catch {
      /* skip */
    }
  }
  return null;
}

const cwd = opt('cwd') && usable(opt('cwd')) ? opt('cwd') : process.cwd();

if (cmd === 'check-chain') {
  const input = rest.filter((a) => a !== '--json').join(' ');
  const res = checkChain(input);
  console.log(rest.includes('--json') ? JSON.stringify(res, null, 2) : renderCheck(res));
  process.exit(res.ok ? 0 : 1);
}

if (cmd === 'build-style') {
  const want = buildStyle();
  if (rest.includes('--check')) {
    const have = existsSync(STYLE_PATH) ? readFileSync(STYLE_PATH, 'utf8') : '';
    if (have !== want) {
      console.error('output-styles/lambda-core.md is out of date. Run: node bin/lambda-core.mjs build-style');
      process.exit(1);
    }
    console.log('output-styles/lambda-core.md is up to date.');
  } else {
    writeFileSync(STYLE_PATH, want);
    console.log(`wrote ${STYLE_PATH}`);
  }
  process.exit(0);
}

if (cmd === 'replay') {
  const file = rest.find((a) => !a.startsWith('--'));
  if (!file) {
    console.error('usage: lambda-core replay <events.jsonl> [--json]');
    process.exit(2);
  }
  const events = [];
  let malformed = 0;
  for (const l of readFileSync(file, 'utf8').split('\n').filter(Boolean)) {
    try {
      events.push(JSON.parse(l));
    } catch {
      malformed++;
    }
  }
  if (malformed) console.error(`warning: ${malformed} unreadable line(s) skipped`);
  const s = fold(events);
  const out = { label: primaryLabel(s), conditions: conditions(s), commitGate: gate(s, 'commit'), turn: s.turn };
  console.log(rest.includes('--json') ? JSON.stringify(out, null, 2) : summary(s, {}, { level: 'replay' }));
  process.exit(0);
}

const sessionId = resolveSession(cwd);
if (!sessionId) {
  console.log('Lambda Core: no recorded session for this directory yet.');
  process.exit(0);
}
const cfg = loadConfig(cwd);
const { state } = loadState(sessionId, cfg.params);
const ctx = { tree: treeOf(snapshot(cwd, cfg.snapshot)), failurePolicy: cfg.failurePolicy };

if (cmd === 'status') {
  console.log(summary(state, ctx, cfg));
} else if (cmd === 'why') {
  const d = lastDecision(sessionId);
  if (!d) console.log('Lambda Core: no gate decision recorded in this session yet.');
  else console.log(`Last gate decision (${d.gate}, turn ${d.turn}): ${d.decision}${d.missing?.length ? ` — missing: ${d.missing.join(', ')}` : ''}`);
  console.log(explain(gate(state, 'complete', { ...ctx, report: state.lastReport })));
} else {
  console.error(`unknown command: ${cmd}`);
  process.exit(2);
}
