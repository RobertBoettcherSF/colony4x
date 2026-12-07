#!/bin/sh
# Docs gate for any project repo (D-034). Copy it into the project as tools/check_docs.sh and add
# "docs<TAB>sh tools/check_docs.sh" to tools/gates.list. Hard fail, like every gate:
#   1. docs/GLOSSARY.md exists and has at least one line that is neither blank nor a heading.
#   2. If docs/ui-target/ exists: docs/ui-target/README.md exists and names every other file there.
# Exit status: 0 when both pass, 1 otherwise, 2 outside a git repo.
set -u
cd "$(git rev-parse --show-toplevel 2>/dev/null)" || { echo "not in a git repo" >&2; exit 2; }
fail=0
err() { echo "FAIL: $*"; fail=1; }
g=docs/GLOSSARY.md
if [ ! -f "$g" ]; then
  err "missing $g (term, meaning, identifier in code/data/UI; D-034)"
elif ! grep -v '^[[:space:]]*#' "$g" | grep -q '[^[:space:]]'; then
  err "$g has no entries"
fi
u=docs/ui-target
if [ -d "$u" ]; then
  if [ ! -s "$u/README.md" ]; then
    err "missing $u/README.md (what each reference shows; D-034)"
  else
    for f in "$u"/* "$u"/.[!.]*; do
      [ -e "$f" ] || continue
      b=$(basename "$f")
      [ "$b" = README.md ] && continue
      grep -qF -- "$b" "$u/README.md" || err "$u/README.md does not name $b"
    done
  fi
fi
[ "$fail" = 0 ] && echo "docs ok"
exit "$fail"
