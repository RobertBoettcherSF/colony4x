#!/bin/sh
# Native check with contracts on (-gnata); warnings fail the build (D-015).
# Static GNAT runtime (D-002). Then the game.js oracle comparison.
set -e
cd "$(dirname "$0")"
if [ -n "${GNATMAKE:-}" ]; then GM=$GNATMAKE
elif command -v gnatmake >/dev/null 2>&1; then GM=gnatmake
elif command -v gnatmake-12 >/dev/null 2>&1; then GM=gnatmake-12
else echo "gnatmake (GNAT 12 or 14) not found" >&2; exit 1; fi
mkdir -p obj/native
$GM -q -gnat2022 -gnata -gnatwa -gnatwe -O1 \
  -D obj/native -Isrc tests/ac_check.adb -o obj/native/ac_check \
  -bargs -static
# The host interface is only linked into wasm; compile it here too so
# its warnings fail the native check as well.
$GM -q -c -gnat2022 -gnata -gnatwa -gnatwe -O1 -D obj/native -Isrc src/ac-api.adb
if ldd obj/native/ac_check 2>/dev/null | grep -q libgnat; then
  echo "libgnat is dynamically linked" >&2; exit 1
fi
./obj/native/ac_check game > obj/native-game.txt
cat obj/native-game.txt
./obj/native/ac_check play > obj/native-play.txt
if ! cmp -s obj/native-play.txt tests/fixtures/play.expect; then
  echo "play hash differs from tests/fixtures/play.expect:" >&2
  diff tests/fixtures/play.expect obj/native-play.txt | head -6 >&2
  exit 1
fi
echo "play ok: $(cat obj/native-play.txt)"
./obj/native/ac_check oracle > obj/native-oracle.txt
if command -v node >/dev/null 2>&1; then
  node tools/js_oracle.mjs > obj/js-oracle.txt
  if ! cmp -s obj/native-oracle.txt obj/js-oracle.txt; then
    echo "Ada and game.js differ (RNG, ri or FNV-1a):" >&2
    diff obj/js-oracle.txt obj/native-oracle.txt | head -5 >&2
    exit 1
  fi
  echo "oracle ok: $(grep -c '^R ' obj/native-oracle.txt) raw draws, $(grep -c '^B ' obj/native-oracle.txt) ri draws, $(grep -c '^H ' obj/native-oracle.txt) hashes match game.js"
else
  echo "node not found: oracle comparison skipped" >&2
fi
node tests/inflate_test.mjs

# Rule tables (item 2). A made-up file in the alphax.txt format: row
# counts, values and the three warnings it is built to trigger.
FX=tests/fixtures/sample-alphax.txt
./obj/native/ac_check rules $FX > obj/native-sample.txt
grep -v '^L' obj/native-sample.txt | sed 's/ hash=[0-9a-f]*//' > obj/native-sample.expect
if ! cmp -s obj/native-sample.expect tests/fixtures/sample-alphax.expect; then
  echo "sample-alphax.txt parse differs from the expected rows and warnings:" >&2
  diff tests/fixtures/sample-alphax.expect obj/native-sample.expect | head -8 >&2
  exit 1
fi
echo "rules ok: sample file $(grep -c '^R ' obj/native-sample.txt) rows, $(grep -c '^W ' obj/native-sample.txt) expected warnings (bad number line 43, unknown tech line 48, count line 51)"
./obj/native/ac_check fuzz $FX
./obj/native/ac_check builtin > obj/native-builtin.txt
grep -q '^T source=1 warnings=0 ' obj/native-builtin.txt || { echo "built-in rules did not load cleanly" >&2; exit 1; }
echo "built-in rules: $(grep -c '^R ' obj/native-builtin.txt) rows, $(tail -1 obj/native-builtin.txt | sed 's/.*hash=/hash /')"

# Box only: Robert's own alphax.txt, never committed. Its numbers must
# equal the built-in copy exactly.
if [ -n "${SMAC_ALPHAX:-}" ] && [ -f "$SMAC_ALPHAX" ]; then
  ./obj/native/ac_check rules "$SMAC_ALPHAX" > obj/native-smac.txt
  grep '^R ' obj/native-smac.txt > obj/smac-cells.txt
  grep '^R ' obj/native-builtin.txt > obj/builtin-cells.txt
  cmp -s obj/smac-cells.txt obj/builtin-cells.txt || { echo "real alphax.txt differs from the built-in numbers" >&2; diff obj/builtin-cells.txt obj/smac-cells.txt | head -5 >&2; exit 1; }
  [ "$(tail -1 obj/native-smac.txt | sed 's/.*hash=//')" = "$(tail -1 obj/native-builtin.txt | sed 's/.*hash=//')" ] || { echo "table hashes differ" >&2; exit 1; }
  echo "real alphax.txt = built-in: $(grep -c '^R ' obj/smac-cells.txt) rows, $(grep -c '^W ' obj/native-smac.txt) warnings, same hash"
  ./obj/native/ac_check fuzz "$SMAC_ALPHAX"
fi
# Maps (item 3): every seed and size twice (same hash), the counts per
# terrain class, and a pinned copy so a generator change is never silent.
./obj/native/ac_check map > obj/native-map.txt
if ! cmp -s obj/native-map.txt tests/fixtures/map-hashes.expect; then
  echo "map hashes differ from tests/fixtures/map-hashes.expect:" >&2
  diff tests/fixtures/map-hashes.expect obj/native-map.txt | head -6 >&2
  exit 1
fi
# Land share per ocean setting inside AC's bands: little ocean 50-70 %
# land, average 30-50 %, much ocean 10-30 % (setting = 1st of 4 digits).
awk '/result=0/ { split($0, a, "counts="); split(a[2], c, ","); split($0, t, "tiles="); n = t[2] + 0;
  land = 100 * (c[4] + c[5] + c[6] + c[7]) / n; o = substr($4, 1, 1);
  lo = (o == 0) ? 50 : (o == 1) ? 30 : 10; if (land < lo || land > lo + 20) { print "land share " land "% outside band: " $0; bad = 1 } }
  END { exit bad }' obj/native-map.txt >&2 || exit 1
echo "maps ok: $(grep -c 'result=0' obj/native-map.txt) maps repeat exactly and match the pinned hashes"
# Map files (item 3b): a made-up .MP fixture with one bad value per
# warning, its pinned dump, and seeded mutations with all checks on.
./obj/native/ac_check mapfile tests/fixtures/sample-map.mp > obj/native-mapfile.txt
if ! cmp -s obj/native-mapfile.txt tests/fixtures/sample-map.expect; then
  echo "sample-map.mp dump differs from tests/fixtures/sample-map.expect:" >&2
  diff tests/fixtures/sample-map.expect obj/native-mapfile.txt | head -6 >&2
  exit 1
fi
echo "map file ok: sample-map.mp $(grep -c '^P ' obj/native-mapfile.txt) places, $(grep -c '^W ' obj/native-mapfile.txt) expected warnings"
./obj/native/ac_check mapfuzz tests/fixtures/sample-map.mp
# Box only: Robert's own .MP files (never committed) must read cleanly.
if [ -n "${SMAC_MAPS:-}" ] && [ -d "$SMAC_MAPS" ]; then
  for F in "$SMAC_MAPS"/*.[mM][pP]; do
    B=$(basename "$F" | tr 'A-Z' 'a-z')
    ./obj/native/ac_check mapfile "$F" > "obj/native-smac-$B.txt"
    grep -q '^F result=0 .* warnings=0 ' "obj/native-smac-$B.txt" || { echo "$B: not read cleanly" >&2; head -1 "obj/native-smac-$B.txt" >&2; exit 1; }
    echo "real $B: $(head -1 "obj/native-smac-$B.txt" | sed 's/.* w=\([0-9]*\) rows=\([0-9]*\).*hash=\([0-9a-f]*\).*places=\([0-9]*\).*/\1x\2, hash \3, \4 places, 0 warnings/')"
    ./obj/native/ac_check mapfuzz "$F"
  done
fi
# Start flow (item 4): scripted walks through the menus (Auto's
# defaults, Back, greyed items, Quick Start) and the mission years.
./obj/native/ac_check flow > obj/native-flow.txt
if ! cmp -s obj/native-flow.txt tests/fixtures/flow.expect; then
  echo "start flow differs from tests/fixtures/flow.expect:" >&2
  diff tests/fixtures/flow.expect obj/native-flow.txt | head -6 >&2
  exit 1
fi
echo "flow ok: $(grep -c '^S ' obj/native-flow.txt) menu steps, $(grep -c '^E ' obj/native-flow.txt) setups, $(grep -c '^Y ' obj/native-flow.txt) year lines"
# Faction files (item 6): a made-up file in the faction file format with
# one problem per warning, its pinned dump, seeded mutations with all
# checks on, and the pinned built-in faction numbers.
./obj/native/ac_check faction tests/fixtures/sample-faction.txt > obj/native-faction.txt
if ! cmp -s obj/native-faction.txt tests/fixtures/sample-faction.expect; then
  echo "sample-faction.txt dump differs from tests/fixtures/sample-faction.expect:" >&2
  diff tests/fixtures/sample-faction.expect obj/native-faction.txt | head -6 >&2
  exit 1
fi
./obj/native/ac_check factionfuzz tests/fixtures/sample-faction.txt
./obj/native/ac_check factions > obj/native-factions.txt
if ! cmp -s obj/native-factions.txt tests/fixtures/factions.expect; then
  echo "built-in factions differ from tests/fixtures/factions.expect" >&2
  exit 1
fi
echo "factions ok: sample file $(grep -c '^R ' obj/native-faction.txt) rules, $(grep -c '^W ' obj/native-faction.txt) expected warnings; built-in $(grep -c '^B ' obj/native-factions.txt) factions, $(grep -c '^R ' obj/native-factions.txt) rules"
# Box only: Robert's own faction files (never committed) must read with no
# warnings, and their special rules must equal the built-in numbers.
if [ -n "${SMAC_FACTIONS:-}" ] && [ -d "$SMAC_FACTIONS" ] && [ -n "${SMAC_ALPHAX:-}" ]; then
  python3 - "$SMAC_FACTIONS" "$SMAC_ALPHAX" <<'PY'
import os, subprocess, sys
folder, alphax = sys.argv[1], sys.argv[2]
lines = open(alphax, "rb").read().decode("cp1252").splitlines()
def section(name):
    out, on = [], False
    for l in lines:
        t = l.strip()
        if t.upper() == "#" + name: on = True; continue
        if on and t.startswith("#"): break
        if on and t and not t.startswith(";"): out.append(t)
    return out
keys = [l.split(",")[0].strip() for l in section("FACTIONS") + section("NEWFACTIONS")]
built = open("obj/native-factions.txt").read().split("B ")[1:]
for i, k in enumerate(keys):
    name = next(f for f in os.listdir(folder) if f.lower() == k.lower() + ".txt")
    d = subprocess.run(["./obj/native/ac_check", "faction", os.path.join(folder, name)], check=True, capture_output=True, text=True).stdout
    if " warnings=0 " not in d.split("\n")[0]: sys.exit(name + ": " + d.split("\n")[0])
    real = [l.split()[2:6] for l in d.split("\n") if l.startswith("R ")]
    want = [l.split()[2:6] for l in built[i].split("\n") if l.startswith("R ")]
    if real != want: sys.exit(name + ": special rules differ from the built-in numbers")
print("real faction files: %d read with 0 warnings, rules = built-in" % len(keys))
PY
  for F in "$SMAC_FACTIONS"/*.[tT][xX][tT]; do ./obj/native/ac_check factionfuzz "$F" > /dev/null; done
fi
# The intro splash (item 9): the integer Lorenz attractor at fixed step
# counts, its largest swing (must stay inside the guard), cue timing.
./obj/native/ac_check intro > obj/native-intro.txt
if ! cmp -s obj/native-intro.txt tests/fixtures/intro.expect; then
  echo "intro splash differs from tests/fixtures/intro.expect:" >&2
  diff tests/fixtures/intro.expect obj/native-intro.txt | head -6 >&2
  exit 1
fi
grep -q '^M .* guard=ok' obj/native-intro.txt || { echo "the attractor hit its guard" >&2; exit 1; }
echo "intro ok: $(grep -c '^P ' obj/native-intro.txt) attractor marks, $(grep -c '^T ' obj/native-intro.txt) cue times"
echo "smoke ok"
