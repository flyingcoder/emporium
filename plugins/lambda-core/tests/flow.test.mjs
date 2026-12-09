// Reasoning flow (SPEC §5.6): profile, chain checks, expansion, the generated output style,
// predefined command chains, and the check_chain MCP server.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  PLUGIN_ROOT, STYLE_PATH, buildStyle, checkChain, expand, lambdaEff, loadProfile, parseChain, renderSteps,
} from '../lib/flow/profile.mjs';

const p = loadProfile();

test('profile loads: 20 operators, skeleton pinned, λ values from formalism v2.0.0', () => {
  assert.equal(Object.keys(p.operators).length, 20);
  assert.equal(p.skeletonSource.version, 'v2.1.0');
  assert.equal(p.operators.Non.lambda, 0.9);
  assert.equal(p.operators.Telo.lambda, 0.25);
  assert.deepEqual(p.defaultChain, ['Telo', 'Kata', 'Non', 'Ortho', 'Latch']);
});

test('λ_eff reproduces every reference value in lineage 04 §2', () => {
  const ref = {
    'Kata,Weave,Latch': 0.31, 'Ortho,Kata,Latch': 0.47, 'Telo,Pro,Kata,Latch': 0.48,
    'Telo,Kata,Ortho,Pro,Latch': 0.472, 'Retro,Ortho,Kata,Latch': 0.463, 'Telo,Non,Ortho,Latch': 0.613,
    'Telo,Kata,Non,Ortho,Latch': 0.61, 'Retro,Ana,Weave': 0.69, 'Retro,Non,Weave,Ortho,Latch': 0.605,
    'Para,Ana,Weave': 0.64, 'Para,Ana,Pro': 0.725, 'Braid,Weave': 0.48, 'Para,Ana,Seed': 0.54,
    'Bind,Kata,Latch': 0.47, 'Seed,Axis,Meta,Weave,Para,Ortho,Bind': 0.612,
    'Seed,Axis,Retro,Weave,Para,Ortho,Bind': 0.545,
  };
  for (const [c, v] of Object.entries(ref)) {
    const got = lambdaEff(c.split(','), p);
    assert.ok(Math.abs(got - v) < 0.0015, `${c}: got ${got.toFixed(4)}, expected ${v}`);
  }
  assert.equal(lambdaEff(['Telo'], p), 0);
});

test('every chain in the profile passes the hard rules', () => {
  for (const [where, c] of Object.entries(p.chains)) {
    const r = checkChain(c);
    assert.ok(r.ok, `${where}: ${JSON.stringify(r.errors)}`);
  }
});

test('legacy illegal chains (lineage 08 §C) are rejected with the right rule', () => {
  const rules = (c) => checkChain(c).errors.map((e) => e.rule);
  assert.deepEqual(rules('Seed∘Axis∘Meta∘Weave∘Non∘Para∘Ortho∘Bind'), ['H3']); // C2
  assert.deepEqual(rules('Meta∘Non'), ['H2']); // C3
  assert.deepEqual(rules('Seed∘Non∘Weave∘Non∘Para∘Ana'), ['H3', 'H4']); // C4
  assert.deepEqual(rules('Vale∘Non∘Para'), ['H5', 'H3']); // C5
  assert.deepEqual(rules('Kata∘Vale'), ['H5']); // Vale is never terminal
  assert.deepEqual(rules('Meta→Meta→Meta→Weave'), ['H1']);
});

test('fixes name a legal alternative, and the fixed chain passes', () => {
  const bad = checkChain('Telo → Meta → Non → Ortho → Latch');
  assert.equal(bad.ok, false);
  assert.match(bad.errors[0].fix, /Para or Retro/);
  assert.ok(checkChain('Telo → Meta → Retro → Ortho → Latch').ok);
});

test('warnings: open ending, no attack, three opening moves, heat', () => {
  const w = (c) => checkChain(c).warnings.map((x) => x.rule);
  assert.ok(w('Telo → Kata → Non').includes('LAND'));
  assert.ok(w('Retro → Ana → Weave').includes('ATTACK'));
  assert.ok(!w('Meta → Para → Weave').includes('ATTACK')); // reframed attack after Meta counts
  assert.ok(w('Para → Ana → Flux → Weave').includes('S2'));
  assert.ok(!w('Para → Ana → Flux → Weave').includes('HEAT')); // λ_eff 0.677: target band
  assert.ok(w('Ana → Non → Weave').includes('HEAT')); // λ_eff ≈ 0.77: high
  assert.equal(checkChain('Ana → Non → Weave').band, 'high');
  assert.ok(checkChain('Telo → Kata → Non → Ortho → Latch').ok);
});

test('parsing: separators, case, "Chain:" prefix, + and unknown IDs', () => {
  assert.deepEqual(parseChain('Chain: telo -> KATA, non ∘ Ortho → latch', p).chain, p.defaultChain);
  assert.match(parseChain('Telo + Kata', p).error, /not \+/);
  assert.match(parseChain('Telo → Think', p).error, /Unknown step\(s\): Think/);
  assert.equal(checkChain('').errors[0].rule, 'PARSE');
});

test('expand: chain → plain numbered steps from the profile', () => {
  const steps = expand(['Telo', 'Non'], p);
  assert.deepEqual(steps.map((s) => s.step), [1, 2]);
  assert.equal(steps[1].do, p.operators.Non.do);
  assert.match(renderSteps(steps), /^1\. State in one sentence .* Done when: The goal sentence is written\.\n2\. Try to break/);
});

test('output style: committed file equals build output, forced on, keeps coding instructions, compact', () => {
  const have = readFileSync(STYLE_PATH, 'utf8');
  assert.equal(have, buildStyle(p), 'output-styles/lambda-core.md is stale: run node bin/lambda-core.mjs build-style');
  const fm = have.split('---')[1];
  assert.match(fm, /^force-for-plugin: true$/m);
  assert.match(fm, /^keep-coding-instructions: true$/m);
  assert.match(fm, /^description: \S/m);
  const body = have.split('---').slice(2).join('---');
  const nonEmpty = body.split('\n').filter((l) => l.trim()).length;
  assert.ok(nonEmpty <= 40, `style body has ${nonEmpty} non-empty lines (limit 40)`);
  for (const id of Object.keys(p.operators)) assert.ok(body.includes(`${id}: `), `menu is missing ${id}`);
  assert.ok(body.includes(renderSteps(expand(p.defaultChain, p))));
});

/** Read `chain:` from a command's frontmatter. Returns '' when present but empty, null when absent. */
const commandChain = (text) => {
  const fm = text.startsWith('---') ? text.split('---')[1] : '';
  const m = fm.match(/^chain:[ \t]*(.*)$/m);
  return m ? m[1].trim() : null;
};

const checkCommand = (text) => {
  const chain = commandChain(text);
  if (chain === null) return { status: 'no-chain' };
  if (chain === '') return { status: 'not-defined' };
  const r = checkChain(chain);
  if (!r.ok) return { status: 'invalid', errors: r.errors };
  const body = text.split('---').slice(2).join('---');
  return body.includes(renderSteps(expand(r.chain, p))) ? { status: 'ok' } : { status: 'body-mismatch' };
};

test('predefined command chains: defined ones are checked, empty ones are reported as not defined', () => {
  const dir = join(PLUGIN_ROOT, 'commands');
  const seen = {};
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.md'))) {
    const res = checkCommand(readFileSync(join(dir, f), 'utf8'));
    seen[f] = res.status;
    assert.ok(['ok', 'not-defined', 'no-chain'].includes(res.status), `${f}: ${JSON.stringify(res)}`);
  }
  assert.equal(seen['halira.md'], 'not-defined');
  assert.equal(seen['challenge.md'], 'not-defined');

  // Fixtures for the defined path.
  const good = `---\ndescription: x\nchain: Telo → Non → Ortho → Latch\n---\n\n${renderSteps(expand(['Telo', 'Non', 'Ortho', 'Latch'], p))}\n`;
  assert.equal(checkCommand(good).status, 'ok');
  assert.equal(checkCommand(good.replace('Telo → Non', 'Meta → Non')).status, 'invalid');
  assert.equal(checkCommand(good.replace(/Done when/g, 'When')).status, 'body-mismatch');
});

test('check_chain MCP server: initialize, list, call (valid and invalid), logs the call', () => {
  const home = mkdtempSync(join(tmpdir(), 'lambda-core-mcp-'));
  const msgs = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'tools/list' },
    { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'check_chain', arguments: { chain: 'Retro → Non → Weave → Ortho → Latch' } } },
    { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'check_chain', arguments: { chain: 'Meta → Non' } } },
    { jsonrpc: '2.0', id: 5, method: 'nope' },
  ];
  const r = spawnSync(process.execPath, [join(PLUGIN_ROOT, 'mcp', 'server.mjs')], {
    input: msgs.map((m) => JSON.stringify(m)).join('\n') + '\n',
    env: { ...process.env, LAMBDA_CORE_HOME: home },
    encoding: 'utf8',
    timeout: 10000,
  });
  const out = r.stdout.trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(out.map((m) => m.id), [1, 2, 3, 4, 5]); // no reply to the notification
  assert.equal(out[0].result.serverInfo.name, 'lambda-core');
  assert.deepEqual(out[1].result.tools.map((t) => t.name), ['check_chain']);
  assert.match(out[2].result.content[0].text, /^✓ Chain is valid[\s\S]*Follow these steps:\n1\. Work backward/);
  assert.match(out[3].result.content[0].text, /^✗ Chain needs revision[\s\S]*H2/);
  assert.equal(out[4].error.code, -32601);
  const log = readFileSync(join(home, 'log.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(log.map((x) => [x.tool, x.ok]), [['check_chain', true], ['check_chain', false]]);
});
