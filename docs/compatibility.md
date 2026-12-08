# Claude Code ↔ Cursor compatibility

| Component | Location in plugin | Claude Code | Cursor | Notes |
| --- | --- | --- | --- | --- |
| Skills | `skills/<name>/SKILL.md` | ✅ | ✅ | Same format: frontmatter `name`, `description`. Claude invokes as `/<plugin>:<skill>`. |
| Commands | `commands/*.md` | ✅ | ✅ | Markdown prompt. `$ARGUMENTS` is Claude-specific. |
| Agents | `agents/*.md` | ✅ | ✅ | Frontmatter `name`, `description`; body is the system prompt. Claude also accepts `tools`, `model`. |
| Rules | `rules/*.mdc` | ❌ ignored | ✅ | Frontmatter `description`, `globs`, `alwaysApply`. |
| Hooks | see below | ✅ | ✅ | **Formats differ.** |
| MCP servers | `.mcp.json` / `mcp.json` | ✅ `.mcp.json` | ✅ `mcp.json` | Same `mcpServers` shape; different filename and root variable. |
| Output styles, themes, LSP | various | ✅ | ❌ | Claude-only. |

## Hooks

Both tools default to `hooks/hooks.json` but use different event names and schemas
(Claude: `PreToolUse`, `PostToolUse`, `Stop`, … with matcher arrays; Cursor: `afterFileEdit`,
`sessionEnd`, … with `command` entries). Keep them separate:

```text
hooks/claude-hooks.json
hooks/cursor-hooks.json
```

```jsonc
// .claude-plugin/plugin.json
{ "hooks": "./hooks/claude-hooks.json" }
// .cursor-plugin/plugin.json
{ "hooks": "./hooks/cursor-hooks.json" }
```

Scripts referenced by hooks should use `${CLAUDE_PLUGIN_ROOT}` (Claude) or `${CURSOR_PLUGIN_ROOT}` (Cursor).

## MCP servers

```json
{
  "mcpServers": {
    "my-server": {
      "command": "node",
      "args": ["${CLAUDE_PLUGIN_ROOT}/server/index.js"],
      "env": { "API_KEY": "${MY_API_KEY}" }
    }
  }
}
```

Save that as `.mcp.json`, and a copy using `${CURSOR_PLUGIN_ROOT}` as `mcp.json`. Secrets stay in
environment variables (Cursor: declare them under `variables` in its `plugin.json`).

## References

- Claude Code: https://code.claude.com/docs/en/plugin-marketplaces and https://code.claude.com/docs/en/plugins/marketplace-reference
- Cursor: https://cursor.com/docs/plugins and https://cursor.com/docs/reference/plugins
