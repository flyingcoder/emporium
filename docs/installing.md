# Installing Operium

## Claude Code

```bash
claude plugin marketplace add /absolute/path/to/operium   # local clone
claude plugin marketplace add flyingcoder/emporium              # GitHub
claude plugin install operium-core@operium
claude plugin list
```

- Local-path marketplaces read files in place: edits apply on the next session or `/reload-plugins`.
- Update a hosted marketplace: `claude plugin marketplace update operium`.
- Remove: `claude plugin marketplace remove operium` (also uninstalls its plugins).
- Auto-register on every machine via settings:
  ```json
  {
    "extraKnownMarketplaces": {
      "operium": { "source": { "source": "github", "repo": "flyingcoder/emporium" } }
    },
    "enabledPlugins": { "operium-core@operium": true }
  }
  ```

## Cursor

- **Local:** symlink each plugin into `~/.cursor/plugins/local/`:
  ```bash
  mkdir -p ~/.cursor/plugins/local
  ln -s "$PWD/plugins/operium-core" ~/.cursor/plugins/local/operium-core
  ```
  Reload the Cursor window to pick up changes.
- **Team marketplace:** push the repo to GitHub and import it from the Cursor dashboard's plugin/marketplace settings. Cursor reads `.cursor-plugin/marketplace.json` and resolves sources under `plugins/`.
