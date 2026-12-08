#!/usr/bin/env bash
# Validate the Emporium marketplace for both Claude Code and Cursor.
# Checks JSON syntax, manifest/entry name agreement, sources, and component frontmatter.
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
command -v jq >/dev/null || { echo "jq is required." >&2; exit 1; }

errors=0
err()  { echo "  ✗ $*"; errors=$((errors+1)); }
ok()   { echo "  ✓ $*"; }

echo "Marketplace manifests"
for m in .claude-plugin/marketplace.json .cursor-plugin/marketplace.json; do
  if ! jq empty "$m" 2>/dev/null; then err "$m: invalid JSON"; continue; fi
  for k in name owner.name plugins; do
    [[ "$(jq -r ".$k // empty" "$m")" ]] || err "$m: missing $k"
  done
  ok "$m"
done

CLAUDE_M=.claude-plugin/marketplace.json
CURSOR_M=.cursor-plugin/marketplace.json
CURSOR_ROOT="$(jq -r '.metadata.pluginRoot // "."' "$CURSOR_M")"

echo "Plugins"
for dir in plugins/*/; do
  name="$(basename "$dir")"
  echo " $name"
  for kind in claude cursor; do
    pj="$dir.$kind-plugin/plugin.json"
    if [[ ! -f "$pj" ]]; then err "missing $pj"; continue; fi
    jq empty "$pj" 2>/dev/null || { err "$pj: invalid JSON"; continue; }
    [[ "$(jq -r .name "$pj")" == "$name" ]] || err "$pj: name must equal folder name '$name'"
  done

  csrc="$(jq -r --arg n "$name" '.plugins[] | select(.name==$n) | .source' "$CLAUDE_M")"
  [[ "$csrc" == "./plugins/$name" ]] || err "$CLAUDE_M: entry '$name' missing or source != ./plugins/$name"
  usrc="$(jq -r --arg n "$name" '.plugins[] | select(.name==$n) | .source' "$CURSOR_M")"
  [[ -n "$usrc" && -d "$CURSOR_ROOT/$usrc" ]] || err "$CURSOR_M: entry '$name' missing or source doesn't resolve"

  # Shared default hooks path is ambiguous: formats differ between tools.
  [[ -f "$dir/hooks/hooks.json" ]] && err "$dir/hooks/hooks.json: use claude-hooks.json / cursor-hooks.json (see docs/compatibility.md)"

  while IFS= read -r -d '' f; do
    head -1 "$f" | grep -q '^---$' || { err "$f: missing YAML frontmatter"; continue; }
    grep -q '^description:' "$f" || err "$f: frontmatter missing description"
  done < <(find "$dir" \( -path '*/skills/*/SKILL.md' -o -path '*/agents/*.md' -o -path '*/commands/*.md' -o -path '*/rules/*.mdc' \) -print0)

  # Plugin test suites (node:test), when present.
  if compgen -G "$dir/tests/*.test.mjs" >/dev/null; then
    if node --test "$dir"tests/*.test.mjs >/dev/null 2>&1; then ok "${dir}tests"; else err "${dir}tests: failing (run: node --test ${dir}tests/*.test.mjs)"; fi
  fi
done

# Entries pointing at plugins that don't exist.
for m in "$CLAUDE_M" "$CURSOR_M"; do
  for n in $(jq -r '.plugins[].name' "$m"); do
    [[ -d "plugins/$n" ]] || err "$m: entry '$n' has no plugins/$n folder"
  done
done

echo
if (( errors )); then echo "✗ $errors problem(s) found"; exit 1; fi
echo "✔ Validation passed"
