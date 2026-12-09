# Reasoning flow: implementation plan

Implements [SPEC §5.6](SPEC.md#56-reasoning-flow-guidance-layer-decision-2026-12-09). Status: **proposed**, 2026-12-09.

## The flow being built

```
prompt → understand intent
   ├─ slash command with a chain (/halira, /challenge) → predefined instructions ─┐
   ├─ no command, default fits → default chain Telo→Kata→Non→Ortho→Latch ─────────┤
   └─ no command, default doesn't fit → generate chain → check_chain              │
        → rethink (max 2) → expand chain to instructions ─────────────────────────┤
                                                                                  ▼
                                               execute → attack → land → report
```

Guidance only: nothing here blocks or gates. The finalisation gate (SPEC §4.4) is untouched.

## Steps

### 0. Related, but not a blocker: hooks must fire

The reasoning flow itself is delivered through the system prompt (step 2), so it doesn't depend on hooks. The finalisation gate and the `check_chain` call log still do.

On 2026-12-09, a live jarvis session recorded no events, while running the hook by hand worked. The installed cache is 0.3.0 and `main` is 0.3.1.

- Find out why the plugin's hooks don't load, and reinstall at the current version.
- **Done when:** a fresh live session writes `~/.cache/lambda-core/sessions/<id>.events.jsonl`.

### 1. Flow library: `lib/flow/`

`profile.mjs`:
- `loadProfile()`: read and validate `profiles/default.json`.
- `expand(chain)`: chain → numbered plain steps (`do` + `doneWhen`).
- `check(chain)`: H1–H5, ends on a landing step, contains an attack, λ_eff and its band. It returns plain guidance: the rule broken, a legal alternative, the band in words.

Data: vendor the 20×20 skeleton magnitudes from `RecursivePraxis/src/assets/commutator_skeleton.json` (v2.1.0, RP `f917249`) as `profiles/default.skeleton.json`.

Tests, in `tests/flow.test.mjs`:
- λ_eff reproduces every reference value in lineage 04 §2.
- Every chain in the profile and in every command is legal.
- The legacy illegal chains in lineage 08 §C are rejected.
- `expand()` matches a golden output.

**Done when:** the tests pass and `scripts/validate.sh` passes.

### 2. Identity in the system prompt (output style)

Ship `output-styles/lambda-core.md`, a plugin output style with this frontmatter:

```yaml
name: Lambda Core
description: Reasoning flow: follow a chain of plain-language steps, attack before landing.
force-for-plugin: true          # on automatically whenever the plugin is enabled
keep-coding-instructions: true  # keep Claude Code's default engineering instructions
```

The body is generated from the profile by `bin/lambda-core.mjs build-style`:
- the flow (the 3 trigger paths, as above);
- the default chain, expanded to plain steps;
- the menu (ID: one plain line each);
- the rules in plain words;
- the report format.

Target: 40 lines or fewer. The file is static (good for the prompt cache) and committed.

Its delivery doesn't depend on hooks.

To turn the flow off, disable the plugin. There is no per-project switch, because a forced style overrides the user's choice.

**Known trade-off:** the style replaces any output style the user had selected. If another enabled plugin also forces a style, the first one loaded wins.

**Done when:**
- a test checks that the committed style equals `build-style` output (no drift from the profile);
- the test checks the size limit;
- the test checks that the frontmatter has both fields.

### 3. `check_chain` MCP tool

- `mcp/server.mjs`: a minimal stdio JSON-RPC server (`initialize`, `tools/list`, `tools/call`), Node only, no npm dependencies.
- One tool: `check_chain({ chain: "Telo → Kata → ..." })`. It returns `check()` plus `expand()`.
- Its description tells the agent when to use it: "only for a chain you generated yourself; predefined and default chains are already checked".
- Register it in `.mcp.json` (`${CLAUDE_PLUGIN_ROOT}`) and Cursor `mcp.json` (`${CURSOR_PLUGIN_ROOT}`), per AGENTS.md rule 6.
- Each call is appended to the attestation log. This is measurement only.

**Done when:** a scripted JSON-RPC session lists the tool and returns correct results for one legal chain and one illegal chain.

### 4. Predefined chains as slash commands

Each command file declares its chain in frontmatter (`chain:`) and writes the expanded instructions in its body.

`/lambda-core:halira` and `/lambda-core:challenge` ship as **boilerplate**: a file with frontmatter (`description`, plus an empty `chain:`) and a placeholder body. Their chains and instructions are defined later by the maintainer.

The test from step 1 parses `chain:` from every command:
- A command with a chain must pass the check, and its body must match `expand(chain)`. That's how predefined chains are "checked at authoring time".
- A command with an empty `chain:` is reported as "not defined yet" and skipped. It does not fail the test.

**Done when:** both boilerplate files exist, `scripts/validate.sh` passes (frontmatter is present), and the test handles both a defined chain (a fixture) and an empty one.

### 5. Release

- README: add a reasoning flow section.
- Bump `version` to 0.4.0 in both `plugin.json` files.
- Run `scripts/validate.sh` and `claude plugin validate .`.
- Live check with the recipe in the maintainer notes:
  - the identity appears in context;
  - the boilerplate commands load;
  - the agent calls `check_chain` on a chain it generated.

## Out of scope

- Enforcement of any kind on the chain.
- A per-turn reminder. It can be added later if adherence drops in long sessions.
- The Cursor adapter for the identity. Cursor would need an `alwaysApply` rule; it follows the SPEC Phase 5 adapter work.

## Open

1. The chains and instructions for `/halira` and `/challenge` are deferred; the maintainer will define them later.

Decided 2026-12-09:
- The reasoning flow is on automatically whenever the plugin is enabled.
- It is delivered through the system prompt (a forced plugin output style), not hooks.
