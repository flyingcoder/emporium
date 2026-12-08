# Adding a plugin

1. Scaffold it:
   ```bash
   scripts/new-plugin.sh my-plugin "One-line description"
   ```
   This copies `templates/plugin/` to `plugins/my-plugin/`, fills in the name/description,
   and appends an entry to both marketplace files.
2. Delete example components you don't need, then write your own:
   - Skill → `skills/<skill-name>/SKILL.md`
   - Command → `commands/<command>.md`
   - Agent → `agents/<agent>.md`
   - Cursor rule → `rules/<rule>.mdc`
   - Hooks / MCP → read [compatibility.md](compatibility.md) first
3. Update the plugin's `README.md` and the plugin table in the root `README.md`.
4. Validate:
   ```bash
   scripts/validate.sh
   claude plugin validate .   # if the Claude CLI is available
   ```
5. Test locally (see [installing.md](installing.md)), then commit.

## Releasing a change

Bump `version` in **both** `plugin.json` files. Claude Code users pick up the new version on
`claude plugin marketplace update emporium` (or auto-update); Cursor picks it up on the next sync.
