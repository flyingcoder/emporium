// Session store (SPEC §5.3–5.4): an append-only event log per session, a derived-state cache, and
// the attestation log. Lives outside the repository.
//
// Concurrency model (hooks for parallel tool calls run as concurrent processes):
// - Each hook invocation appends ALL of its events with ONE write(2) on an O_APPEND descriptor.
//   On local POSIX filesystems an O_APPEND write is positioned atomically at end-of-file, so
//   concurrent invocations cannot overwrite each other's records.
// - Every event carries a unique `eid`. The cache is valid only if the event at its boundary has
//   the same eid, so interleaved appends from other processes force a re-fold instead of being lost.
// - Duplicate deliveries of the same tool call are dropped by the kernel (tool_use_id dedupe).
// - Unparseable lines (torn or corrupted writes) are skipped AND counted; the gate is told.
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync, writeSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fold, ingest, initialState } from '../kernel/state.mjs';
import { LambdaCoreError, safeMessage } from './errors.mjs';

const CACHE_VERSION = 2;

export function home(env = process.env) {
  return resolve(env.LAMBDA_CORE_HOME || join(homedir(), '.cache', 'lambda-core'));
}

const safeId = (id) => String(id || 'unknown').replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 128);

export function sessionPaths(sessionId, env) {
  const dir = join(home(env), 'sessions');
  const id = safeId(sessionId);
  return { dir, events: join(dir, `${id}.events.jsonl`), cache: join(dir, `${id}.state.json`) };
}

export const VALID_TYPES = new Set([
  'session_start', 'prompt', 'pre_edit', 'pre_command', 'edit', 'command', 'commit_attempt', 'commit_done',
  'head', 'head_moved', 'turn_end', 'review', 'brief', 'stop_block', 'note', 'error',
]);

/** Read a session's events. Returns { events, malformed } — malformed counts skipped lines. */
export function readEventsChecked(sessionId, env) {
  const { events } = sessionPaths(sessionId, env);
  if (!existsSync(events)) return { events: [], malformed: 0 };
  let text;
  try {
    text = readFileSync(events, 'utf8');
  } catch (e) {
    throw new LambdaCoreError('storage-unavailable', `cannot read event log: ${safeMessage(e)}`, e);
  }
  const out = [];
  let malformed = 0;
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try {
      const e = JSON.parse(line);
      if (e && typeof e === 'object' && !Array.isArray(e) && VALID_TYPES.has(e.t)) out.push(e);
      else malformed++;
    } catch {
      malformed++;
    }
  }
  return { events: out, malformed };
}

export function readEvents(sessionId, env) {
  return readEventsChecked(sessionId, env).events;
}

let counter = 0;
const nonce = randomBytes(4).toString('hex');
const newEid = () => `${process.pid.toString(36)}-${nonce}-${Date.now().toString(36)}-${(counter++).toString(36)}`;

/** Stamp events with eid + ts (mutates and returns them, so the cache can reference the eids). */
export function stamp(events) {
  const ts = new Date().toISOString();
  for (const e of events) {
    if (!e.eid) e.eid = newEid();
    if (!e.ts) e.ts = ts;
  }
  return events;
}

export function appendEvents(sessionId, events, env) {
  if (!events.length) return;
  const { dir, events: file } = sessionPaths(sessionId, env);
  stamp(events);
  const data = Buffer.from(events.map((e) => JSON.stringify(e)).join('\n') + '\n');
  try {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const fd = openSync(file, 'a', 0o600);
    try {
      let off = 0;
      // A single write is the normal case; loop only for short writes.
      while (off < data.length) off += writeSync(fd, data, off, data.length - off);
    } finally {
      closeSync(fd);
    }
  } catch (e) {
    throw new LambdaCoreError('storage-unavailable', `cannot append events: ${safeMessage(e)}`, e);
  }
}

/**
 * Fold the session's events, reusing a cached prefix fold when it is still valid.
 * Returns { state, events, integrity: { malformed, cache: 'hit'|'miss'|'invalid' } }.
 */
export function loadState(sessionId, params, env) {
  const { events, malformed } = readEventsChecked(sessionId, env);
  const { cache } = sessionPaths(sessionId, env);
  let state = null;
  let start = 0;
  let cacheStatus = 'miss';
  if (existsSync(cache)) {
    try {
      const c = JSON.parse(readFileSync(cache, 'utf8'));
      if (
        c && c.v === CACHE_VERSION && Number.isInteger(c.count) && c.count > 0 && c.count <= events.length &&
        c.paramsKey === JSON.stringify(params || {}) && c.malformed === malformed && c.lastEid && c.lastEid === events[c.count - 1].eid &&
        c.state && typeof c.state === 'object' && Number.isInteger(c.state.seq)
      ) {
        state = c.state;
        start = c.count;
        cacheStatus = 'hit';
      } else cacheStatus = 'invalid';
    } catch {
      cacheStatus = 'invalid'; // a corrupt cache is only a performance problem: re-fold from the log
    }
  }
  try {
    if (!state) return { state: fold(events, params), events, integrity: { malformed, cache: cacheStatus } };
    for (let i = start; i < events.length; i++) state = ingest(state, events[i]);
  } catch (e) {
    throw new LambdaCoreError('corrupt-state', `cannot fold event log: ${safeMessage(e)}`, e);
  }
  return { state, events, integrity: { malformed, cache: cacheStatus } };
}

/** Cache the fold of the first `count` events; `lastEvent` is the event at position count-1. */
export function saveCache(sessionId, params, state, count, lastEvent, env, malformed = 0) {
  const { dir, cache } = sessionPaths(sessionId, env);
  if (!count || !lastEvent || !lastEvent.eid) return;
  try {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const tmp = `${cache}.${process.pid}.${randomBytes(3).toString('hex')}.tmp`;
    writeFileSync(tmp, JSON.stringify({ v: CACHE_VERSION, count, lastEid: lastEvent.eid, malformed, paramsKey: JSON.stringify(params || {}), state }), { mode: 0o600 });
    renameSync(tmp, cache);
  } catch {
    /* cache is optional */
  }
}

/** Append one attestation record. Returns false if it could not be written. */
export function attest(record, env) {
  try {
    mkdirSync(home(env), { recursive: true, mode: 0o700 });
    appendFileSync(join(home(env), 'log.jsonl'), JSON.stringify({ ts: new Date().toISOString(), ...record }) + '\n', { mode: 0o600 });
    return true;
  } catch {
    return false;
  }
}

const cwdKey = (cwd) => createHash('sha256').update(resolve(cwd || '.')).digest('hex').slice(0, 16);

export function rememberLatest(cwd, sessionId, env) {
  try {
    const dir = join(home(env), 'latest');
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    writeFileSync(join(dir, cwdKey(cwd)), String(sessionId), { mode: 0o600 });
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
