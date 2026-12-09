// Reasoning flow (SPEC §5.6): load the agent profile, check a chain, expand it into plain instructions,
// and build the system-prompt output style. Guidance only — nothing here gates or blocks.
//
// The profile values (λ, skeleton magnitudes) are the agent's authored identity, computed by the quarry
// (formalism v2.0.0 / skeleton v2.1.0, RecursivePraxis f917249). They are consumed as-is, never recomputed.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PLUGIN_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const STYLE_PATH = join(PLUGIN_ROOT, 'output-styles', 'lambda-core.md');

// λ(i→j) = λ_j + min(C·|η_ij|, MAX_INTERACTION); λ_eff = mean over adjacent pairs (lineage 04 §1).
const C = 0.15;
const MAX_INTERACTION = 0.4;
const CLASSES = new Set(['A', 'B', 'C', 'D']);
// Ending on one of these leaves the chain open (lineage 06 P2). Ana and Vale are hard errors (H4, H5).
const NOT_LANDING = new Set(['Ana', 'Para', 'Non', 'Flux', 'Fold', 'Vale', 'Meta']);
const AFTER_VALE = new Set(['Kata', 'Ortho', 'Telo']);

const cache = new Map();

/** Load and validate a profile and its skeleton. Throws with a plain message on any problem. */
export function loadProfile(name = 'default', dir = join(PLUGIN_ROOT, 'profiles')) {
  const key = `${dir}::${name}`;
  if (cache.has(key)) return cache.get(key);
  const p = JSON.parse(readFileSync(join(dir, `${name}.json`), 'utf8'));
  const sk = JSON.parse(readFileSync(join(dir, `${name}.skeleton.json`), 'utf8'));
  const ids = Object.keys(p.operators || {});
  const problems = [];
  if (ids.length !== 20) problems.push(`expected 20 operators, found ${ids.length}`);
  for (const [id, o] of Object.entries(p.operators || {})) {
    if (!CLASSES.has(o.class)) problems.push(`${id}: bad class ${o.class}`);
    if (typeof o.lambda !== 'number') problems.push(`${id}: lambda must be a number`);
    for (const f of ['short', 'do', 'doneWhen']) if (typeof o[f] !== 'string' || !o[f]) problems.push(`${id}: missing ${f}`);
    for (const j of ids) if (typeof sk.magnitude?.[id]?.[j] !== 'number') problems.push(`skeleton: missing ${id}→${j}`);
  }
  const chains = { defaultChain: p.defaultChain, ...Object.fromEntries(Object.entries(p.playbook || {}).map(([k, c]) => [`playbook.${k}`, c])) };
  for (const [s, v] of Object.entries(p.states || {})) {
    chains[`states.${s}`] = v.chain;
    for (const [k, c] of Object.entries(v.variants || {})) chains[`states.${s}.${k}`] = c;
  }
  for (const [where, c] of Object.entries(chains)) {
    if (!Array.isArray(c) || !c.length) problems.push(`${where}: missing chain`);
    else for (const op of c) if (!ids.includes(op)) problems.push(`${where}: unknown operator ${op}`);
  }
  if (problems.length) throw new Error(`invalid profile "${name}": ${problems.join('; ')}`);
  const profile = { ...p, magnitude: sk.magnitude, skeletonSource: sk.source, chains };
  cache.set(key, profile);
  return profile;
}

/** Parse "Telo → Kata, non -> Ortho ∘ Latch" (or an array) into canonical IDs. */
export function parseChain(input, profile = loadProfile()) {
  const byLower = new Map(Object.keys(profile.operators).map((id) => [id.toLowerCase(), id]));
  if (Array.isArray(input)) input = input.join(',');
  const text = String(input ?? '').replace(/^\s*chain\s*:/i, '');
  if (text.includes('+')) return { chain: [], error: 'Use → or ∘ between steps, not +.' };
  const parts = text.split(/\s*(?:∘|→|->|,)\s*/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return { chain: [], error: 'The chain is empty.' };
  const unknown = parts.filter((s) => !byLower.has(s.toLowerCase()));
  if (unknown.length) return { chain: [], error: `Unknown step(s): ${unknown.join(', ')}. Use IDs from the menu.` };
  return { chain: parts.map((s) => byLower.get(s.toLowerCase())), error: null };
}

/** λ_eff of a chain, from the profile (authored values). 0 for chains shorter than 2. */
export function lambdaEff(chain, profile = loadProfile()) {
  if (chain.length < 2) return 0;
  let total = 0;
  for (let t = 0; t + 1 < chain.length; t++) {
    const [i, j] = [chain[t], chain[t + 1]];
    total += profile.operators[j].lambda + Math.min(C * Math.abs(profile.magnitude[i][j]), MAX_INTERACTION);
  }
  return total / (chain.length - 1);
}

export function band(l) {
  if (l > 0.8) return { id: 'very-high', plain: 'very high: stabilise now, land immediately' };
  if (l > 0.7) return { id: 'high', plain: 'high: too many opening moves, land soon' };
  if (l >= 0.4) return { id: 'target', plain: 'in the target zone: productive tension' };
  return { id: 'low', plain: 'low: stable, but nothing is being challenged' };
}

const ruleText = (profile, id) => (profile.rules.find((r) => r.id === id) || {}).plain || id;

/** Check a chain: hard rules H1–H5, landing, attack present, λ_eff band. Returns plain guidance. */
export function checkChain(input, profile = loadProfile()) {
  const { chain, error } = parseChain(input, profile);
  if (error) return { ok: false, chain, errors: [{ rule: 'PARSE', at: null, message: error, fix: 'Write the chain as IDs separated by →.' }], warnings: [], lambdaEff: null, band: null };
  const errors = [];
  const err = (rule, at, fix) => errors.push({ rule, at, message: ruleText(profile, rule), fix });
  chain.forEach((op, i) => {
    const prev = chain[i - 1];
    if (op === 'Meta' && prev === 'Meta' && chain[i - 2] === 'Meta') err('H1', i, `Replace step ${i + 1} (Meta) with Weave.`);
    if (prev === 'Meta' && op === 'Non') err('H2', i, `Replace step ${i + 1} (Non) with Para or Retro.`);
    if (prev === 'Non' && op === 'Para') err('H3', i, `Put Ortho or Weave between steps ${i} and ${i + 1}.`);
    if (prev === 'Vale' && !AFTER_VALE.has(op)) err('H5', i, `Follow Vale (step ${i}) with Kata, Ortho or Telo.`);
  });
  const last = chain.at(-1);
  if (last === 'Ana') err('H4', chain.length - 1, 'Add Kata or Weave at the end.');
  if (last === 'Vale') err('H5', chain.length - 1, 'Add Kata, Ortho or Telo after Vale.');

  const warnings = [];
  if (NOT_LANDING.has(last) && last !== 'Ana' && last !== 'Vale') {
    warnings.push({ rule: 'LAND', message: `The chain ends on ${last} (${profile.operators[last].short}), which leaves it open.`, fix: 'End on a landing step such as Weave, Ortho or Latch.' });
  }
  const attacked = chain.some((op, i) => op === 'Non' || ((op === 'Para' || op === 'Retro') && chain[i - 1] === 'Meta'));
  if (!attacked) {
    warnings.push({ rule: 'ATTACK', message: 'No step tries to break the result.', fix: 'If this chain ends in a change or a conclusion, add Non before the landing steps.' });
  }
  let run = 0;
  for (const op of chain) {
    run = profile.operators[op].class === 'B' ? run + 1 : 0;
    if (run === 3) { warnings.push({ rule: 'S2', message: 'Three opening moves in a row with no landing.', fix: 'Insert Weave or Kata to integrate before opening further.' }); break; }
  }
  const l = lambdaEff(chain, profile);
  const b = band(l);
  if (b.id === 'high' || b.id === 'very-high') warnings.push({ rule: 'HEAT', message: `λ_eff ${l.toFixed(2)} is ${b.plain}.`, fix: 'Swap an opening move for a closing one, or end sooner.' });
  return { ok: errors.length === 0, chain, errors, warnings, lambdaEff: Math.round(l * 1000) / 1000, band: b.id };
}

/** Chain → numbered plain-language steps. */
export function expand(chain, profile = loadProfile()) {
  return chain.map((id, i) => ({ step: i + 1, id, do: profile.operators[id].do, doneWhen: profile.operators[id].doneWhen }));
}

export const renderSteps = (steps) => steps.map((s) => `${s.step}. ${s.do} Done when: ${s.doneWhen}`).join('\n');

/** Plain-text result for the agent (the check_chain tool output). */
export function renderCheck(res, profile = loadProfile()) {
  const lines = [];
  if (res.ok) lines.push(`✓ Chain is valid: ${res.chain.join(' → ')}`);
  else lines.push(`✗ Chain needs revision${res.chain.length ? `: ${res.chain.join(' → ')}` : ''}`);
  for (const e of res.errors) lines.push(`- ${e.rule}${e.at != null ? ` at step ${e.at + 1}` : ''}: ${e.message} Fix: ${e.fix}`);
  for (const w of res.warnings.filter((x) => x.rule !== 'HEAT')) lines.push(`- note (${w.rule}): ${w.message} ${w.fix}`);
  if (res.lambdaEff != null) lines.push(`Heat: λ_eff ${res.lambdaEff.toFixed(2)}, ${band(res.lambdaEff).plain} (authored profile values).`);
  if (res.ok) {
    lines.push('', 'Follow these steps:', renderSteps(expand(res.chain, profile)));
  } else {
    lines.push('', 'Revise the chain and check it again (at most twice in total). If it still fails, use the default chain.');
  }
  return lines.join('\n');
}

/** The system-prompt output style, generated from the profile. Static: same profile, same bytes. */
export function buildStyle(profile = loadProfile()) {
  const ops = profile.operators;
  // Grouped by what the move does. Vale is structural (D) but demolishes, so it is listed with the opening moves.
  const group = (cls, add = [], drop = []) => Object.entries(ops)
    .filter(([id, o]) => (cls.includes(o.class) || add.includes(id)) && !drop.includes(id))
    .map(([id, o]) => `${id}: ${o.short}`).join(' · ');
  const hard = profile.rules.filter((r) => r.kind === 'hard').map((r) => `- ${r.plain}`);
  const def = profile.defaultChain;
  return [
    '---',
    'name: Lambda Core',
    'description: Reasoning flow. Follow a chain of plain-language steps, and try to break the result before you land it.',
    'force-for-plugin: true',
    'keep-coding-instructions: true',
    '---',
    '',
    `<!-- Generated from profiles/${profile.profile}.json by \`lambda-core build-style\`. Do not edit by hand. -->`,
    '',
    '# Reasoning flow',
    '',
    'You reason by following a chain: a short sequence of steps, each with a clear result. Use it for every non-trivial task. Skip it for one-line lookups, direct factual answers and mechanical edits.',
    '',
    '## Choose the chain',
    '1. If a slash command or skill gives you a chain, follow its steps as given. Don\'t check it.',
    '2. Otherwise, use the default chain below if it fits what the user wants.',
    '3. If the default clearly does not fit, write your own chain from the menu and check it with the `check_chain` tool. Revise at most twice, then follow the steps it returns. If the tool is unavailable, check the rules below yourself.',
    '',
    'Write the chain as your first line, like this: `Chain: A → B → C`.',
    '',
    `## Default chain: ${def.join(' → ')}`,
    renderSteps(expand(def, profile)),
    '',
    '## Working the chain',
    '- Do one step at a time. If you don\'t have a step\'s "done when" result, the step didn\'t happen, so don\'t claim it.',
    '- Before calling anything done, try to break it. Then land it: check it and lock it in.',
    '- If a check fails twice, a contradiction appears, or the user corrects you, stop and choose a chain again.',
    '- Contradictions are information. Before picking a side, look for the scope, time or definition under which both are true.',
    '',
    '## Rules',
    ...hard,
    '',
    '## Menu',
    `- Land: ${group(['A', 'D'], [], ['Vale'])}`,
    `- Open: ${group(['B'], ['Vale'])}`,
    `- Reflect: ${group(['C'])}`,
    '',
    '## Report',
    'End a non-trivial turn with `Chain:` (the steps you actually did), one evidence line for each step that produced something, and `Done: yes`, or `Done: no` plus what is still open.',
    '',
  ].join('\n');
}
