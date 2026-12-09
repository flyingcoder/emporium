#!/usr/bin/env node
// Lambda Core MCP server (stdio, newline-delimited JSON-RPC 2.0). No dependencies.
// One tool: check_chain (SPEC §5.6). Guidance only: it never blocks anything.
// Each call is appended to the attestation log for measurement. The record holds operator IDs only.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { PLUGIN_ROOT, checkChain, renderCheck } from '../lib/flow/profile.mjs';
import { attest } from '../lib/runtime/store.mjs';

const VERSION = JSON.parse(readFileSync(join(PLUGIN_ROOT, '.claude-plugin', 'plugin.json'), 'utf8')).version;
const TOOL = {
  name: 'check_chain',
  description:
    'Check a reasoning chain you generated yourself (Lambda Core reasoning flow). Pass operator IDs from the menu, ' +
    'for example "Retro → Non → Weave → Ortho → Latch". Returns whether it is valid, how to fix it if not, and the ' +
    'chain expanded into plain steps to follow. Do not use it for the default chain or for chains given by a slash command or skill.',
  inputSchema: {
    type: 'object',
    properties: { chain: { type: 'string', description: 'Operator IDs separated by → (or ∘, ->, comma).' } },
    required: ['chain'],
    additionalProperties: false,
  },
};

const send = (msg) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...msg }) + '\n');

function handle(req) {
  const { id, method, params = {} } = req;
  switch (method) {
    case 'initialize':
      return {
        protocolVersion: params.protocolVersion || '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'lambda-core', version: VERSION },
      };
    case 'ping':
      return {};
    case 'tools/list':
      return { tools: [TOOL] };
    case 'tools/call': {
      if (params.name !== TOOL.name) throw Object.assign(new Error(`Unknown tool: ${params.name}`), { code: -32602 });
      const input = params.arguments?.chain;
      if (typeof input !== 'string') throw Object.assign(new Error('Argument "chain" (string) is required.'), { code: -32602 });
      const res = checkChain(input);
      attest({ tool: 'check_chain', chain: res.chain, ok: res.ok, rules: res.errors.map((e) => e.rule), lambdaEff: res.lambdaEff });
      return { content: [{ type: 'text', text: renderCheck(res) }], isError: false };
    }
    default:
      if (id === undefined) return undefined; // notification (e.g. notifications/initialized): no reply
      throw Object.assign(new Error(`Method not found: ${method}`), { code: -32601 });
  }
}

const rl = createInterface({ input: process.stdin });
rl.on('line', (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    send({ id: null, error: { code: -32700, message: 'Parse error' } });
    return;
  }
  try {
    const result = handle(req);
    if (req.id !== undefined && result !== undefined) send({ id: req.id, result });
  } catch (e) {
    if (req.id !== undefined) send({ id: req.id, error: { code: e.code || -32603, message: e.message } });
  }
});
