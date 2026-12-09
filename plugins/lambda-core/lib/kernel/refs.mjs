// References from probe/test text to changed files (SPEC §4.4 rule 2). Deterministic.
//
// What this establishes: the probe's text (inline code, script contents, or test file) names a
// module or path that changed in this task. What it cannot establish: that the probe exercises the
// changed lines, or that its assertions are meaningful. See SPEC §4.4.2.

const CODE_EXT = /\.(m?[jt]sx?|c[jt]s|py|rb|go|rs|java|kt|swift|cs|php|ex|exs|sh|vue|svelte)$/i;
const GENERIC = new Set(['index', 'main', 'mod', '__init__', 'lib', 'util', 'utils', 'app', 'test', 'tests', 'config', 'src', 'setup', 'types']);
const MAX_REFS = 500;

/** Extract candidate module/path references from source or command text. */
export function extractRefs(text) {
  const t = String(text || '').slice(0, 256 * 1024);
  const out = new Set();
  const add = (r) => {
    const v = String(r || '').trim();
    if (v.length >= 2 && v.length <= 300 && out.size < MAX_REFS) out.add(v);
  };
  // String literals: require('./x'), import … from "../y", open("data/z.json"), etc.
  for (const m of t.matchAll(/(['"`])([^'"`\s]{2,300})\1/g)) add(m[2]);
  // Python imports: from a.b import c / import a.b
  for (const m of t.matchAll(/^\s*from\s+(\.*[\w.]+)\s+import\b/gm)) add(m[1].replace(/^\.+/, '').replace(/\./g, '/'));
  for (const m of t.matchAll(/^\s*import\s+([\w.]+)/gm)) add(m[1].replace(/\./g, '/'));
  // Bare path-like tokens: src/a.js, ./lib/x, pkg/y_test.go
  for (const m of t.matchAll(/(?:^|[\s=(,:])((?:\.{0,2}\/)?[\w@.-]+(?:\/[\w@.-]+)+|[\w@-]+\.(?:m?[jt]sx?|c[jt]s|py|rb|go|rs))(?=$|[\s),:;'"])/gm)) add(m[1]);
  return [...out];
}

/** Normalise a path or module specifier for comparison: no ./ ../ prefix, no code extension, no /index. */
export function normRef(p) {
  let s = String(p || '').replace(/\\/g, '/').replace(/[?#].*$/, '');
  s = s.replace(/^(\.{1,2}\/)+/, '').replace(/^~\//, '');
  s = s.replace(CODE_EXT, '');
  s = s.replace(/\/(index|__init__|mod)$/, '');
  return s.replace(/\/+$/, '');
}

const base = (p) => p.split('/').pop();

/**
 * Return the first changed path that `refs` refers to, or null.
 *   refs:    strings from extractRefs()
 *   changed: paths (absolute or repo-relative) changed in this task
 *   exclude: paths that must not count (e.g. the probe script itself)
 */
export function relatedPath(refs, changed, exclude = []) {
  const ex = new Set(exclude.map(normRef).filter(Boolean));
  const targets = changed
    .map((p) => ({ p, n: normRef(p) }))
    .filter((x) => x.n && ![...ex].some((e) => x.n === e || x.n.endsWith(`/${e}`) || e.endsWith(`/${x.n}`)));
  if (!targets.length) return null;
  for (const r of refs) {
    const n = normRef(r);
    if (!n || /^[a-z]+:\/\//i.test(r)) continue;
    for (const t of targets) {
      if (t.n === n || t.n.endsWith(`/${n}`)) return t.p;
      const b = base(n);
      if (b.length >= 3 && !GENERIC.has(b) && b === base(t.n) && !n.includes('/')) return t.p;
    }
  }
  return null;
}
