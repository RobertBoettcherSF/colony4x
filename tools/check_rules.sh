#!/bin/sh
# Rules coverage gate (2026-12-08). Every rule id in docs/rules-ids.txt (id<TAB>label) must have exactly one row in a
# rule table of docs/DESIGN-TARGET.md, inside the <!-- rules:XXX --> block of its area (XXX = the id's prefix), and every
# table row must have an id from the list. A row is
#   | Id | Rule | As in the original | Status | Implemented | Missing | Priority |
# Status: done, partial, missing or excluded. Priority: must or later; "-" exactly when the status is excluded.
# The status and priority in docs/rules-ids.txt must equal those of the id's row (the list is the machine-readable copy).
# The totals row of the coverage table (<!-- coverage -->) must match the counted rows.
# docs/ROADMAP.md: every must rule that is not done is named exactly once inside <!-- build-order --> (the build order),
# and every id named there is a rule id.
# Exit status: 0 when all pass, 1 otherwise, 2 outside a git repo.
set -u
cd "$(git rev-parse --show-toplevel 2>/dev/null)" || { echo "not in a git repo" >&2; exit 2; }
ids=docs/rules-ids.txt
doc=docs/DESIGN-TARGET.md
map=docs/ROADMAP.md
[ -f "$ids" ] || { echo "FAIL: missing $ids"; exit 1; }
[ -f "$doc" ] || { echo "FAIL: missing $doc"; exit 1; }
[ -f "$map" ] || { echo "FAIL: missing $map"; exit 1; }
awk -F'\t' -v doc="$doc" -v map="$map" '
  FILENAME == map {
    if ($0 ~ /^<!-- build-order -->$/) { inb = 1; hb = 1; next }
    if ($0 ~ /^<!-- \/build-order -->$/) { inb = 0; next }
    if (!inb) next
    t = $0
    while (match(t, /[A-Z][A-Z][A-Z]-[0-9A-Z][0-9A-Z]/)) { x = substr(t, RSTART, RLENGTH); named[x]++; t = substr(t, RSTART + RLENGTH) }
    next
  }
  FNR == NR {
    if ($0 ~ /^#/ || $0 ~ /^[[:space:]]*$/) next
    if ($1 !~ /^[A-Z][A-Z][A-Z]-[0-9A-Z][0-9A-Z]$/ || NF != 4 || $2 == "") { print "FAIL: " FILENAME ":" FNR ": bad line"; bad = 1; next }
    if ($1 in want) { print "FAIL: duplicate id " $1 " in " FILENAME; bad = 1 }
    want[$1] = 1; lst[$1] = $3; lpr[$1] = $4; order[++n] = $1; next
  }
  /^<!-- rules:[A-Z][A-Z][A-Z] -->$/ { blk = substr($0, 12, 3); next }
  /^<!-- \/rules:[A-Z][A-Z][A-Z] -->$/ { blk = ""; next }
  /^\| \*\*all\*\* \|/ {
    split($0, c, "|"); for (i in c) { gsub(/[* ]/, "", c[i]) }
    cov_ids = c[5]; cov_done = c[6]; cov_part = c[7]; cov_miss = c[8]; cov_excl = c[9]; have_cov = 1; next
  }
  /^\| [A-Z][A-Z][A-Z]-[0-9A-Z][0-9A-Z] \|/ {
    m = split($0, c, "|")
    for (i = 1; i <= m; i++) { gsub(/^ +| +$/, "", c[i]) }
    id = c[2]; st = c[5]; pr = c[8]
    if (m != 9) { print "FAIL: " doc ":" FNR ": row " id " has " m - 2 " columns, want 7"; bad = 1 }
    if (!(id in want)) { print "FAIL: " doc ":" FNR ": row " id " is not in docs/rules-ids.txt"; bad = 1 }
    if (id in seen) { print "FAIL: " doc ":" FNR ": second row for " id; bad = 1 }
    seen[id] = 1
    if ((id in want) && (lst[id] != st || lpr[id] != pr)) { print "FAIL: " doc ":" FNR ": " id " is " st "/" pr " here but " lst[id] "/" lpr[id] " in docs/rules-ids.txt"; bad = 1 }
    if (blk != substr(id, 1, 3)) { print "FAIL: " doc ":" FNR ": row " id " is outside its <!-- rules:" substr(id, 1, 3) " --> block"; bad = 1 }
    if (st !~ /^(done|partial|missing|excluded)$/) { print "FAIL: " doc ":" FNR ": " id " status \"" st "\""; bad = 1 }
    if (pr !~ /^(must|later|-)$/) { print "FAIL: " doc ":" FNR ": " id " priority \"" pr "\""; bad = 1 }
    if ((st == "excluded") != (pr == "-")) { print "FAIL: " doc ":" FNR ": " id " priority \"-\" goes with status excluded only"; bad = 1 }
    a = substr(id, 1, 3); if (!(a in tot)) { areas[++na] = a }
    tot[a]++; cnt[a, st]++; all[st]++; rows++
    if (pr == "must" && st != "done") { open_must[a]++; om++; mo[id] = 1 }
    next
  }
  END {
    for (i = 1; i <= n; i++) if (!(order[i] in seen)) { print "FAIL: " order[i] " has no row in " doc; bad = 1 }
    if (!hb) { print "FAIL: no <!-- build-order --> block in " map; bad = 1 }
    for (x in mo) if (named[x] != 1) { print "FAIL: must rule " x " is named " named[x] + 0 " times in the build order of " map ", want 1"; bad = 1 }
    for (x in named) if (!(x in want)) { print "FAIL: " map " names " x ", not a rule id"; bad = 1 }
    if (!have_cov) { print "FAIL: no totals row in the coverage table of " doc; bad = 1 }
    else if (cov_ids != rows || cov_done != all["done"] + 0 || cov_part != all["partial"] + 0 || cov_miss != all["missing"] + 0 || cov_excl != all["excluded"] + 0) {
      printf "FAIL: coverage totals say %s/%s/%s/%s/%s, rows give %d/%d/%d/%d/%d (ids/done/partial/missing/excluded)\n", cov_ids, cov_done, cov_part, cov_miss, cov_excl, rows, all["done"], all["partial"], all["missing"], all["excluded"]; bad = 1
    }
    for (i = 1; i <= na; i++) { a = areas[i]; printf "%s %d: %d done, %d partial, %d missing, %d excluded; %d must open\n", a, tot[a], cnt[a, "done"], cnt[a, "partial"], cnt[a, "missing"], cnt[a, "excluded"], open_must[a] }
    printf "rules: %d ids, %d done, %d partial, %d missing, %d excluded; %d must-have rules open\n", rows, all["done"], all["partial"], all["missing"], all["excluded"], om
    if (bad) exit 1
    print "rules ok"
  }
' "$ids" "$doc" "$map"
