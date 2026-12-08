// Typed runtime failures (SPEC §6.4). The failure policy distinguishes these kinds; records never
// include hook payloads, commands or file contents, only the kind and a short, redacted message.
import { homedir } from 'node:os';

export const ERROR_KINDS = [
  'invalid-input', // the hook payload is missing, unparseable, or lacks mandatory fields
  'invalid-config', // .lambda-core.json is unparseable or has invalid values
  'corrupt-state', // the session event log or cache cannot be interpreted
  'storage-unavailable', // the store cannot be read or written
  'parser-error', // command / report analysis threw
  'snapshot-failure', // the worktree snapshot threw (incomplete snapshots are NOT errors)
  'internal', // anything else
];

export class LambdaCoreError extends Error {
  constructor(kind, message, cause) {
    super(message);
    this.kind = ERROR_KINDS.includes(kind) ? kind : 'internal';
    if (cause) this.cause = cause;
  }
}

export function errorKind(e) {
  if (e instanceof LambdaCoreError) return e.kind;
  if (e && typeof e === 'object' && ['EACCES', 'EPERM', 'ENOSPC', 'EROFS', 'EISDIR', 'ENOTDIR', 'EMFILE', 'EDQUOT'].includes(e.code)) return 'storage-unavailable';
  return 'internal';
}

const SECRETISH = /\b(?:[A-Za-z0-9_]*(?:token|secret|password|passwd|apikey|api_key|authorization)[A-Za-z0-9_]*)\s*[=:]\s*\S+/gi;

/** A short message safe to log: no home path, no secret-looking assignments, bounded length. */
export function safeMessage(e) {
  let m = String(e && e.message ? e.message : e).split('\n')[0];
  const h = homedir();
  if (h) m = m.split(h).join('~');
  m = m.replace(SECRETISH, '[redacted]');
  return m.slice(0, 300);
}

/** Wrap a function so any throw becomes a LambdaCoreError of `kind` (unless already typed). */
export function typed(kind, fn) {
  try {
    return fn();
  } catch (e) {
    if (e instanceof LambdaCoreError) throw e;
    throw new LambdaCoreError(kind, safeMessage(e), e);
  }
}
