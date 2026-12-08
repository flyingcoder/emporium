// Project configuration: `.lambda-core.json` at the project root, plus LAMBDA_CORE_LEVEL.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { LEVELS } from '../kernel/params.mjs';

export const DEFAULT_LEVEL = 'observe';

function findConfig(start) {
  let dir = start;
  for (let i = 0; i < 40 && dir; i++) {
    const f = join(dir, '.lambda-core.json');
    if (existsSync(f)) return f;
    if (existsSync(join(dir, '.git'))) return null;
    const up = dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
  return null;
}

/**
 * {
 *   "level": "off" | "observe" | "advise" | "enforce",
 *   "verification": ["test"],                  // classes that count as verification
 *   "patterns": { "test": ["^make e2e"], "probe": ["^\\./scripts/smoke"] },  // regex strings
 *   "testFiles": ["^e2e/"],                    // extra test-file path patterns
 *   "parameters": { "nRepeat": 3, "nChurn": 5 }
 * }
 */
export function loadConfig(cwd, env = process.env) {
  const file = cwd ? findConfig(cwd) : null;
  let raw = {};
  let error = null;
  if (file) {
    try {
      raw = JSON.parse(readFileSync(file, 'utf8'));
    } catch (e) {
      error = `invalid ${file}: ${e.message}`;
    }
  }
  let level = env.LAMBDA_CORE_LEVEL || raw.level || DEFAULT_LEVEL;
  if (!LEVELS.includes(level)) level = DEFAULT_LEVEL;
  const params = { ...(raw.parameters || {}) };
  if (Array.isArray(raw.verification)) params.verification = raw.verification;
  return {
    file,
    error,
    level,
    params,
    patterns: raw.patterns && typeof raw.patterns === 'object' ? raw.patterns : {},
    testFiles: Array.isArray(raw.testFiles) ? raw.testFiles : [],
  };
}

export const atLeast = (level, min) => LEVELS.indexOf(level) >= LEVELS.indexOf(min);
