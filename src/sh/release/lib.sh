#!/bin/bash

requireVersion() {
  if [[ ! "$1" =~ ^(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})$ ]]; then
    printf 'Invalid release version: %s\n' "$1" >&2
    exit 1
  fi
}

resolveRef() {
  git rev-parse --verify --end-of-options "$1^{commit}"
}

escapeHtml() {
  local text="$1"
  text="${text//&/\&amp;}"
  text="${text//</\&lt;}"
  text="${text//>/\&gt;}"
  text="${text//\"/\&quot;}"
  text="${text//\'/\&#39;}"
  printf '%s' "$text"
}

writeMultilineOutput() {
  local delimiter
  delimiter="gh_$(openssl rand -hex 16)"
  while [[ "$2" == *"$delimiter"* ]]; do
    delimiter="gh_$(openssl rand -hex 16)"
  done
  printf '%s<<%s\n%s\n%s\n' "$1" "$delimiter" "$2" "$delimiter" >> "$GITHUB_OUTPUT"
}
