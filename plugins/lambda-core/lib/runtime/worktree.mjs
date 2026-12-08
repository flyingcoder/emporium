// Worktree snapshot: a content hash of every path that differs from HEAD (tracked or untracked).
// It catches edits made through Bash (sed -i, redirects) that no Edit/Write hook sees, and it is
// independent of the git index, so `git add` does not change it.
// Uses exactly one git process: process spawns dominate hook latency.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const MAX_FILES = 2000;
const MAX_BYTES = 2 * 1024 * 1024;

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

/** Returns a 16-hex snapshot id, or null when cwd is not a git worktree (or git fails). */
export function snapshot(cwd) {
  try {
    const root = findRepoRoot(cwd);
    if (!root) return null;
    const r = spawnSync('git', ['status', '--porcelain=v1', '-z', '-uall', '--no-renames'], {
      cwd: root, encoding: 'utf8', timeout: 3000, maxBuffer: 32 * 1024 * 1024,
    });
    if (r.status !== 0) return null;
    // Entries are "XY <path>" (paths relative to the repo root); XY is ignored so staging is invisible.
    const paths = [...new Set(r.stdout.split('\0').filter((e) => e.length > 3).map((e) => e.slice(3)))]
      .sort()
      .slice(0, MAX_FILES);
    const h = createHash('sha256');
    for (const p of paths) {
      h.update(p + '\0');
      try {
        const st = statSync(join(root, p));
        if (st.isDirectory()) h.update('<dir>');
        else if (st.size > MAX_BYTES) h.update(`size:${st.size}:${st.mtimeMs}`);
        else h.update(readFileSync(join(root, p)));
      } catch {
        h.update('<deleted>');
      }
      h.update('\0');
    }
    return h.digest('hex').slice(0, 16);
  } catch {
    return null;
  }
}
