#!/bin/bash
set -eo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

CURRENT_VERSION=$(grep '^pluginVersion' gradle.properties | cut -d'=' -f2 | tr -d ' ')
requireVersion "$CURRENT_VERSION"

LAST_TAG=$(git tag -l | grep -E '^[0-9]+\.[0-9]+\.[0-9]+$' | sort -V -r | head -n1)
requireVersion "$LAST_TAG"
LAST_COMMIT=$(resolveRef "$LAST_TAG")

OLD_LSP=$(git show "$LAST_COMMIT:lsp/package.json" | jq -r '.dependencies["@sap/cds-lsp"]')
requireVersion "$OLD_LSP"

CURRENT_LSP=$(jq -r '.dependencies["@sap/cds-lsp"]' lsp/package.json)
requireVersion "$CURRENT_LSP"

lsp4ij_version() {
  grep -oE "com\.redhat\.devtools\.lsp4ij:[0-9][^\"'[:space:])]*" | head -n1 | cut -d: -f2 || true
}
OLD_LSP4IJ=$(git show "$LAST_COMMIT:build.gradle" | lsp4ij_version)
if [[ -n "$OLD_LSP4IJ" ]]; then requireVersion "$OLD_LSP4IJ"; fi

CURRENT_LSP4IJ=$(lsp4ij_version < build.gradle)
requireVersion "$CURRENT_LSP4IJ"

INPUT_LSP="${1:-auto}"
if [ "$INPUT_LSP" = "auto" ]; then
  if [ "$OLD_LSP" = "$CURRENT_LSP" ]; then
    LSP_IMPACT=0
  else
    OLD_PARTS=(${OLD_LSP//./ })
    NEW_PARTS=(${CURRENT_LSP//./ })
    if [ "${OLD_PARTS[0]}" != "${NEW_PARTS[0]}" ]; then
      LSP_IMPACT=3
    elif [ "${OLD_PARTS[1]}" != "${NEW_PARTS[1]}" ]; then
      LSP_IMPACT=2
    else
      LSP_IMPACT=1
    fi
  fi
else
  LSP_IMPACT="$INPUT_LSP"
fi
if [[ ! "$LSP_IMPACT" =~ ^[0-3]$ ]]; then
  printf 'Invalid LSP impact: %s\n' "$LSP_IMPACT" >&2
  exit 1
fi
{
  printf 'current_plugin=%s\nlast_tag=%s\n' "$CURRENT_VERSION" "$LAST_TAG"
  printf 'old_lsp=%s\ncurrent_lsp=%s\n' "$OLD_LSP" "$CURRENT_LSP"
  printf 'old_lsp4ij=%s\ncurrent_lsp4ij=%s\nlsp_impact=%s\n' "$OLD_LSP4IJ" "$CURRENT_LSP4IJ" "$LSP_IMPACT"
} >> "$GITHUB_OUTPUT"
