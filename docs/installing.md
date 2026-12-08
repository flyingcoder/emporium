# Installing Emporium

## Claude Code

```bash
claude plugin marketplace add /absolute/path/to/emporium   # local clone
claude plugin marketplace add flyingcoder/emporium              # GitHub
claude plugin install emporium-core@emporium
claude plugin list
```

- Local-path marketplaces read files in place: edits apply on the next session or `/reload-plugins`.
- Update a hosted marketplace: `claude plugin marketplace update emporium`.
- Remove: `claude plugin marketplace remove emporium` (also uninstalls its plugins).
- Auto-register on every machine via settings:
  ```json
  {
    "extraKnownMarketplaces": {
      "emporium": { "source": { "source": "github", "repo": "flyingcoder/emporium" } }
    },
    "enabledPlugins": { "emporium-core@emporium": true }
  }
  ```

## Cursor

- **Local:** symlink each plugin into `~/.cursor/plugins/local/`:
  ```bash
  mkdir -p ~/.cursor/plugins/local
  ln -s "$PWD/plugins/emporium-core" ~/.cursor/plugins/local/emporium-core
  ```
  Reload the Cursor window to pick up changes.
- **Team marketplace:** push the repo to GitHub and import it from the Cursor dashboard's plugin/marketplace settings. Cursor reads `.cursor-plugin/marketplace.json` and resolves sources under `plugins/`.
