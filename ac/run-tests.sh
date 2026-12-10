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
# Start rules (v0.24.1): the player's first base founds from the pod right
# after landing (the host's one extra Act_Found); the pinned lines cover
# five seeds and two lineups, and the wasm build must print the same.
./obj/native/ac_check start > obj/native-start.txt
if ! cmp -s obj/native-start.txt tests/fixtures/start.expect; then
  echo "start rules differ from tests/fixtures/start.expect:" >&2
  diff tests/fixtures/start.expect obj/native-start.txt | head -6 >&2
  exit 1
fi
echo "start rules ok: $(grep -c '^S ' obj/native-start.txt) games (found at start, one scout left, replay)"
./obj/native/ac_check auto > obj/native-auto.txt
if ! cmp -s obj/native-auto.txt tests/fixtures/auto.expect; then
  echo "auto play differs from tests/fixtures/auto.expect:" >&2
  diff tests/fixtures/auto.expect obj/native-auto.txt | head -6 >&2
  exit 1
fi
echo "auto ok: $(grep -c '^A ' obj/native-auto.txt) games of 50 turns played by the AI for every side (bases grow and build, pods found, replay)"
./obj/native/ac_check save > obj/native-save.txt
if ! cmp -s obj/native-save.txt tests/fixtures/save.expect; then
  echo "save and load differ from tests/fixtures/save.expect:" >&2
  diff tests/fixtures/save.expect obj/native-save.txt | head -6 >&2
  exit 1
fi
echo "save ok: $(grep -c '^V ' obj/native-save.txt) round trips (turns 1, 51, 150 and 300 x 3 seeds x 2 levels: same hash, play goes on the same, cut/changed/older blobs refused)"
./obj/native/ac_check victory > obj/native-victory.txt
if ! cmp -s obj/native-victory.txt tests/fixtures/victory.expect; then
  echo "victory lines differ from tests/fixtures/victory.expect:" >&2
  diff tests/fixtures/victory.expect obj/native-victory.txt | head -6 >&2
  exit 1
fi
./obj/native/ac_check conquest > obj/native-conquest.txt
if ! cmp -s obj/native-conquest.txt tests/fixtures/conquest.expect; then
  echo "conquest lines differ from tests/fixtures/conquest.expect:" >&2
  diff tests/fixtures/conquest.expect obj/native-conquest.txt | head -6 >&2
  exit 1
fi
echo "victory ok: $(grep -c '^T ' obj/native-victory.txt) terms ended by score (best score wins, nothing accepted after, saved and loaded), $(grep -c '^C ' obj/native-conquest.txt) conquest cases (held, option off, eliminated, player out, none left)"
./obj/native/ac_check terrain > obj/native-terrain.txt
if ! cmp -s obj/native-terrain.txt tests/fixtures/terrain.expect; then
  echo "terrain lines differ from tests/fixtures/terrain.expect:" >&2
  diff tests/fixtures/terrain.expect obj/native-terrain.txt | head -6 >&2
  exit 1
fi
echo "terrain ok: $(grep -c '^T ' obj/native-terrain.txt) arenas (costs, zones, scouts, own base and unit, beast) and $(grep -c '^Z ' obj/native-terrain.txt) Auto games of 150 turns with no refused AI step"
./obj/native/ac_check goto > obj/native-goto.txt
if ! cmp -s obj/native-goto.txt tests/fixtures/goto.expect; then
  echo "go-to lines differ from tests/fixtures/goto.expect:" >&2
  diff tests/fixtures/goto.expect obj/native-goto.txt | head -6 >&2
  exit 1
fi
echo "goto ok: $(grep -c '^J seed' obj/native-goto.txt) walks (the scout is sent 8 to 14 steps away and gets there by plain steps; sea and off-map targets give none)"
./obj/native/ac_check budget > obj/native-budget.txt
if ! cmp -s obj/native-budget.txt tests/fixtures/budget.expect; then
  echo "budget lines differ from tests/fixtures/budget.expect:" >&2
  diff tests/fixtures/budget.expect obj/native-budget.txt | head -6 >&2
  exit 1
fi
echo "budget ok: $(grep -c '^K ' obj/native-budget.txt) scripted splits and $(grep -c '^L ' obj/native-budget.txt) Auto games of 150 turns at level 5 (shares in steps of 10 under the cap, riots under a quarter of the base-turns)"
./obj/native/ac_check workers > obj/native-workers.txt
if ! cmp -s obj/native-workers.txt tests/fixtures/workers.expect; then
  echo "worker lines differ from tests/fixtures/workers.expect:" >&2
  diff tests/fixtures/workers.expect obj/native-workers.txt | head -6 >&2
  exit 1
fi
echo "workers ok: $(grep -c '^T ' obj/native-workers.txt) arenas (road, plot, stone cut, clearing, Timber Belt, Beacon Mast, blight, zone), $(grep -c '^B ' obj/native-workers.txt) base check and $(grep -c '^W ' obj/native-workers.txt) Auto games of 150 turns with workers built, used and never idle"
./obj/native/ac_check research > obj/native-research.txt
if ! cmp -s obj/native-research.txt tests/fixtures/research.expect; then
  echo "research lines differ from tests/fixtures/research.expect:" >&2
  diff tests/fixtures/research.expect obj/native-research.txt | head -6 >&2
  exit 1
fi
echo "research ok: $(grep -c '^C ' obj/native-research.txt) cost lines (level 0 to 5), study panel numbers and $(grep -c '^P ' obj/native-research.txt) Auto games of 300 turns (advances per side at turns 100, 200, 300; none without a study; the end is reached)"
./obj/native/ac_check facilities > obj/native-facilities.txt
if ! cmp -s obj/native-facilities.txt tests/fixtures/facilities.expect; then
  echo "facility lines differ from tests/fixtures/facilities.expect:" >&2
  diff tests/fixtures/facilities.expect obj/native-facilities.txt | head -6 >&2
  exit 1
fi
echo "facilities ok: table, Exchange, Forge, Bulwark and Drill Yard effects, $(grep -c '^F ' obj/native-facilities.txt) F lines from 3 Auto games of 300 turns (bases and wave facilities per side at turns 100, 200, 300; nothing starved, none sold)"
./obj/native/ac_check help > obj/native-help.txt
if ! cmp -s obj/native-help.txt tests/fixtures/help.expect; then
  echo "start help lines differ from tests/fixtures/help.expect:" >&2
  diff tests/fixtures/help.expect obj/native-help.txt | head -6 >&2
  exit 1
fi
echo "help ok: $(grep -c '^H ' obj/native-help.txt) H lines (40 seeds at 2 and at 3 sides: the stored rating is the site's, the help follows it, the extra pods and the event are there, the best site gets none, who plays changes nothing, the same seed lands the same)"
./obj/native/ac_check brain > obj/native-brain.txt
if ! cmp -s obj/native-brain.txt tests/fixtures/brain.expect; then
  echo "machine brain lines differ from tests/fixtures/brain.expect:" >&2
  diff tests/fixtures/brain.expect obj/native-brain.txt | head -6 >&2
  exit 1
fi
echo "brain ok: $(grep -c '^K ' obj/native-brain.txt) K lines (the pick is the best fitness for every base and side in three Auto games, a tie goes to the lower option, and the brain sees a creature only where the side sees)"
./obj/native/ac_check calm > obj/native-calm.txt
if ! cmp -s obj/native-calm.txt tests/fixtures/calm.expect; then
  echo "calm lines differ from tests/fixtures/calm.expect:" >&2
  diff tests/fixtures/calm.expect obj/native-calm.txt | head -6 >&2
  exit 1
fi
echo "calm ok: $(grep -c '^C seed' obj/native-calm.txt) long 7-side games at level 5 (riot turns under the cap, workers per base over the floor)"
./obj/native/ac_check offworld > obj/native-offworld.txt
if ! cmp -s obj/native-offworld.txt tests/fixtures/offworld.expect; then
  echo "offworld capture lines differ from tests/fixtures/offworld.expect:" >&2
  diff tests/fixtures/offworld.expect obj/native-offworld.txt | head -6 >&2
  exit 1
fi
echo "offworld ok: $(grep -c '^O ' obj/native-offworld.txt) seeds x 16 captures (offworld and human either way: size 1 and ceil((size-1)/2) refugee pods next to the base; like sides: no change)"
./obj/native/ac_check cost > obj/native-cost.txt
if ! cmp -s obj/native-cost.txt tests/fixtures/cost.expect; then
  echo "research cost lines differ from tests/fixtures/cost.expect:" >&2
  diff tests/fixtures/cost.expect obj/native-cost.txt | head -8 >&2
  exit 1
fi
echo "cost ok: $(grep -c '^C case' obj/native-cost.txt) pinned cases of the research cost rule; start advances free, finds count, catch-up, discovery rate, player against machine side"
./obj/native/ac_check spread > obj/native-spread.txt
if ! cmp -s obj/native-spread.txt tests/fixtures/spread.expect; then
  echo "start and spread lines differ from tests/fixtures/spread.expect:" >&2
  diff tests/fixtures/spread.expect obj/native-spread.txt | head -6 >&2
  exit 1
fi
echo "spread ok: 30 maps x 7 sides land off the poles with room; the reported seeds played to 240: every side over 2 bases, pods found more than they join, sea bases, the same hash when replayed; a sea pod step by step"
./obj/native/ac_check seastart > obj/native-seastart.txt
if ! cmp -s obj/native-seastart.txt tests/fixtures/seastart.expect; then
  echo "sea start lines differ from tests/fixtures/seastart.expect:" >&2
  diff tests/fixtures/seastart.expect obj/native-seastart.txt | head -6 >&2
  exit 1
fi
echo "seastart ok: 30 maps x 7 sides: the sea side's units go to open sea off the poles (sea pods and a sea scout), nothing of another side moves; the pod founds on the sea, the scout refuses land; the machines found its first base at sea"
./obj/native/ac_check landmarks > obj/native-landmarks.txt
if ! cmp -s obj/native-landmarks.txt tests/fixtures/landmarks.expect; then
  echo "landmark lines differ from tests/fixtures/landmarks.expect:" >&2
  diff tests/fixtures/landmarks.expect obj/native-landmarks.txt | head -6 >&2
  exit 1
fi
echo "landmarks ok: $(grep -c '^L ' obj/native-landmarks.txt) maps (5 sizes x 12 seeds): each label on its landmark, crater ringed above a flat floor, jungle rainy lowland, uranium and dunes arid flat low ground, labels 4 tiles apart"
./obj/native/ac_check seeds > obj/native-seeds.txt
if ! cmp -s obj/native-seeds.txt tests/fixtures/seeds.expect; then
  echo "seed lines differ from tests/fixtures/seeds.expect:" >&2
  diff tests/fixtures/seeds.expect obj/native-seeds.txt | head -6 >&2
  exit 1
fi
echo "seeds ok: $(grep -c '^Q ' obj/native-seeds.txt) seed triples (map, start and behaviour seeds each move only their own part; the same three replay the same game)"
# v0.29.6 (one-way): a save of v0.29.3 is refused by its layout; the blob is a fixture written by that build
gunzip -c tests/fixtures/save-v0.29.3.bin.gz > obj/save-v0.29.3.bin
./obj/native/ac_check legacysave obj/save-v0.29.3.bin > obj/native-legacysave.txt
if ! cmp -s obj/native-legacysave.txt tests/fixtures/legacysave.expect; then
  echo "old save lines differ from tests/fixtures/legacysave.expect:" >&2
  diff tests/fixtures/legacysave.expect obj/native-legacysave.txt | head -6 >&2
  exit 1
fi
echo "old save ok: $(cat obj/native-legacysave.txt)"
./obj/native/ac_check order > obj/native-order.txt
if ! cmp -s obj/native-order.txt tests/fixtures/order.expect; then
  echo "turn order lines differ from tests/fixtures/order.expect:" >&2
  diff tests/fixtures/order.expect obj/native-order.txt | head -6 >&2
  exit 1
fi
echo "order ok: a pod one turn short of joining joins in the same turn cycle under Auto and under the AI ($(grep -c '^O ' obj/native-order.txt) seeds)"
./obj/native/ac_check balance > obj/native-balance.txt
if ! cmp -s obj/native-balance.txt tests/fixtures/balance.expect; then
  echo "balance lines differ from tests/fixtures/balance.expect:" >&2
  diff tests/fixtures/balance.expect obj/native-balance.txt | head -6 >&2
  exit 1
fi
echo "balance ok: $(tail -1 obj/native-balance.txt) (40 two-side games at level 0 under Auto)"
./obj/native/ac_check economy > obj/native-economy.txt
if ! cmp -s obj/native-economy.txt tests/fixtures/economy.expect; then
  echo "economy faction play differs from tests/fixtures/economy.expect:" >&2
  diff tests/fixtures/economy.expect obj/native-economy.txt | head -6 >&2
  exit 1
fi
echo "economy faction ok: $(grep -c '^E ' obj/native-economy.txt) lines (size limit 4 / 11 / none for the trait faction, 7 / 14 for the others, 300 turns x 3 seeds)"
./obj/native/ac_check unrest > obj/native-unrest.txt
if ! cmp -s obj/native-unrest.txt tests/fixtures/unrest.expect; then
  echo "unrest play differs from tests/fixtures/unrest.expect:" >&2
  diff tests/fixtures/unrest.expect obj/native-unrest.txt | head -6 >&2
  exit 1
fi
echo "unrest ok: $(grep -c '^U ' obj/native-unrest.txt) lines (levels 2 and 5, 300 turns x 3 seeds, riot counts)"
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
node tests/portrait_test.mjs
node tests/moves_test.mjs

# Rule tables (item 2). A made-up file in the rules file format: row
# counts, values and the three warnings it is built to trigger.
FX=tests/fixtures/sample-rules.txt
./obj/native/ac_check rules $FX > obj/native-sample.txt
grep -v '^L' obj/native-sample.txt | sed 's/ hash=[0-9a-f]*//' > obj/native-sample.expect
if ! cmp -s obj/native-sample.expect tests/fixtures/sample-rules.expect; then
  echo "sample-rules.txt parse differs from the expected rows and warnings:" >&2
  diff tests/fixtures/sample-rules.expect obj/native-sample.expect | head -8 >&2
  exit 1
fi
echo "rules ok: sample file $(grep -c '^R ' obj/native-sample.txt) rows, $(grep -c '^W ' obj/native-sample.txt) expected warnings (bad number line 43, unknown tech line 48, count line 51)"
./obj/native/ac_check fuzz $FX
./obj/native/ac_check builtin > obj/native-builtin.txt
grep -q '^T source=1 warnings=0 ' obj/native-builtin.txt || { echo "built-in rules did not load cleanly" >&2; exit 1; }
echo "built-in rules: $(grep -c '^R ' obj/native-builtin.txt) rows, $(tail -1 obj/native-builtin.txt | sed 's/.*hash=/hash /')"

# Box only: a player's own rules file (never committed), set C4X_RULES_FILE.
# It must read without warnings and survive the fuzzer.
if [ -n "${C4X_RULES_FILE:-}" ] && [ -f "$C4X_RULES_FILE" ]; then
  ./obj/native/ac_check rules "$C4X_RULES_FILE" > obj/native-userrules.txt
  grep -q ' warnings=0 ' obj/native-userrules.txt || echo "note: the rules file has parse warnings" >&2
  echo "user rules file: $(grep -c '^R ' obj/native-userrules.txt) rows, $(grep -c '^W ' obj/native-userrules.txt) warnings"
  ./obj/native/ac_check fuzz "$C4X_RULES_FILE"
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
# Box only: a player's own .MP files (never committed), set C4X_MAP_DIR.
if [ -n "${C4X_MAP_DIR:-}" ] && [ -d "$C4X_MAP_DIR" ]; then
  for F in "$C4X_MAP_DIR"/*.[mM][pP]; do
    B=$(basename "$F" | tr 'A-Z' 'a-z')
    ./obj/native/ac_check mapfile "$F" > "obj/native-usermap-$B.txt"
    grep -q '^F result=0 .* warnings=0 ' "obj/native-usermap-$B.txt" || { echo "$B: not read cleanly" >&2; head -1 "obj/native-usermap-$B.txt" >&2; exit 1; }
    echo "real $B: $(head -1 "obj/native-usermap-$B.txt" | sed 's/.* w=\([0-9]*\) rows=\([0-9]*\).*hash=\([0-9a-f]*\).*places=\([0-9]*\).*/\1x\2, hash \3, \4 places, 0 warnings/')"
    ./obj/native/ac_check mapfuzz "$F"
  done
fi
# Start flow (item 4): scripted walks through the menus (Auto's
# defaults, Back, greyed items, Quick Start) and the colony years.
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
# Box only: a player's own faction files (never committed), set
# C4X_FACTION_DIR. They must read with no warnings and survive the fuzzer.
if [ -n "${C4X_FACTION_DIR:-}" ] && [ -d "$C4X_FACTION_DIR" ]; then
  for F in "$C4X_FACTION_DIR"/*.[tT][xX][tT]; do
    ./obj/native/ac_check faction "$F" | head -1 | grep -q ' warnings=0 ' || echo "note: $(basename "$F") has parse warnings" >&2
    ./obj/native/ac_check factionfuzz "$F" > /dev/null
  done
fi
# Clean-room check: no name, text or link of another game in the public tree.
node tools/check_clean.mjs --sources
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
