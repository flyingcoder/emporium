![Emporium — AI agent plugin marketplace](docs/assets/cover.png)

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
| [`lambda-core`](plugins/lambda-core) | Lambda Core: evidence-gated completion — loop/conflict detection, verified done-claims and commits (Claude Code; Cursor planned) |
| [`praxis`](plugins/praxis) | Plan-then-build skill, `/review-diff` command, code-reviewer agent, baseline rules |

## Install

### Claude Code

```bash
# From a local clone
claude plugin marketplace add /path/to/emporium
# …or once pushed to GitHub
claude plugin marketplace add flyingcoder/emporium

claude plugin install praxis@emporium
claude plugin install lambda-core@emporium   # default level: observe
```

Inside a session, `/plugin marketplace add …` and `/plugin` do the same. After editing a plugin locally, run `/reload-plugins`.

### Cursor

- **Local testing:** copy or symlink a plugin folder into `~/.cursor/plugins/local/`, e.g.
  `ln -s "$PWD/plugins/praxis" ~/.cursor/plugins/local/praxis`, then reload Cursor.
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

Lambda Core is Emporium's cognitive architecture for coding agents: it derives the agent's working condition from observable evidence and lets work be declared done only when that evidence supports it.

- [docs/lambda-core/SPEC.md](docs/lambda-core/SPEC.md) is the normative specification.
- [docs/lineage/](docs/lineage/README.md) is the non-normative history: the Λ-Engine operators, RecursivePraxis's formal model, and the research behind both.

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
