# AGENTS.md

Instructions for AI coding agents (Claude Code, Cursor, and others) working in this repository.

## What this repo is

Emporium is a **personal plugin marketplace** that serves both Claude Code and Cursor.
It contains no application code — only plugin manifests and the Markdown/JSON components
those tools load (skills, commands, agents, rules, hooks, MCP configs).

## Key files

- `.claude-plugin/marketplace.json` — Claude Code catalog. Plugin `source` is `./plugins/<name>`.
- `.cursor-plugin/marketplace.json` — Cursor catalog. `metadata.pluginRoot` is `plugins`, so `source` is the bare `<name>`.
- `plugins/<name>/.claude-plugin/plugin.json` and `plugins/<name>/.cursor-plugin/plugin.json` — per-tool manifests.
- `templates/plugin/` — scaffold copied by `scripts/new-plugin.sh`.
- `docs/compatibility.md` — what each tool supports and where formats differ. Read it before adding hooks or MCP servers.

## Rules

1. **Every plugin is listed in both catalogs** unless it is deliberately single-tool; if so, say so in its README.
2. **Names must agree:** folder name = `name` in both `plugin.json` files = `name` in both marketplace entries. Lowercase kebab-case.
3. **Paths:** Claude sources start with `./` and never contain `..`. Don't reference files outside the plugin folder.
4. **Frontmatter:** every `SKILL.md`, agent, command, and rule starts with YAML frontmatter including `description` (skills and agents also need `name`). The `description` is what the agent uses to decide when to load it — make it specific.
5. **Hooks:** do not create `hooks/hooks.json` — Claude and Cursor use different formats at that default path. Use `hooks/claude-hooks.json` and `hooks/cursor-hooks.json` and point each manifest's `hooks` field at its own file.
6. **MCP:** Claude reads `.mcp.json`, Cursor reads `mcp.json`. Use `${CLAUDE_PLUGIN_ROOT}` / `${CURSOR_PLUGIN_ROOT}` for paths. Never commit secrets — use env-var placeholders.
7. **Versioning:** bump `version` in both `plugin.json` files when a plugin's behavior changes; Claude Code uses it to decide when installed copies update.
8. **Always run `scripts/validate.sh`** after changes and fix every error before committing. If the Claude CLI is available, also run `claude plugin validate .`.

## Common tasks

- New plugin: `scripts/new-plugin.sh <name> "<description>"`, then delete unused example components.
- New skill in an existing plugin: `plugins/<name>/skills/<skill-name>/SKILL.md`.
- Remove a plugin: delete its folder **and** its entries in both marketplace files.

## Commits

Conventional, imperative messages scoped by plugin, e.g. `feat(emporium-core): add review-diff command`.
