import { createHash } from 'node:crypto';

const ANSI = /\x1b\[[0-9;?]*[ -/]*[@-~]/g;

/**
 * Normalise failure output so that "the same failure" hashes the same across runs:
 * strips ANSI, hex addresses, ISO timestamps, durations, and replaces digit runs with 0.
 * Uses the last 40 non-empty lines plus every line mentioning error/fail/assert.
 */
export function normaliseOutput(text) {
  const lines = String(text || '')
    .replace(ANSI, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const key = lines.filter((l) => /error|fail|assert|expected|exception|panic/i.test(l));
  const tail = lines.slice(-40);
  return [...new Set([...key, ...tail])]
    .join('\n')
    .replace(/0x[0-9a-f]+/gi, '0x')
    .replace(/\d{4}-\d{2}-\d{2}[T ][\d:.]+Z?/g, 'T')
    .replace(/\b\d+(\.\d+)?\s?(ms|s|sec|seconds)\b/g, 'D')
    .replace(/\d+/g, '0');
}

export function fingerprint(text) {
  const n = normaliseOutput(text);
  if (!n) return null;
  return createHash('sha256').update(n).digest('hex').slice(0, 12);
}

export function hashContent(content) {
  return createHash('sha256').update(content ?? '').digest('hex').slice(0, 16);
}

/**
 * Parse a test-runner summary from output. Returns
 *   { passed, failed, collected, format, ambiguous }
 * or null if no recognised summary is present. `ambiguous` is true when several summary formats
 * are present and disagree (e.g. a printed fake "Tests: 9 passed" next to a real TAP summary), or
 * one format reports different totals on different lines; callers must not trust such a summary.
 *
 * A summary is TEXT. It shows what a runner printed, not that a runner ran: whether the text can be
 * attributed to the runner is decided by the command analysis (classify.mjs summaryTrusted).
 */
export function parseTestSummary(text) {
  const t = String(text || '').replace(ANSI, '');
  const found = [];
  const distinct = (arr) => new Set(arr.map((x) => JSON.stringify(x))).size;
  let inconsistent = false;

  // jest / vitest: "Tests:  1 failed, 3 passed, 4 total" | "Tests  3 passed (3)"
  const jvAll = [...t.matchAll(/^\s*Tests?:?\s+(.+)$/gm)]
    .map((m) => {
      const f = m[1].match(/(\d+)\s+failed/);
      const p = m[1].match(/(\d+)\s+passed/);
      if (!f && !p) return null;
      const tot = m[1].match(/(\d+)\s+total/) || m[1].match(/\((\d+)\)/);
      const failed = f ? Number(f[1]) : 0;
      const passed = p ? Number(p[1]) : 0;
      return { passed, failed, collected: tot ? Number(tot[1]) : passed + failed };
    })
    .filter(Boolean);
  if (jvAll.length) {
    found.push({ ...jvAll.at(-1), format: 'jest' });
    if (distinct(jvAll) > 1) inconsistent = true;
  }

  // node:test — TAP reporter ("# tests 3" "# pass 3" "# fail 0") and the spec reporter that
  // node >= 20 uses by default ("ℹ tests 3" "ℹ pass 3" "ℹ fail 0").
  for (const [format, mark] of [['tap', '#'], ['node-spec', 'ℹ']]) {
    const line = (word) => new RegExp(`^\\s*${mark}\\s+${word}\\s+(\\d+)\\s*$`, 'gm');
    const tp = [...t.matchAll(line('pass'))].map((m) => Number(m[1]));
    const tf = [...t.matchAll(line('fail'))].map((m) => Number(m[1]));
    const tt = [...t.matchAll(line('tests'))].map((m) => Number(m[1]));
    if (!tp.length && !tf.length) continue;
    const passed = tp.at(-1) ?? 0;
    const failed = tf.at(-1) ?? 0;
    found.push({ passed, failed, collected: tt.length ? tt.at(-1) : passed + failed, format });
    if (new Set(tp).size > 1 || new Set(tf).size > 1 || new Set(tt).size > 1) inconsistent = true;
    if (!tf.length || !tp.length) inconsistent = true; // a pass line without its fail line: filtered output
  }

  // pytest: "=== 2 failed, 10 passed in 0.3s ===" | "no tests ran"
  const py = [...t.matchAll(/^=+ (.*\b(passed|failed|no tests ran|error|errors)\b.*) =+$/gm)];
  if (py.length) {
    const line = py.at(-1)[1];
    const f = line.match(/(\d+)\s+failed/);
    const e = line.match(/(\d+)\s+errors?/);
    const p = line.match(/(\d+)\s+passed/);
    const failed = (f ? Number(f[1]) : 0) + (e ? Number(e[1]) : 0);
    const passed = p ? Number(p[1]) : 0;
    found.push({ passed, failed, collected: passed + failed, format: 'pytest' });
  }

  // go test: "ok  	pkg	0.1s" / "FAIL"
  if (/^(ok|FAIL)\s+\S+/m.test(t)) {
    const okLines = t.match(/^ok\s+\S+.*$/gm) || [];
    const ran = okLines.filter((l) => !/\[no tests to run\]/.test(l));
    let failed = (t.match(/^--- FAIL/gm) || []).length;
    if (/^FAIL\s/m.test(t) && failed === 0) failed = 1;
    found.push({ passed: ran.length, failed, collected: ran.length + failed, format: 'go' });
  }

  // cargo: "test result: ok. 5 passed; 0 failed"
  const c = [...t.matchAll(/test result: \w+\. (\d+) passed; (\d+) failed/g)];
  if (c.length) {
    const passed = c.reduce((a, m) => a + Number(m[1]), 0);
    const failed = c.reduce((a, m) => a + Number(m[2]), 0);
    found.push({ passed, failed, collected: passed + failed, format: 'cargo' });
  }

  if (!found.length) return null;
  const counts = found.map(({ passed, failed }) => ({ passed, failed }));
  const ambiguous = inconsistent || distinct(counts) > 1;
  const best = found[0];
  return { ...best, ambiguous };
}
