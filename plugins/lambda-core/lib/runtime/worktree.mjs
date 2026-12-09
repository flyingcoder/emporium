// Worktree snapshot (SPEC §4.4.3): an identity for "the content Lambda Core would verify".
//
//   id = sha256( HEAD commit, and for every path that differs from HEAD — tracked, staged,
//                untracked, deleted — its path, type, executable bit and FULL content hash )
//
// - It catches edits made through Bash (sed -i, redirects, scripts) that no Edit hook sees.
// - It is independent of the git index: `git add` does not change it.
// - Every file is hashed by content. There is no size/mtime shortcut; a file beyond the byte budget
//   makes the snapshot INCOMPLETE instead.
// - A snapshot is evidence only when `complete` is true. Incomplete snapshots carry `id: null` and
//   a `reason`; they are never silently treated as complete.
// - Not covered: files git ignores (.gitignore, info/exclude, global excludes), and content inside
//   nested repositories or modified submodules (these make the snapshot incomplete).
//
// Uses one git process: process spawns dominate hook latency.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { accessSync, closeSync, constants, existsSync, lstatSync, openSync, readFileSync, readlinkSync, readSync, statSync } from 'node:fs';
import { delimiter, dirname, isAbsolute, join, resolve } from 'node:path';
import { DEFAULT_SNAPSHOT } from './config.mjs';

export function findRepoRoot(cwd) {
  let dir = resolve(cwd || '.');
  for (let i = 0; i < 64; i++) {
    if (existsSync(join(dir, '.git'))) return dir;
    const up = dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
  return null;
}

const CHUNK = 1024 * 1024;

let gitPath;
/**
 * Absolute path of `git` from PATH, resolved once per process. Spawning by bare name made the
 * child-process launcher search PATH itself, which measured ~300 ms per spawn on a 73-entry PATH
 * (macOS, node 26); a stat-based lookup costs well under 1 ms. Falls back to the bare name.
 */
export function gitBinary(env = process.env) {
  if (gitPath !== undefined) return gitPath;
  gitPath = 'git';
  for (const dir of String(env.PATH || '').split(delimiter)) {
    if (!dir || !isAbsolute(dir)) continue;
    const cand = join(dir, process.platform === 'win32' ? 'git.exe' : 'git');
    try {
      accessSync(cand, constants.X_OK);
      if (statSync(cand).isFile()) {
        gitPath = cand;
        break;
      }
    } catch {
      /* next */
    }
  }
  return gitPath;
}

function hashFile(abs, budget) {
  const h = createHash('sha256');
  const fd = openSync(abs, 'r');
  const buf = Buffer.allocUnsafe(CHUNK);
  let total = 0;
  try {
    for (;;) {
      const n = readSync(fd, buf, 0, CHUNK, null);
      if (n === 0) break;
      total += n;
      if (total > budget.left) return { over: true };
      h.update(buf.subarray(0, n));
    }
  } finally {
    closeSync(fd);
  }
  budget.left -= total;
  return { hash: h.digest('hex'), bytes: total };
}

const incomplete = (reason, extra = {}) => ({ id: null, complete: false, reason, ...extra });

/**
 * Snapshot the worktree at `cwd`.
 * Returns { id, complete, reason, root, head, paths, bytes, changed: [repo-relative paths] }.
 *   reason ∈ not-a-git-repo | git-unavailable | git-timeout | git-failed | git-output-too-large |
 *            path-limit | byte-limit | unreadable | nested-repository | submodule-modified |
 *            special-file | snapshot-error
 */
export function snapshot(cwd, opts = {}) {
  const limits = { ...DEFAULT_SNAPSHOT, ...opts };
  let root;
  try {
    root = findRepoRoot(cwd);
  } catch (e) {
    return incomplete('snapshot-error', { detail: String(e.code || e.message).slice(0, 80) });
  }
  if (!root) return incomplete('not-a-git-repo');
  let r;
  try {
    r = spawnSync(gitBinary(), ['status', '--porcelain=v2', '-z', '--branch', '--untracked-files=all', '--no-renames', '--ignore-submodules=none'], {
      cwd: root, encoding: 'buffer', timeout: limits.timeoutMs, maxBuffer: 64 * 1024 * 1024, windowsHide: true,
    });
  } catch (e) {
    return incomplete('git-failed', { root, detail: String(e.code || '').slice(0, 40) });
  }
  if (r.error) {
    const code = r.error.code;
    return incomplete(code === 'ENOENT' ? 'git-unavailable' : code === 'ETIMEDOUT' ? 'git-timeout' : code === 'ENOBUFS' ? 'git-output-too-large' : 'git-failed', { root });
  }
  if (r.status !== 0) return incomplete('git-failed', { root });

  // Porcelain v2 with -z. Paths are bytes; we keep them as latin1 strings so that any byte sequence
  // round-trips to the filesystem unchanged (unusual and non-UTF-8 filenames are handled).
  const fields = r.stdout.toString('latin1').split('\0');
  let head = null;
  const entries = new Map(); // path -> { kind, sub }
  for (let i = 0; i < fields.length; i++) {
    const f = fields[i];
    if (!f) continue;
    if (f.startsWith('# branch.oid ')) head = f.slice(13);
    else if (f.startsWith('# ')) continue;
    else if (f.startsWith('1 ')) {
      const parts = f.split(' ');
      entries.set(parts.slice(8).join(' '), { sub: parts[2] });
    } else if (f.startsWith('2 ')) {
      const parts = f.split(' ');
      entries.set(parts.slice(9).join(' '), { sub: parts[2] });
      const orig = fields[++i];
      if (orig) entries.set(orig, { sub: parts[2] });
    } else if (f.startsWith('u ')) {
      const parts = f.split(' ');
      entries.set(parts.slice(10).join(' '), { sub: parts[2], unmerged: true });
    } else if (f.startsWith('? ')) entries.set(f.slice(2), { sub: 'N...', untracked: true });
  }

  const paths = [...entries.keys()].sort();
  if (paths.length > limits.maxPaths) return incomplete('path-limit', { root, head, paths: paths.length, limit: limits.maxPaths });

  const h = createHash('sha256');
  h.update(`head:${head}\0`);
  const budget = { left: limits.maxBytes };
  let bytes = 0;
  for (const p of paths) {
    const meta = entries.get(p);
    // Root is UTF-8 text; the git path is raw bytes (kept as latin1): join them as bytes.
    const fsPath = Buffer.concat([Buffer.from(`${root}/`, 'utf8'), Buffer.from(p, 'latin1')]);
    h.update(`${p}\0${meta.unmerged ? 'U' : ''}`);
    if (meta.sub && meta.sub.startsWith('S')) {
      // Submodule: commit change is visible through `sub`; modified/untracked content is not.
      if (meta.sub[2] !== '.' || meta.sub[3] !== '.') return incomplete('submodule-modified', { root, head, path: p });
      h.update(`<submodule:${meta.sub}>\0`);
      continue;
    }
    let st;
    try {
      st = lstatSync(fsPath);
    } catch (e) {
      if (e.code === 'ENOENT' || e.code === 'ENOTDIR') {
        h.update('<deleted>\0');
        continue;
      }
      return incomplete('unreadable', { root, head, path: p, code: e.code });
    }
    if (st.isSymbolicLink()) {
      // Never follow links: identity is the link target text.
      h.update(`<link>${readlinkSync(fsPath).toString('latin1')}\0`);
      continue;
    }
    if (st.isDirectory()) {
      // An untracked directory entry here is a nested repository git does not descend into.
      return incomplete('nested-repository', { root, head, path: p });
    }
    if (!st.isFile()) return incomplete('special-file', { root, head, path: p });
    let fh;
    try {
      fh = hashFile(fsPath, budget);
    } catch (e) {
      return incomplete('unreadable', { root, head, path: p, code: e.code });
    }
    if (fh.over) return incomplete('byte-limit', { root, head, path: p, limit: limits.maxBytes });
    bytes += fh.bytes;
    h.update(`${st.mode & 0o111 ? 'x' : '-'}${fh.hash}\0`);
  }
  return {
    id: h.digest('hex').slice(0, 16),
    complete: true,
    reason: null,
    root,
    head,
    paths: paths.length,
    bytes,
    changed: paths.slice(0, 500).map((p) => Buffer.from(p, 'latin1').toString('utf8')),
  };
}

/** Compact form for the kernel: { id, complete, reason }. */
export const treeOf = (snap) => (snap ? { id: snap.id, complete: snap.complete, reason: snap.reason } : { id: null, complete: false, reason: 'unavailable' });

/**
 * Current HEAD commit id read from the filesystem (no process). Best effort; null when unknown.
 * Used only to DETECT commits that happened without an observed, gated git command.
 */
export function readHead(cwd) {
  try {
    const root = findRepoRoot(cwd);
    if (!root) return null;
    let gitDir = join(root, '.git');
    if (statSync(gitDir).isFile()) {
      const m = readFileSync(gitDir, 'utf8').match(/^gitdir:\s*(.+)\s*$/m);
      if (!m) return null;
      gitDir = resolve(root, m[1]);
    }
    let common = gitDir;
    try {
      common = resolve(gitDir, readFileSync(join(gitDir, 'commondir'), 'utf8').trim());
    } catch {
      /* not a linked worktree */
    }
    const headText = readFileSync(join(gitDir, 'HEAD'), 'utf8').trim();
    const ref = headText.match(/^ref:\s*(.+)$/);
    if (!ref) return /^[0-9a-f]{40,64}$/.test(headText) ? headText : null;
    for (const dir of [gitDir, common]) {
      try {
        return readFileSync(join(dir, ref[1]), 'utf8').trim();
      } catch {
        /* try packed-refs */
      }
    }
    const packed = readFileSync(join(common, 'packed-refs'), 'utf8');
    const line = packed.split('\n').find((l) => l.endsWith(` ${ref[1]}`));
    return line ? line.split(' ')[0] : 'unborn';
  } catch {
    return null;
  }
}
