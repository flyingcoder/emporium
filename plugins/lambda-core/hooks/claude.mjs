#!/usr/bin/env node
// Claude Code hook entry point: `node claude.mjs <HookEvent>` with the hook payload on stdin.
// Fails open: any internal error is logged and the hook exits 0 with no output.
import { readFileSync } from 'node:fs';
import { handle } from '../lib/runtime/claude.mjs';
import { attest } from '../lib/runtime/store.mjs';

let payload = {};
try {
  const raw = readFileSync(0, 'utf8');
  payload = raw.trim() ? JSON.parse(raw) : {};
} catch (e) {
  attest({ hook: process.argv[2], error: `unparseable payload: ${e.message}`, failOpen: true });
  process.exit(0);
}

const hookEvent = process.argv[2] || payload.hook_event_name;
try {
  const out = handle(hookEvent, payload);
  if (out) process.stdout.write(JSON.stringify(out));
} catch (e) {
  attest({ hook: hookEvent, session: payload.session_id, error: String(e && e.stack ? e.stack : e), failOpen: true });
}
process.exit(0);
