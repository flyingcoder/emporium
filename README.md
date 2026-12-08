# Emporium

A personal plugin marketplace that works in both **Claude Code** and **Cursor** from a single repository.

Each plugin lives once under `plugins/` and is listed in two catalogs:

| Tool | Catalog | Plugin manifest |
| --- | --- | --- |
| Claude Code | `.claude-plugin/marketplace.json` | `plugins/<name>/.claude-plugin/plugin.json` |
| Cursor | `.cursor-plugin/marketplace.json` | `plugins/<name>/.cursor-plugin/plugin.json` |

## Plugins

| Plugin | What it does |
| --- | --- |
| [`lambda-core`](plugins/lambda-core) | Plan-then-build skill, `/review-diff` command, code-reviewer agent, baseline rules |

## Install

### Claude Code

```bash
# From a local clone
claude plugin marketplace add /path/to/emporium
# …or once pushed to GitHub
claude plugin marketplace add flyingcoder/emporium

claude plugin install lambda-core@emporium
```

Inside a session, `/plugin marketplace add …` and `/plugin` do the same. After editing a plugin locally, run `/reload-plugins`.

### Cursor

- **Local testing:** copy or symlink a plugin folder into `~/.cursor/plugins/local/`, e.g.
  `ln -s "$PWD/plugins/lambda-core" ~/.cursor/plugins/local/lambda-core`, then reload Cursor.
- **Team / shared:** push this repo to GitHub and import it as a team marketplace from the Cursor dashboard; Cursor reads `.cursor-plugin/marketplace.json`.

See [docs/installing.md](docs/installing.md) for details.

## Add a plugin

```bash
scripts/new-plugin.sh my-plugin "One-line description"
# edit plugins/my-plugin/…
scripts/validate.sh
```

See [docs/adding-a-plugin.md](docs/adding-a-plugin.md) and [docs/compatibility.md](docs/compatibility.md).

## Cognitive architecture

Emporium's core reasoning layer follows the Λ-Engine architecture: 20 Controlled Rupture Operators, with contradiction treated as fuel rather than as an error. The specification, its lineage, and the plugin enforcement design are in [docs/cognitive-architecture/](docs/cognitive-architecture/README.md).

## Layout

```text
emporium/
├── .claude-plugin/marketplace.json   # Claude Code catalog
├── .cursor-plugin/marketplace.json   # Cursor catalog
├── plugins/<name>/                   # one folder per plugin
│   ├── .claude-plugin/plugin.json
│   ├── .cursor-plugin/plugin.json
│   ├── skills/<skill>/SKILL.md       # both tools
│   ├── commands/*.md                 # both tools
│   ├── agents/*.md                   # both tools
│   ├── rules/*.mdc                   # Cursor only
│   └── README.md
├── templates/plugin/                 # scaffold used by new-plugin.sh
├── scripts/                          # new-plugin.sh, validate.sh
├── docs/                             # how-tos and compatibility notes
├── AGENTS.md                         # instructions for AI agents working here
└── CLAUDE.md                         # imports AGENTS.md for Claude Code
```

## License

MIT
