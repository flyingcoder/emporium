// Completion report parsing (SPEC §6.2) and completion-claim detection.
// Everything parsed here is SELF-REPORTED. It is cross-checked against events, never trusted.

const clean = (s) =>
  s
    .replace(/`/g, '')
    .replace(/\((after|following) (the )?last edit\)/i, '')
    .trim();

const NONE = /^(none|nothing|n\/a|-)\.?$/i;

/**
 * Parse report lines anywhere in the text:
 *   Verified: <command>
 *   Probe: <command or test file>; <…>
 *   Open: none | <item>; <item>
 *   Cannot verify: <reason>
 */
/**
 * Candidate citations for one report item: every backtick span if there are any (agents often
 * wrap commands in prose: "`node -e` calling `f(x)`"), otherwise the item and its leading clause.
 */
export function citationCandidates(rawItem) {
  const spans = [...String(rawItem).matchAll(/`([^`]+)`/g)].map((m) => m[1].trim()).filter((x) => x.length >= 3);
  if (spans.length) return spans;
  const c = clean(rawItem);
  const lead = c.split(/\s+\(|,\s|\s+—\s|\s+-\s|\s+→\s/)[0].trim();
  return [...new Set([c, lead].filter(Boolean))];
}

/** Split report items on `;`, but never inside a backtick span (commands contain `;`). */
export function splitItems(text) {
  const out = [];
  let cur = '';
  let tick = false;
  for (const ch of String(text)) {
    if (ch === '`') tick = !tick;
    if (ch === ';' && !tick) {
      out.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  out.push(cur.trim());
  return out.filter(Boolean);
}

export function parseReport(text) {
  const r = { present: false, verified: [], probes: [], open: [], cannotVerify: null, cites: { verified: [], probes: [] } };
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.replace(/^\s*(?:[-*>]\s+)?(?:\*\*)?/, '').replace(/^(verified|probes?|open|cannot verify)\s*:\s*\*\*/i, '$1:').replace(/\*\*/g, '');
    const m = line.match(/^(verified|probe|probes|open|cannot verify)\s*:\s*(.*)$/i);
    if (!m) continue;
    r.present = true;
    const key = m[1].toLowerCase();
    const rawItems = splitItems(m[2]).filter((x) => x.trim() && !NONE.test(clean(x)));
    const items = rawItems.map(clean);
    if (key === 'verified') {
      r.verified.push(...items);
      r.cites.verified.push(...rawItems.map(citationCandidates));
    } else if (key.startsWith('probe')) {
      r.probes.push(...items);
      r.cites.probes.push(...rawItems.map(citationCandidates));
    } else if (key === 'open') r.open.push(...items);
    else r.cannotVerify = clean(m[2]) || 'unspecified';
  }
  return r;
}

const CLAIM = [
  /\ball (the )?(tests|checks|specs) (now )?(pass|passed|passing|are passing|are green)\b/i,
  /\b(is|are|now) (done|complete|completed|fixed|working|resolved)\b/i,
  /\b(i've|i have|have|has been|have been) (now )?(fixed|implemented|completed|resolved|finished)\b/i,
  /\b(fix|implementation|feature|change|refactor|task|work)(es|s)? (is|are) (now )?(done|complete|in place|finished)\b/i,
  /\bready (to|for) (merge|commit|review|ship)\b/i,
  /^\s*(done|fixed|complete)[.!]/im,
];

/** Heuristic: does the final message claim the work is finished? (R5-style hypothesis; tunable.) */
export function detectCompletionClaim(text) {
  const t = String(text || '');
  if (parseReport(t).present) return true;
  return CLAIM.some((re) => re.test(t));
}

const VERDICT_RE = /^\s*(?:[-*]\s*)?(?:\*\*)?verdict(?:\*\*)?\s*:\s*(?:\*\*)?\s*(pass|fail)\b/im;

/**
 * Parse the independent reviewer's structured block (agents/independent-reviewer.md):
 *   Verdict: pass | fail
 *   Evidence:
 *   - <command you ran> → <result>
 * Returns { verdict: 'pass'|'fail'|'none', cites: [command], structured }.
 * SELF-REPORTED: every cited command is cross-checked against the reviewer's observed commands.
 */
export function parseReviewerVerdict(text) {
  const t = String(text || '');
  const m = t.match(VERDICT_RE);
  const verdict = m ? m[1].toLowerCase() : 'none';
  const cites = [];
  const lines = t.split(/\r?\n/);
  let inEvidence = false;
  for (const raw of lines) {
    const line = raw.replace(/\*\*/g, '');
    if (/^\s*evidence\s*:/i.test(line)) {
      inEvidence = true;
      const rest = line.replace(/^\s*evidence\s*:\s*/i, '');
      if (rest.trim()) cites.push(...citeOf(rest));
      continue;
    }
    if (!inEvidence) continue;
    if (/^\s*(findings|verdict)\s*:/i.test(line)) {
      inEvidence = false;
      continue;
    }
    const item = line.match(/^\s*[-*]\s+(.*)$/);
    if (item) cites.push(...citeOf(item[1]));
    else if (line.trim()) inEvidence = false;
  }
  return { verdict, cites: cites.filter(Boolean), structured: !!m && cites.length > 0 };
}

function citeOf(item) {
  const tick = item.match(/`([^`]+)`/);
  if (tick) return [tick[1].trim()];
  const cmd = item.split(/\s+(?:→|->|=>|—)\s+/)[0].trim();
  return cmd ? [cmd] : [];
}
