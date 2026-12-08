// Session store: an append-only event log per session, plus a derived-state cache and the
// attestation log (SPEC §5.3–5.4). Lives outside the repository.
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fold, ingest, initialState } from '../kernel/state.mjs';

export function home(env = process.env) {
  return resolve(env.LAMBDA_CORE_HOME || join(homedir(), '.cache', 'lambda-core'));
}

const safeId = (id) => String(id || 'unknown').replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 128);

export function sessionPaths(sessionId, env) {
  const dir = join(home(env), 'sessions');
  const id = safeId(sessionId);
  return { dir, events: join(dir, `${id}.events.jsonl`), cache: join(dir, `${id}.state.json`) };
}

const VALID_TYPES = new Set([
  'session_start', 'prompt', 'pre_edit', 'edit', 'command', 'commit_attempt', 'commit_done',
  'turn_end', 'review', 'brief', 'stop_block', 'note',
]);

export function readEvents(sessionId, env) {
  const { events } = sessionPaths(sessionId, env);
  if (!existsSync(events)) return [];
  const out = [];
  for (const line of readFileSync(events, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try {
      const e = JSON.parse(line);
      if (e && typeof e === 'object' && VALID_TYPES.has(e.t)) out.push(e);
    } catch {
      /* skip corrupt line (schema-validated load) */
    }
  }
  return out;
}

export function appendEvents(sessionId, events, env) {
  if (!events.length) return;
  const { dir, events: file } = sessionPaths(sessionId, env);
  mkdirSync(dir, { recursive: true });
  const ts = new Date().toISOString();
  appendFileSync(file, events.map((e) => JSON.stringify({ ...e, ts })).join('\n') + '\n');
}

/** Fold the session's events, reusing a cached prefix fold when it is still valid. */
export function loadState(sessionId, params, env) {
  const events = readEvents(sessionId, env);
  const { cache } = sessionPaths(sessionId, env);
  let state = null;
  let start = 0;
  try {
    const c = JSON.parse(readFileSync(cache, 'utf8'));
    // The cache is valid only if the event at its boundary is the one it was computed with
    // (concurrent hooks can interleave appends; then we fall back to a full fold).
    if (
      c && Number.isInteger(c.count) && c.count > 0 && c.count <= events.length &&
      c.paramsKey === JSON.stringify(params || {}) && c.lastSig === sig(events[c.count - 1])
    ) {
      state = c.state;
      start = c.count;
    }
  } catch {
    /* no cache */
  }
  if (!state) return { state: fold(events, params), events };
  for (let i = start; i < events.length; i++) state = ingest(state, events[i]);
  return { state, events };
}

function sig(e) {
  if (!e) return null;
  const { ts, ...rest } = e;
  return JSON.stringify(rest);
}

/** Cache the fold of the first `count` events; `lastEvent` is the event at position count-1. */
export function saveCache(sessionId, params, state, count, lastEvent, env) {
  const { dir, cache } = sessionPaths(sessionId, env);
  if (!count || !lastEvent) return;
  try {
    mkdirSync(dir, { recursive: true });
    const tmp = `${cache}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify({ count, lastSig: sig(JSON.parse(JSON.stringify(lastEvent))), paramsKey: JSON.stringify(params || {}), state }));
    renameSync(tmp, cache);
  } catch {
    /* cache is optional */
  }
}

export function attest(record, env) {
  try {
    mkdirSync(home(env), { recursive: true });
    appendFileSync(join(home(env), 'log.jsonl'), JSON.stringify({ ts: new Date().toISOString(), ...record }) + '\n');
  } catch {
    /* never fail the host because logging failed */
  }
}

const cwdKey = (cwd) => createHash('sha256').update(resolve(cwd || '.')).digest('hex').slice(0, 16);

export function rememberLatest(cwd, sessionId, env) {
  try {
    const dir = join(home(env), 'latest');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, cwdKey(cwd)), String(sessionId));
  } catch {
    /* optional */
  }
}

export function latestSession(cwd, env) {
  try {
    return readFileSync(join(home(env), 'latest', cwdKey(cwd)), 'utf8').trim() || null;
  } catch {
    return null;
  }
}

export { initialState };
