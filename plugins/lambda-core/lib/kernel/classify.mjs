// Command classification (SPEC §4.1). Deterministic, pattern-based, and extensible per project.
// Classes: test | typecheck | lint | build | vcs | probe | other
//
// Classification runs on the simple commands found by the conservative shell analysis in
// shell.mjs, never on raw text: text inside quotes is an argument, not a command.

import { analyzeShell, exeName, segments as shellSegments } from './shell.mjs';

const BUILTIN = {
  test: [
    /^(npm|pnpm|yarn|bun)\s+(run\s+)?test\b/,
    /^(npm|pnpm|yarn|bun)\s+run\s+test[:\w-]*/,
    /^(npx|bunx)\s+(vitest|jest|mocha|ava|playwright\s+test)\b/,
    /^(pnpm|yarn)\s+(exec\s+)?(vitest|jest|mocha|ava|playwright\s+test)\b/,
    /^(vitest|jest|mocha|ava)\b/,
    /^node\s+(--[\w-]+(=\S+)?\s+)*--test\b/,
    /^(deno|bun)\s+test\b/,
    /^(python3?\s+-m\s+)?pytest\b/,
    /^python3?\s+-m\s+unittest\b/,
    /^tox\b/,
    /^go\s+test\b/,
    /^cargo\s+(test|nextest)\b/,
    /^(\.\/)?(mvnw?|gradlew?)\s+.*\btest\b/,
    /^(bundle\s+exec\s+)?(rspec|rake\s+test)\b/,
    /^(vendor\/bin\/)?phpunit\b/,
    /^dotnet\s+test\b/,
    /^make\s+(test|check)\b/,
    /^mix\s+test\b/,
  ],
  typecheck: [/^(npx\s+)?tsc\b(?!.*\s(-b|--build)\b)/, /^(python3?\s+-m\s+)?(mypy|pyright)\b/, /^cargo\s+check\b/],
  lint: [/^(npx\s+)?(eslint|biome|prettier\s+--check)\b/, /^(ruff|flake8|pylint)\b/, /^golangci-lint\b/, /^cargo\s+clippy\b/, /^(npm|pnpm|yarn)\s+(run\s+)?lint\b/],
  build: [/^(npm|pnpm|yarn|bun)\s+(run\s+)?build\b/, /^cargo\s+build\b/, /^go\s+build\b/, /^make\b/, /^(npx\s+)?tsc\s+.*(-b|--build)\b/, /^dotnet\s+build\b/],
  vcs: [/^git\b/, /^gh\b/],
  // Candidate probes. Matching a probe pattern makes a command a CANDIDATE only; whether it is a
  // targeted attack on the change is decided later (evidence.mjs), never by the pattern.
  probe: [
    /^(node|deno|bun)\s+(-e|--eval|-p|--print)\b/,
    /^python3?\s+-c\b/,
    /^(node|python3?|ruby|bash|sh|deno\s+run|bun\s+run|npx\s+tsx|tsx)\s+\S*(repro|probe|scratch|check|try|verify|demo)\S*/i,
    /^curl\b/,
  ],
};

export const CLASSES = ['test', 'typecheck', 'lint', 'build', 'vcs', 'probe', 'other'];
const PRECEDENCE = ['test', 'typecheck', 'lint', 'build', 'probe', 'vcs'];
const CHECK_CLASSES = new Set(['test', 'typecheck', 'lint', 'build', 'probe']);

/** Commands that produce no output relevant to a test summary and do not execute other code. */
const NEUTRAL = new Set(['cd', 'pushd', 'popd', 'export', 'set', 'unset', 'true', ':', 'umask', 'ulimit', 'shopt', 'pwd', 'hash']);

const compiled = new Map();
function compile(list) {
  return (Array.isArray(list) ? list : [])
    .map((p) => {
      if (p instanceof RegExp) return p;
      if (!compiled.has(p)) {
        try {
          compiled.set(p, new RegExp(p));
        } catch {
          compiled.set(p, null); // invalid patterns are reported by config validation; never match here
        }
      }
      return compiled.get(p);
    })
    .filter(Boolean);
}

/** Classify one simple command (its normalised text: executable + static arguments). */
export function classifySimple(text, extra = {}) {
  for (const cls of PRECEDENCE) {
    const pats = [...compile(extra[cls]), ...BUILTIN[cls]];
    if (pats.some((re) => re.test(text))) return cls;
  }
  return 'other';
}

/**
 * Full analysis of a Bash command line.
 * Returns {
 *   cls,            // strongest class of any simple command that may execute
 *   attributable,   // the overall exit status establishes the primary command's exit status
 *   certain,        // the parser could establish what executes (no eval / dynamic command / …)
 *   piped,          // the primary command's output is piped and its status is not attributable
 *   reasons,        // why evidence is limited (see shell.mjs UNCERTAIN)
 *   checks: [{ cls, text, attributable }],   // every verification/probe candidate
 *   summaryTrusted, // output can be attributed to exactly one attributable test command
 *   commands,       // simple commands (for diagnostics)
 * }
 */
export function analyzeCommand(command, extra = {}) {
  const a = analyzeShell(command);
  const cmds = a.commands.map((c) => ({ ...c, cls: c.query ? 'other' : classifySimple(c.text, extra) }));
  let primary = null;
  for (const c of cmds) {
    if (c.cls === 'other') continue;
    const better =
      !primary ||
      PRECEDENCE.indexOf(c.cls) < PRECEDENCE.indexOf(primary.cls) ||
      (c.cls === primary.cls && c.attributable && !primary.attributable);
    if (better) primary = c;
  }
  const evidenceOk = (c) => a.certain && c.attributable && !c.dynamicCommand;
  const checks = cmds.filter((c) => CHECK_CLASSES.has(c.cls)).map((c) => ({ cls: c.cls, text: c.text, attributable: evidenceOk(c) }));
  return {
    cls: primary ? primary.cls : 'other',
    attributable: primary ? evidenceOk(primary) : a.certain,
    certain: a.certain,
    piped: !!(primary && primary.piped && !primary.attributable),
    reasons: a.reasons,
    checks,
    summaryTrusted: summaryTrusted(cmds, a.certain),
    commands: cmds,
  };
}

function summaryTrusted(cmds, certain) {
  if (!certain) return false;
  const tests = cmds.filter((c) => c.cls === 'test');
  if (tests.length !== 1) return false;
  const t = tests[0];
  if (!t.attributable || t.dynamicCommand) return false;
  for (const c of cmds) {
    if (c === t || NEUTRAL.has(c.exe)) continue;
    // Output downstream of the test in its own pipe is trusted only through tee/cat (no rewriting).
    if (c.pipe === t.pipe && c.pipeIndex > t.pipeIndex && (c.exe === 'tee' || (c.exe === 'cat' && c.argv.length === 1))) continue;
    return false; // any other command could print text that looks like a test summary
  }
  return true;
}

/** Backward-compatible API: { cls, piped, attributable, certain, reasons }. */
export function classifyCommand(command, extra = {}) {
  const r = analyzeCommand(command, extra);
  return { cls: r.cls, piped: r.piped, attributable: r.attributable, certain: r.certain, reasons: r.reasons };
}

/* ------------------------------------------------------------------------------------------------ */
/* Git commit / push detection (SPEC §4.4.1)                                                         */
/* ------------------------------------------------------------------------------------------------ */

const GIT_GLOBAL_WITH_ARG = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--super-prefix', '--config-env', '--exec-path', '--list-cmds']);

/** Built-in git subcommands (anything else may be an alias, whose expansion we cannot see). */
const GIT_BUILTINS = new Set(`add am annotate apply archive bisect blame branch bundle cat-file check-attr check-ignore
check-mailmap check-ref-format checkout checkout-index cherry cherry-pick citool clean clone column commit
commit-graph commit-tree config count-objects credential describe diff diff-files diff-index diff-tree
difftool fetch fetch-pack filter-branch fmt-merge-msg for-each-ref for-each-repo format-patch fsck gc
get-tar-commit-id grep gui hash-object help hook index-pack init instaweb interpret-trailers log ls-files
ls-remote ls-tree mailinfo mailsplit maintenance merge merge-base merge-file merge-index merge-tree mktag
mktree mv name-rev notes pack-objects pack-refs prune pull push range-diff read-tree rebase reflog remote
repack replace request-pull rerere reset restore rev-list rev-parse revert rm send-email shortlog show
show-branch show-index show-ref sparse-checkout stash status stripspace submodule switch symbolic-ref tag
unpack-objects update-index update-ref var verify-commit verify-pack verify-tag version whatchanged
worktree write-tree lfs`.split(/\s+/));

/** Git subcommands that may share a command line with a gated op without changing content. */
const GIT_SAFE_ALONGSIDE = new Set(['add', 'commit', 'push', 'status', 'diff', 'log', 'show', 'rev-parse', 'branch', 'remote', 'fetch', 'tag', 'config']);

export const DEFAULT_GATED_GIT = ['commit', 'push'];

/** For a `git …` argv: the subcommand after global options, or null. */
export function gitSubcommand(argv) {
  let i = 1;
  while (i < argv.length) {
    const v = argv[i];
    if (GIT_GLOBAL_WITH_ARG.has(v)) {
      i += 2;
      continue;
    }
    if (v.startsWith('-')) {
      i++;
      continue;
    }
    return { sub: v, index: i };
  }
  return { sub: null, index: -1 };
}

const REDIRECT_OUT = /^(>|>>|>\||&>|&>>)$/;
const SHELL_EXES = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh']);

/**
 * Find gated VCS operations in a command line.
 * opts: { gated: ['commit', 'push', …] }
 * Returns {
 *   ops: [{ op, text, context }],  // recognised gated operations (any position, any context)
 *   ambiguous: [reason],           // could run a gated op, but the analysis cannot tell
 *   compound: [text],              // other commands in the same line that may change content first
 * }
 */
export function commitOps(command, opts = {}) {
  const gated = new Set(opts.gated && opts.gated.length ? opts.gated : DEFAULT_GATED_GIT);
  const a = analyzeShell(command);
  const raw = String(command || '');
  const ops = [];
  const ambiguous = new Set();
  const others = [];
  for (const c of a.commands) {
    if (c.exe === 'git') {
      const { sub } = gitSubcommand(c.argv);
      if (sub && gated.has(sub)) {
        ops.push({ op: sub, text: c.text, context: c.context });
        continue;
      }
      if (sub && !GIT_BUILTINS.has(sub)) ambiguous.add(`git-alias-or-unknown:${sub}`);
      if (!sub || !GIT_SAFE_ALONGSIDE.has(sub)) others.push(c.text);
      continue;
    }
    if (c.dynamicCommand) {
      if (/\b(git|commit|push)\b/.test(c.text)) ambiguous.add('dynamic-command');
    }
    // `sh -c '…'` and `eval …` are wrappers: their inner commands are analysed separately.
    if (c.exe === 'eval' || (SHELL_EXES.has(c.exe) && c.argv.slice(1).some((x) => /^-[a-zA-Z]*c[a-zA-Z]*$/.test(x)))) continue;
    if (NEUTRAL.has(c.exe) || c.exe === 'echo' || c.exe === 'printf') {
      if (c.redirs.some((r) => REDIRECT_OUT.test(r.op) && r.target && r.target !== '/dev/null')) others.push(c.text);
      continue;
    }
    others.push(c.text);
  }
  // Constructs whose executed text we cannot see: ambiguous when the line mentions git at all
  // (case-insensitive, no word boundary: `eval "$GITCMD"`, `$GIT_BIN commit`).
  if (/git/i.test(raw)) {
    for (const r of a.reasons) {
      if (['eval', 'dynamic-script', 'stdin-script', 'heredoc-script', 'env-split', 'unbalanced-quote', 'parse-error', 'unbalanced-paren', 'too-deep', 'function-definition', 'case', 'dynamic-command'].includes(r)) {
        ambiguous.add(r);
      }
    }
  }
  return { ops, ambiguous: [...ambiguous], compound: ops.length ? others : [] };
}

export function isCommitCommand(command, opts) {
  return commitOps(command, opts).ops.length > 0;
}

export function isCommitOnly(command) {
  return commitOps(command, { gated: ['commit'] }).ops.length > 0;
}

/* ------------------------------------------------------------------------------------------------ */

const TEST_FILE = [
  /(^|\/)(tests?|__tests__|spec|specs)\//,
  /\.(test|spec)\.[cm]?[jt]sx?$/,
  /(^|\/)test_[^/]+\.py$/,
  /_test\.(py|go)$/,
  /_spec\.rb$/,
  /Tests?\.(cs|java|kt|swift)$/,
];

export function isTestFile(path, extra = []) {
  const p = String(path || '');
  return [...compile(extra), ...TEST_FILE].some((re) => re.test(p));
}

/**
 * Files that define what "the tests" are. Changing one after a failure is treated like changing a
 * pre-existing test (tamper risk): e.g. rewriting `"test": "jest"` to `"test": "echo ok"`.
 */
const VERIFICATION_CONFIG = [
  /(^|\/)package\.json$/,
  /(^|\/)(jest|vitest|vite|mocha|playwright|karma|ava)\.config\.[cm]?[jt]s$/,
  /(^|\/)\.mocharc(\.\w+)?$/,
  /(^|\/)(pytest\.ini|tox\.ini|setup\.cfg|conftest\.py|pyproject\.toml|noxfile\.py)$/,
  /(^|\/)(Makefile|makefile|GNUmakefile|justfile|Taskfile\.ya?ml)$/,
  /(^|\/)Cargo\.toml$/,
  /(^|\/)\.lambda-core\.json$/,
];

export function isVerificationConfig(path) {
  const p = String(path || '');
  return VERIFICATION_CONFIG.some((re) => re.test(p));
}

/**
 * Canonical form for matching a CITED command against an observed one. Agents re-type commands:
 * they write `\u00a0` for a character the host executed literally, or prefix `cd <dir> &&` that
 * was not part of the executed call. Canonicalisation (not fuzzy matching): decode \uXXXX / \xXX
 * escapes, collapse whitespace, strip leading `cd <dir> &&` / `cd <dir>;`.
 */
export function citationKey(command) {
  let s = String(command || '')
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\x([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\s+/g, ' ')
    .trim();
  for (let i = 0; i < 4; i++) {
    const m = s.match(/^cd\s+("[^"]*"|'[^']*'|\S+)\s*(?:&&|;)\s*/);
    if (!m) break;
    s = s.slice(m[0].length);
  }
  return s;
}

/**
 * Does the cited text describe the observed command? Both are canonicalised (citationKey). A
 * citation may abbreviate what ran — be a contiguous part of it, or elide parts with `...` / `…`
 * as long as every remaining fragment appears in order — but it may never claim more than ran.
 */
export function citationMatches(observed, cited) {
  const x = citationKey(observed);
  const y = citationKey(cited);
  if (x === y) return true;
  if (y.length < 4) return false;
  if (x.includes(y)) return true;
  // An elided citation often re-closes the command differently (`…slugify('x')"` for
  // `…slugify('x')))"`). A fragment is tried verbatim first; its punctuation-trimmed form is
  // accepted only if trimming kept >= 80% of it, so trimming can never discard substance
  // (`slugify('')` must not shrink to `slugify`).
  const PUNCT = /^[\s"'`()[\]{};]+|[\s"'`()[\]{};]+$/g;
  const parts = y.split(/\s*(?:\.\.\.|…)\s*/).filter((p) => p.replace(PUNCT, ''));
  if (parts.length < 2 || parts.join('').length < 8) return false;
  let at = 0;
  for (const part of parts) {
    let i = x.indexOf(part, at);
    let len = part.length;
    if (i < 0) {
      const trimmed = part.replace(PUNCT, '');
      if (trimmed.length < 0.8 * part.length) return false;
      i = x.indexOf(trimmed, at);
      len = trimmed.length;
    }
    if (i < 0) return false;
    at = i + len;
  }
  return true;
}

/** Normalised key used to compare repeated runs of "the same" command. */
export function commandKey(command) {
  return String(command || '').trim().replace(/\s+/g, ' ');
}

/** Quote-aware simple-command texts (kept for API compatibility). */
export function segments(command) {
  return shellSegments(command);
}

export { exeName };
