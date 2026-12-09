// Every parameter is AUTHORED until calibrated from the attestation log (SPEC §4.5, Principle 6).

export const VERIFY_CLASSES = ['test', 'typecheck', 'lint', 'build'];

export const DEFAULT_CRITERIA = Object.freeze({
  // A test run counts only with a parseable, attributable summary showing >= minTests tests and 0 failures.
  test: Object.freeze({ requireSummary: true, minTests: 1 }),
  // These classes do not collect tests: a visible, attributable exit status 0 is the whole criterion.
  typecheck: Object.freeze({}),
  lint: Object.freeze({}),
  build: Object.freeze({}),
});

export const DEFAULT_PARAMS = Object.freeze({
  nRepeat: 3, // authored (OpenHands' stuck detector uses 3–4)
  nChurn: 5, // authored
  nEscalate: 2, // authored (RecursivePraxis's Mode 2 threshold)
  // Which classes count as verification and how. `mode: any` = one valid run of any listed class;
  // `mode: all` = a valid run of every listed class after the last change.
  verification: Object.freeze({ mode: 'any', classes: ['test'], criteria: DEFAULT_CRITERIA }),
  // Per-project command patterns (regex strings) by class, plus `targetedProbe`.
  patterns: Object.freeze({}),
  // 'required': inside a git worktree, a missing or incomplete snapshot blocks finalisation.
  snapshot: 'required',
  // What to do when a command may run a gated VCS op but cannot be classified: ask | deny | allow.
  ambiguousCommit: 'ask',
  // Git subcommands gated as finalisation.
  gatedGit: Object.freeze(['commit', 'push']),
  // Extra test-file path patterns (regex strings).
  testFiles: Object.freeze([]),
});

export const PROVENANCE = Object.freeze({
  nRepeat: 'authored',
  nChurn: 'authored',
  nEscalate: 'authored',
  verification: 'authored',
  patterns: 'configured',
  snapshot: 'authored',
  ambiguousCommit: 'authored',
  gatedGit: 'authored',
  testFiles: 'configured',
});

export const LEVELS = ['off', 'observe', 'advise', 'enforce'];

/**
 * Normalise the `verification` setting. Accepts the legacy array form (["test", "build"], any-of)
 * or { mode: "any"|"all", classes: [...], criteria: { test: { requireSummary, minTests } } }.
 */
export function normalizeVerification(v) {
  let mode = 'any';
  let classes = ['test'];
  let criteria = {};
  if (Array.isArray(v)) classes = v;
  else if (v && typeof v === 'object') {
    if (v.mode === 'all' || v.mode === 'any') mode = v.mode;
    if (Array.isArray(v.classes)) classes = v.classes;
    if (v.criteria && typeof v.criteria === 'object') criteria = v.criteria;
  }
  classes = [...new Set(classes.filter((c) => VERIFY_CLASSES.includes(c)))];
  if (!classes.length) classes = ['test'];
  const merged = {};
  for (const c of VERIFY_CLASSES) {
    const user = criteria[c] && typeof criteria[c] === 'object' ? criteria[c] : {};
    merged[c] = { ...DEFAULT_CRITERIA[c] };
    if (c === 'test') {
      if (typeof user.requireSummary === 'boolean') merged[c].requireSummary = user.requireSummary;
      if (Number.isInteger(user.minTests) && user.minTests >= 0) merged[c].minTests = user.minTests;
    }
  }
  return { mode, classes, criteria: merged };
}

export function mergeParams(overrides = {}) {
  const p = { ...DEFAULT_PARAMS };
  for (const k of Object.keys(DEFAULT_PARAMS)) {
    if (overrides && overrides[k] !== undefined) p[k] = overrides[k];
  }
  p.verification = normalizeVerification(p.verification);
  if (!p.patterns || typeof p.patterns !== 'object' || Array.isArray(p.patterns)) p.patterns = {};
  if (!['required', 'optional'].includes(p.snapshot)) p.snapshot = 'required';
  if (!['ask', 'deny', 'allow'].includes(p.ambiguousCommit)) p.ambiguousCommit = 'ask';
  if (!Array.isArray(p.gatedGit) || !p.gatedGit.length) p.gatedGit = ['commit', 'push'];
  if (!Array.isArray(p.testFiles)) p.testFiles = [];
  return p;
}
