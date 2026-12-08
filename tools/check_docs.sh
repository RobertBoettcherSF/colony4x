#!/bin/sh
# Docs gate for any project repo (D-034, D-035). Copy it into the project as tools/check_docs.sh and add
# "docs<TAB>sh tools/check_docs.sh" to tools/gates.list. Hard fail, like every gate:
#   1. docs/GLOSSARY.md exists and has at least one line that is neither blank nor a heading.
#   2. If docs/ui-target/ exists: docs/ui-target/README.md exists and names every other file there.
#   3. If docs/RELEASE-CHANNELS.md exists: every "- " line is "- <channel>: <state>[ note]" with
#      channel web, itch, steam, google-play, app-store, email, youtube or github, and state
#      live, planned or none.
#      When any line is "live", docs/FEEDBACK.md must exist with the exact header row below,
#      and every table row below it has a known category and status open or done (D-035).
#   4. If the release folder $RELEASES_DIR/<project>/ exists (default /workspace/cc/releases,
#      project = repo folder name or $RELEASE_PROJECT): every <version>/ in it has README.md and
#      SHA256SUMS, and `sha256sum -c SHA256SUMS` verifies there (D-036). No folder: skipped.
# Exit status: 0 when all pass, 1 otherwise, 2 outside a git repo.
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
c=docs/RELEASE-CHANNELS.md
fb=docs/FEEDBACK.md
hdr='| Date | Channel | Link | Paraphrase | Category | Action | Status |'
if [ -f "$c" ]; then
  bad=$(grep -E '^- ' "$c" | grep -vE '^- (web|itch|steam|google-play|app-store|email|youtube|github): (live|planned|none)( .*)?$' || true)
  [ -z "$bad" ] || err "$c: not '- <channel>: live|planned|none': $(echo "$bad" | head -n 1)"
  if grep -qE '^- [a-z-]+: live( |$)' "$c"; then
    if [ ! -f "$fb" ]; then
      err "missing $fb (a channel in $c is live; D-035)"
    elif ! grep -qxF -- "$hdr" "$fb"; then
      err "$fb has no header row: $hdr"
    else
      rows=$(awk -v h="$hdr" '
        $0 == h { on = 1; next }
        !/^\|/ { on = 0; next }
        on && !/^\|[ |:-]*$/ {
          n = split($0, a, "|")
          for (i = 1; i <= n; i++) gsub(/^ +| +$/, "", a[i])
          if (n != 9 || a[6] !~ /^(bug|request|praise|complaint|other)$/ || a[8] !~ /^(open|done)$/) print NR ": " $0
        }' "$fb")
      [ -z "$rows" ] || err "$fb row needs 7 cells, category bug|request|praise|complaint|other, status open|done: $(echo "$rows" | head -n 1)"
    fi
  fi
fi
rel=${RELEASES_DIR:-/workspace/cc/releases}/${RELEASE_PROJECT:-$(basename "$PWD")}
if [ -d "$rel" ]; then
  for v in "$rel"/*/; do
    [ -d "$v" ] || continue
    v=${v%/}
    [ -s "$v/README.md" ] || err "$v: missing README.md (what, channel, version, install; D-036)"
    if [ ! -s "$v/SHA256SUMS" ]; then
      err "$v: missing SHA256SUMS (D-036)"
    elif ! (cd "$v" && sha256sum -c --quiet --strict SHA256SUMS >/dev/null 2>&1); then
      err "$v: SHA256SUMS does not verify (run: cd $v && sha256sum -c SHA256SUMS)"
    fi
  done
fi
[ "$fail" = 0 ] && echo "docs ok"
exit "$fail"
