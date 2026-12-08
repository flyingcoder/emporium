#!/usr/bin/env bash
# Scaffold a new plugin from templates/plugin and register it in both marketplaces.
# Usage: scripts/new-plugin.sh <plugin-name> "<description>"
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
NAME="${1:-}"; DESC="${2:-}"

if [[ -z "$NAME" || -z "$DESC" ]]; then
  echo "Usage: $0 <plugin-name> \"<description>\"" >&2; exit 1
fi
if [[ ! "$NAME" =~ ^[a-z0-9]([a-z0-9-]*[a-z0-9])?$ ]]; then
  echo "Plugin name must be lowercase kebab-case (e.g. my-plugin)." >&2; exit 1
fi
command -v jq >/dev/null || { echo "jq is required." >&2; exit 1; }

DEST="$ROOT/plugins/$NAME"
[[ -e "$DEST" ]] && { echo "plugins/$NAME already exists." >&2; exit 1; }

cp -R "$ROOT/templates/plugin" "$DEST"

# Fill placeholders (description escaped for JSON and sed).
DESC_JSON="$(jq -Rn --arg d "$DESC" '$d' | sed 's/^"//; s/"$//')"
DESC_SED="$(printf '%s' "$DESC_JSON" | sed 's/[&|\\]/\\&/g')"
find "$DEST" -type f \( -name '*.json' -o -name '*.md' \) -print0 |
  while IFS= read -r -d '' f; do
    sed -i.bak "s|__PLUGIN_NAME__|$NAME|g; s|__PLUGIN_DESCRIPTION__|$DESC_SED|g" "$f" && rm "$f.bak"
  done

tmp="$(mktemp)"
jq --arg n "$NAME" --arg d "$DESC" \
  '.plugins += [{name:$n, source:("./plugins/" + $n), description:$d}]' \
  "$ROOT/.claude-plugin/marketplace.json" > "$tmp" && mv "$tmp" "$ROOT/.claude-plugin/marketplace.json"
jq --arg n "$NAME" --arg d "$DESC" \
  '.plugins += [{name:$n, source:$n, description:$d}]' \
  "$ROOT/.cursor-plugin/marketplace.json" > "$tmp" && mv "$tmp" "$ROOT/.cursor-plugin/marketplace.json"

echo "Created plugins/$NAME and registered it in both marketplaces."
echo "Next: edit its components, then run scripts/validate.sh"
