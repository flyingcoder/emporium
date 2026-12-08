// Project configuration: `.lambda-core.json` at the project root, plus environment overrides.
// Invalid configuration is never silently accepted: every problem is returned in `errors`, and the
// adapter surfaces it to the user (SPEC §6.4).
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { LEVELS, VERIFY_CLASSES } from '../kernel/params.mjs';

export const DEFAULT_LEVEL = 'observe';
export const FAILURE_POLICIES = ['open', 'closed'];
export const DEFAULT_SNAPSHOT = Object.freeze({ maxPaths: 10000, maxBytes: 256 * 1024 * 1024, timeoutMs: 5000 });
const PATTERN_KEYS = ['test', 'typecheck', 'lint', 'build', 'probe', 'vcs', 'targetedProbe'];
const KNOWN_KEYS = new Set(['level', 'failurePolicy', 'verification', 'patterns', 'testFiles', 'parameters', 'snapshot', 'commitGate', '$schema']);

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

const validRegexList = (list, where, errors) =>
  (Array.isArray(list) ? list : []).filter((p) => {
    if (typeof p !== 'string') {
      errors.push(`${where}: pattern must be a string`);
      return false;
    }
    try {
      new RegExp(p);
      return true;
    } catch (e) {
      errors.push(`${where}: invalid regex ${JSON.stringify(p)} (${e.message})`);
      return false;
    }
  });

/**
 * {
 *   "level": "off" | "observe" | "advise" | "enforce",
 *   "failurePolicy": "open" | "closed",
 *   "verification": ["test"] | { "mode": "any"|"all", "classes": ["test","typecheck"],
 *                                "criteria": { "test": { "requireSummary": true, "minTests": 1 } } },
 *   "patterns": { "test": ["^make e2e"], "probe": ["^\\./scripts/smoke"], "targetedProbe": ["^\\./scripts/repro-"] },
 *   "testFiles": ["^e2e/"],
 *   "parameters": { "nRepeat": 3, "nChurn": 5 },
 *   "snapshot": { "required": true, "maxPaths": 10000, "maxBytes": 268435456, "timeoutMs": 5000 },
 *   "commitGate": { "ambiguous": "ask" | "deny" | "allow", "gated": ["commit", "push"] }
 * }
 * Environment: LAMBDA_CORE_LEVEL, LAMBDA_CORE_FAILURE_POLICY override the file.
 */
export function loadConfig(cwd, env = process.env) {
  const file = cwd ? findConfig(cwd) : null;
  const errors = [];
  let raw = {};
  let unreadable = false;
  if (file) {
    try {
      raw = JSON.parse(readFileSync(file, 'utf8'));
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        errors.push('top level must be a JSON object');
        raw = {};
        unreadable = true;
      }
    } catch (e) {
      errors.push(`unreadable: ${e.message.split('\n')[0]}`);
      unreadable = true;
    }
  }
  for (const k of Object.keys(raw)) if (!KNOWN_KEYS.has(k)) errors.push(`unknown key "${k}"`);

  let level = raw.level ?? DEFAULT_LEVEL;
  if (!LEVELS.includes(level)) {
    errors.push(`level must be one of ${LEVELS.join(', ')}`);
    level = DEFAULT_LEVEL;
  }
  if (env.LAMBDA_CORE_LEVEL) {
    if (LEVELS.includes(env.LAMBDA_CORE_LEVEL)) level = env.LAMBDA_CORE_LEVEL;
    else errors.push('LAMBDA_CORE_LEVEL is not a valid level');
  }
  let failurePolicy = raw.failurePolicy ?? 'open';
  if (!FAILURE_POLICIES.includes(failurePolicy)) {
    errors.push('failurePolicy must be "open" or "closed"');
    failurePolicy = 'closed'; // an explicit but invalid policy is treated as the stricter one
  }
  if (env.LAMBDA_CORE_FAILURE_POLICY) {
    if (FAILURE_POLICIES.includes(env.LAMBDA_CORE_FAILURE_POLICY)) failurePolicy = env.LAMBDA_CORE_FAILURE_POLICY;
    else errors.push('LAMBDA_CORE_FAILURE_POLICY is not a valid policy');
  }

  const params = {};
  const p = raw.parameters;
  if (p !== undefined) {
    if (!p || typeof p !== 'object') errors.push('parameters must be an object');
    else {
      for (const k of ['nRepeat', 'nChurn', 'nEscalate']) {
        if (p[k] === undefined) continue;
        if (Number.isInteger(p[k]) && p[k] >= 1) params[k] = p[k];
        else errors.push(`parameters.${k} must be a positive integer`);
      }
    }
  }
  if (raw.verification !== undefined) {
    const v = raw.verification;
    const classes = Array.isArray(v) ? v : v && Array.isArray(v.classes) ? v.classes : null;
    if (!classes) errors.push('verification must be an array of classes or { mode, classes, criteria }');
    else {
      const bad = classes.filter((c) => !VERIFY_CLASSES.includes(c));
      if (bad.length) errors.push(`verification: unknown classes ${bad.join(', ')} (allowed: ${VERIFY_CLASSES.join(', ')})`);
      if (!Array.isArray(v) && v.mode !== undefined && !['any', 'all'].includes(v.mode)) errors.push('verification.mode must be "any" or "all"');
      const t = !Array.isArray(v) && v.criteria && v.criteria.test;
      if (t && t.minTests !== undefined && !(Number.isInteger(t.minTests) && t.minTests >= 0)) errors.push('verification.criteria.test.minTests must be an integer >= 0');
      if (t && t.requireSummary !== undefined && typeof t.requireSummary !== 'boolean') errors.push('verification.criteria.test.requireSummary must be a boolean');
      params.verification = v;
    }
  }
  const patterns = {};
  if (raw.patterns !== undefined) {
    if (!raw.patterns || typeof raw.patterns !== 'object' || Array.isArray(raw.patterns)) errors.push('patterns must be an object');
    else {
      for (const [k, list] of Object.entries(raw.patterns)) {
        if (!PATTERN_KEYS.includes(k)) {
          errors.push(`patterns: unknown class "${k}"`);
          continue;
        }
        patterns[k] = validRegexList(list, `patterns.${k}`, errors);
      }
    }
  }
  params.patterns = patterns;
  params.testFiles = validRegexList(raw.testFiles, 'testFiles', errors);

  const snap = { ...DEFAULT_SNAPSHOT };
  if (raw.snapshot !== undefined) {
    const s = raw.snapshot;
    if (!s || typeof s !== 'object') errors.push('snapshot must be an object');
    else {
      for (const k of ['maxPaths', 'maxBytes', 'timeoutMs']) {
        if (s[k] === undefined) continue;
        if (Number.isInteger(s[k]) && s[k] > 0) snap[k] = s[k];
        else errors.push(`snapshot.${k} must be a positive integer`);
      }
      if (s.required !== undefined) {
        if (typeof s.required === 'boolean') params.snapshot = s.required ? 'required' : 'optional';
        else errors.push('snapshot.required must be a boolean');
      }
    }
  }
  if (raw.commitGate !== undefined) {
    const c = raw.commitGate;
    if (!c || typeof c !== 'object') errors.push('commitGate must be an object');
    else {
      if (c.ambiguous !== undefined) {
        if (['ask', 'deny', 'allow'].includes(c.ambiguous)) params.ambiguousCommit = c.ambiguous;
        else errors.push('commitGate.ambiguous must be "ask", "deny" or "allow"');
      }
      if (c.gated !== undefined) {
        if (Array.isArray(c.gated) && c.gated.length && c.gated.every((x) => typeof x === 'string' && /^[a-z][a-z-]*$/.test(x))) {
          params.gatedGit = [...new Set(['commit', 'push', ...c.gated])];
        } else errors.push('commitGate.gated must be a non-empty array of git subcommand names');
      }
    }
  }
  return {
    file,
    errors,
    error: errors.length ? `${file || 'environment'}: ${errors.join('; ')}` : null,
    unreadable,
    level,
    failurePolicy,
    params,
    snapshot: snap,
    patterns,
    testFiles: params.testFiles,
  };
}

export const atLeast = (level, min) => LEVELS.indexOf(level) >= LEVELS.indexOf(min);

/** Stricter of two levels / policies (used to stop mid-session downgrades through the config file). */
export const maxLevel = (a, b) => (LEVELS.indexOf(a) >= LEVELS.indexOf(b) ? a : b);
export const maxPolicy = (a, b) => (a === 'closed' || b === 'closed' ? 'closed' : 'open');
