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
 * Parse a test-runner summary from output. Returns { passed, failed, collected } with nulls
 * where unknown, or null if no recognised summary is present.
 */
export function parseTestSummary(text) {
  const t = String(text || '').replace(ANSI, '');
  let passed = null;
  let failed = null;
  const num = (re) => {
    const all = [...t.matchAll(re)];
    return all.length ? Number(all[all.length - 1][1]) : null;
  };
  // jest / vitest: "Tests:  1 failed, 3 passed, 4 total" | "Tests  3 passed (3)"
  const jv = [...t.matchAll(/^\s*Tests?:?\s+(.+)$/gm)].pop();
  if (jv) {
    const f = jv[1].match(/(\d+)\s+failed/);
    const p = jv[1].match(/(\d+)\s+passed/);
    if (f || p) {
      failed = f ? Number(f[1]) : 0;
      passed = p ? Number(p[1]) : 0;
    }
  }
  // node:test TAP: "# pass 3" "# fail 0"
  if (passed === null) {
    const p = num(/^#\s+pass\s+(\d+)/gm);
    const f = num(/^#\s+fail\s+(\d+)/gm);
    if (p !== null || f !== null) {
      passed = p ?? 0;
      failed = f ?? 0;
    }
  }
  // pytest: "=== 2 failed, 10 passed in 0.3s ===" | "no tests ran"
  if (passed === null) {
    const line = [...t.matchAll(/^=+ (.*\b(passed|failed|no tests ran|error)\b.*) =+$/gm)].pop();
    if (line) {
      const f = line[1].match(/(\d+)\s+failed/);
      const p = line[1].match(/(\d+)\s+passed/);
      failed = f ? Number(f[1]) : 0;
      passed = p ? Number(p[1]) : 0;
    }
  }
  // go test: "ok  	pkg	0.1s" / "FAIL"
  if (passed === null && /^(ok|FAIL)\s+\S+/m.test(t)) {
    failed = (t.match(/^--- FAIL/gm) || []).length;
    passed = (t.match(/^ok\s+\S+/gm) || []).length;
    if (/^FAIL\s/m.test(t) && failed === 0) failed = 1;
  }
  // cargo: "test result: ok. 5 passed; 0 failed"
  if (passed === null) {
    const c = [...t.matchAll(/test result: \w+\. (\d+) passed; (\d+) failed/g)];
    if (c.length) {
      passed = c.reduce((a, m) => a + Number(m[1]), 0);
      failed = c.reduce((a, m) => a + Number(m[2]), 0);
    }
  }
  if (passed === null && failed === null) return null;
  return { passed, failed, collected: (passed ?? 0) + (failed ?? 0) };
}
