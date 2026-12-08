// Command classification. Deterministic, pattern-based, and extensible per project.
// Classes: test | typecheck | lint | build | vcs | probe | other   (SPEC §4.1)

const BUILTIN = {
  test: [
    /^(npm|pnpm|yarn|bun)\s+(run\s+)?test\b/,
    /^(npm|pnpm|yarn|bun)\s+run\s+test[:\w-]*/,
    /^(npx|pnpm\s+exec|yarn|bunx)\s+(vitest|jest|mocha|ava|playwright\s+test)\b/,
    /^(vitest|jest|mocha|ava)\b/,
    /^node\s+(--[\w-]+\s+)*--test\b/,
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
  typecheck: [/^(npx\s+)?tsc\b(?!.*\s-b\b)/, /^(python3?\s+-m\s+)?(mypy|pyright)\b/, /^cargo\s+check\b/],
  lint: [/^(npx\s+)?(eslint|biome|prettier\s+--check)\b/, /^(ruff|flake8|pylint)\b/, /^golangci-lint\b/, /^cargo\s+clippy\b/, /^(npm|pnpm|yarn)\s+(run\s+)?lint\b/],
  build: [/^(npm|pnpm|yarn|bun)\s+(run\s+)?build\b/, /^cargo\s+build\b/, /^go\s+build\b/, /^make\b/, /^(npx\s+)?tsc\s+.*-b\b/, /^dotnet\s+build\b/],
  vcs: [/^git\b/, /^gh\b/],
  probe: [
    /^(node|deno|bun)\s+(-e|--eval|-p|--print)\b/,
    /^python3?\s+-c\b/,
    /^(node|python3?|ruby|bash|sh|deno\s+run|bun\s+run|npx\s+tsx|tsx)\s+\S*(repro|probe|scratch|check|try|verify|demo)\S*/i,
    /^curl\b/,
  ],
};

const PRECEDENCE = ['test', 'typecheck', 'lint', 'build', 'probe', 'vcs'];

/** Split a shell command into top-level segments on && || ; and newlines (not pipes). */
export function segments(command) {
  return String(command || '')
    .split(/\s*(?:&&|\|\||;|\n)\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Strip leading env assignments, `cd`, `time`, `timeout N`, `set -o …` noise from one segment. */
function core(segment) {
  let s = segment.split(/\s\|\s?(?!\|)/)[0].trim(); // the left side of a pipe
  s = s.replace(/^(\w+=\S*\s+)+/, '');
  s = s.replace(/^(time|nice|command)\s+/, '');
  s = s.replace(/^timeout\s+\S+\s+/, '');
  return s;
}

function compile(list) {
  return (list || []).map((p) => (p instanceof RegExp ? p : new RegExp(p)));
}

/**
 * Classify a command. `extra` = { test: [regex strings], probe: [...], ... } from project config.
 * Returns { cls, piped } — piped=true when the classified segment pipes its output, so its exit
 * status is not the classified tool's unless `set -o pipefail` is in effect.
 */
export function classifyCommand(command, extra = {}) {
  const segs = segments(command);
  const pipefail = /set\s+-[a-z]*o\s+pipefail|set\s+-o\s+pipefail/.test(command || '');
  let best = { cls: 'other', piped: false, rank: Infinity };
  for (const seg of segs) {
    if (/^(cd|export|set|echo|source|\.)\b/.test(seg)) continue;
    const c = core(seg);
    for (const cls of PRECEDENCE) {
      const pats = [...compile(extra[cls]), ...BUILTIN[cls]];
      if (pats.some((re) => re.test(c))) {
        const rank = PRECEDENCE.indexOf(cls);
        if (rank < best.rank) {
          const piped = /\|(?!\|)/.test(seg) && !pipefail;
          best = { cls, piped, rank };
        }
        break;
      }
    }
  }
  return { cls: best.cls, piped: best.piped };
}

/** git commit / git push (including `git -C dir commit`). */
export function isCommitCommand(command) {
  return segments(command).some((s) => /^git\s+(-C\s+\S+\s+|-c\s+\S+\s+)*(commit|push)\b/.test(core(s)));
}

export function isCommitOnly(command) {
  return segments(command).some((s) => /^git\s+(-C\s+\S+\s+|-c\s+\S+\s+)*commit\b/.test(core(s)));
}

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

/** Normalised key used to compare repeated runs of "the same" command. */
export function commandKey(command) {
  return String(command || '').trim().replace(/\s+/g, ' ');
}
