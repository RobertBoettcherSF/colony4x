#!/bin/sh
# Ada sources -> wasm32 -> one self-contained ac/index.html (D-005, D-006).
# Uses the shared AdaWebPack (D-016) and never downloads it. Wasm is built
# with -gnatp (D-027); the contracts run in ./run-tests.sh (-gnata).
# Then native vs wasm: the same seeds must give the same lines and hashes.
set -e
cd "$(dirname "$0")"
A=${ADAWEBPACK:-$HOME/toolchains/adawebpack-24}
if [ ! -x "$A/usr/bin/llvm-gcc" ]; then
  echo "AdaWebPack not found at $A." >&2
  echo "After Robert agrees to the download: ./tools/get-toolchain.sh" >&2
  exit 1
fi
./run-tests.sh
export LD_LIBRARY_PATH="$A/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
LD=$(command -v wasm-ld || ls /usr/bin/wasm-ld-* 2>/dev/null | tail -1)
[ -n "$LD" ] || { echo "wasm-ld not found (install lld)" >&2; exit 1; }
RTS="$A/usr/lib/rts-native"
rm -rf obj/wasm
mkdir -p obj/wasm
cd obj/wasm
for F in ../../src/*.adb ../../src/wasm/*.adb; do
  grep -q '^separate (' "$F" && continue  # a subunit is compiled with its parent
  "$A/usr/bin/llvm-gcc" -c --target=wasm32 -O2 -gnat2022 -gnatwa -gnatwe -gnatp \
    --RTS="$RTS" -I../../src -I../../src/wasm "$F"
done
ar x "$RTS/adalib/libgnat.a" s-memcop.o s-memmov.o s-memset.o
EXPORTS=$(sed -n 's/.*External_Name => "\(ac_[a-z_]*\)".*/--export=\1/p' ../../src/ac-api.ads | tr '\n' ' ')
# shellcheck disable=SC2086
"$LD" --no-entry --allow-undefined --strip-all \
  $EXPORTS --export=memory \
  -z stack-size=1048576 --initial-memory=16777216 \
  -o ac.wasm ./*.o
cd ../..
node tools/wasm_check.mjs obj/wasm/ac.wasm game > obj/wasm-game.txt
node tools/wasm_check.mjs obj/wasm/ac.wasm play > obj/wasm-play.txt
cmp -s obj/native-play.txt obj/wasm-play.txt || { echo "native and wasm play hashes differ" >&2; diff obj/native-play.txt obj/wasm-play.txt >&2; exit 1; }
node tools/wasm_check.mjs obj/wasm/ac.wasm oracle > obj/wasm-oracle.txt
cmp -s obj/native-game.txt obj/wasm-game.txt || { echo "native and wasm game hashes differ" >&2; diff obj/native-game.txt obj/wasm-game.txt >&2; exit 1; }
cmp -s obj/native-oracle.txt obj/wasm-oracle.txt || { echo "native and wasm oracle lines differ" >&2; exit 1; }
node tools/wasm_check.mjs obj/wasm/ac.wasm start > obj/wasm-start.txt
cmp -s obj/native-start.txt obj/wasm-start.txt || { echo "native and wasm start rules differ" >&2; diff obj/native-start.txt obj/wasm-start.txt | head -5 >&2; exit 1; }
node tools/wasm_check.mjs obj/wasm/ac.wasm auto > obj/wasm-auto.txt
cmp -s obj/native-auto.txt obj/wasm-auto.txt || { echo "native and wasm auto play differ" >&2; diff obj/native-auto.txt obj/wasm-auto.txt | head -5 >&2; exit 1; }
node tools/wasm_check.mjs obj/wasm/ac.wasm economy > obj/wasm-economy.txt
cmp -s obj/native-economy.txt obj/wasm-economy.txt || { echo "native and wasm economy faction play differ" >&2; diff obj/native-economy.txt obj/wasm-economy.txt | head -5 >&2; exit 1; }
node tools/wasm_check.mjs obj/wasm/ac.wasm unrest > obj/wasm-unrest.txt
cmp -s obj/native-unrest.txt obj/wasm-unrest.txt || { echo "native and wasm unrest play differ" >&2; diff obj/native-unrest.txt obj/wasm-unrest.txt | head -5 >&2; exit 1; }
node tools/wasm_check.mjs obj/wasm/ac.wasm save > obj/wasm-save.txt
cmp -s obj/native-save.txt obj/wasm-save.txt || { echo "native and wasm save and load differ" >&2; diff obj/native-save.txt obj/wasm-save.txt | head -5 >&2; exit 1; }
node tools/wasm_check.mjs obj/wasm/ac.wasm victory > obj/wasm-victory.txt
cmp -s obj/native-victory.txt obj/wasm-victory.txt || { echo "native and wasm victory differ" >&2; diff obj/native-victory.txt obj/wasm-victory.txt | head -5 >&2; exit 1; }
grep '^Z ' obj/native-terrain.txt > obj/native-terrain-z.txt
node tools/wasm_check.mjs obj/wasm/ac.wasm terrain > obj/wasm-terrain.txt
cmp -s obj/native-terrain-z.txt obj/wasm-terrain.txt || { echo "native and wasm terrain play differ" >&2; diff obj/native-terrain-z.txt obj/wasm-terrain.txt | head -5 >&2; exit 1; }
grep '^P ' obj/native-goto.txt > obj/native-goto-p.txt
node tools/wasm_check.mjs obj/wasm/ac.wasm goto > obj/wasm-goto.txt
cmp -s obj/native-goto-p.txt obj/wasm-goto.txt || { echo "native and wasm go-to plans differ" >&2; diff obj/native-goto-p.txt obj/wasm-goto.txt | head -5 >&2; exit 1; }
node tools/wasm_check.mjs obj/wasm/ac.wasm budget > obj/wasm-budget.txt
cmp -s obj/native-budget.txt obj/wasm-budget.txt || { echo "native and wasm budget play differ" >&2; diff obj/native-budget.txt obj/wasm-budget.txt | head -5 >&2; exit 1; }
grep '^W ' obj/native-workers.txt > obj/native-workers-w.txt
node tools/wasm_check.mjs obj/wasm/ac.wasm workers > obj/wasm-workers.txt
cmp -s obj/native-workers-w.txt obj/wasm-workers.txt || { echo "native and wasm worker play differ" >&2; diff obj/native-workers-w.txt obj/wasm-workers.txt | head -5 >&2; exit 1; }
node tools/wasm_check.mjs obj/wasm/ac.wasm seeds > obj/wasm-seeds.txt
cmp -s obj/native-seeds.txt obj/wasm-seeds.txt || { echo "native and wasm seed lines differ" >&2; diff obj/native-seeds.txt obj/wasm-seeds.txt | head -5 >&2; exit 1; }
node tools/wasm_check.mjs obj/wasm/ac.wasm legacysave obj/save-v0.29.3.bin > obj/wasm-legacysave.txt
cmp -s obj/native-legacysave.txt obj/wasm-legacysave.txt || { echo "native and wasm differ on the v0.29.3 save" >&2; diff obj/native-legacysave.txt obj/wasm-legacysave.txt | head -5 >&2; exit 1; }
grep '^[CP] ' obj/native-research.txt > obj/native-research-cp.txt
node tools/wasm_check.mjs obj/wasm/ac.wasm research > obj/wasm-research.txt
cmp -s obj/native-research-cp.txt obj/wasm-research.txt || { echo "native and wasm research play differ" >&2; diff obj/native-research-cp.txt obj/wasm-research.txt | head -5 >&2; exit 1; }
grep '^F ' obj/native-facilities.txt > obj/native-facilities-f.txt
node tools/wasm_check.mjs obj/wasm/ac.wasm facilities > obj/wasm-facilities.txt
cmp -s obj/native-facilities-f.txt obj/wasm-facilities.txt || { echo "native and wasm facility play differ" >&2; diff obj/native-facilities-f.txt obj/wasm-facilities.txt | head -5 >&2; exit 1; }
node tools/wasm_check.mjs obj/wasm/ac.wasm help > obj/wasm-help.txt
cmp -s obj/native-help.txt obj/wasm-help.txt || { echo "native and wasm start help differ" >&2; diff obj/native-help.txt obj/wasm-help.txt | head -5 >&2; exit 1; }
grep '^W ' obj/native-seastart.txt > obj/native-seastart-w.txt
node tools/wasm_check.mjs obj/wasm/ac.wasm seastart > obj/wasm-seastart.txt
cmp -s obj/native-seastart-w.txt obj/wasm-seastart.txt || { echo "native and wasm sea start play differ" >&2; diff obj/native-seastart-w.txt obj/wasm-seastart.txt | head -5 >&2; exit 1; }
node tools/wasm_check.mjs obj/wasm/ac.wasm brain > obj/wasm-brain.txt
cmp -s obj/native-brain.txt obj/wasm-brain.txt || { echo "native and wasm machine brain differ" >&2; diff obj/native-brain.txt obj/wasm-brain.txt | head -5 >&2; exit 1; }
node tools/wasm_check.mjs obj/wasm/ac.wasm builtin > obj/wasm-builtin.txt
node tools/wasm_check.mjs obj/wasm/ac.wasm rules tests/fixtures/sample-rules.txt > obj/wasm-sample.txt
cmp -s obj/native-builtin.txt obj/wasm-builtin.txt || { echo "native and wasm built-in rules differ" >&2; exit 1; }
cmp -s obj/native-sample.txt obj/wasm-sample.txt || { echo "native and wasm sample parse differ" >&2; diff obj/native-sample.txt obj/wasm-sample.txt | head -5 >&2; exit 1; }
node tools/wasm_check.mjs obj/wasm/ac.wasm intro > obj/wasm-intro.txt
cmp -s obj/native-intro.txt obj/wasm-intro.txt || { echo "native and wasm intro differ" >&2; diff obj/native-intro.txt obj/wasm-intro.txt | head -5 >&2; exit 1; }
node tools/wasm_check.mjs obj/wasm/ac.wasm map > obj/wasm-map.txt
cmp -s obj/native-map.txt obj/wasm-map.txt || { echo "native and wasm maps differ" >&2; diff obj/native-map.txt obj/wasm-map.txt | head -5 >&2; exit 1; }
node tools/wasm_check.mjs obj/wasm/ac.wasm flow > obj/wasm-flow.txt
cmp -s obj/native-flow.txt obj/wasm-flow.txt || { echo "native and wasm start flow differ" >&2; diff obj/native-flow.txt obj/wasm-flow.txt | head -5 >&2; exit 1; }
node tools/wasm_check.mjs obj/wasm/ac.wasm faction tests/fixtures/sample-faction.txt > obj/wasm-faction.txt
cmp -s obj/native-faction.txt obj/wasm-faction.txt || { echo "native and wasm faction file reads differ" >&2; diff obj/native-faction.txt obj/wasm-faction.txt | head -5 >&2; exit 1; }
node tools/wasm_check.mjs obj/wasm/ac.wasm factions > obj/wasm-factions.txt
cmp -s obj/native-factions.txt obj/wasm-factions.txt || { echo "native and wasm built-in factions differ" >&2; exit 1; }
if [ -n "${C4X_FACTION_DIR:-}" ] && [ -d "$C4X_FACTION_DIR" ]; then
  for F in "$C4X_FACTION_DIR"/*.[tT][xX][tT]; do
    ./obj/native/ac_check faction "$F" > obj/native-userfaction.txt
    node tools/wasm_check.mjs obj/wasm/ac.wasm faction "$F" > obj/wasm-userfaction.txt
    cmp -s obj/native-userfaction.txt obj/wasm-userfaction.txt || { echo "native and wasm differ on $F" >&2; exit 1; }
  done
  FACTIONS_LINE=", user faction files $(ls "$C4X_FACTION_DIR"/*.[tT][xX][tT] | wc -l)"
fi
node tools/wasm_check.mjs obj/wasm/ac.wasm mapfile tests/fixtures/sample-map.mp > obj/wasm-mapfile.txt
cmp -s obj/native-mapfile.txt obj/wasm-mapfile.txt || { echo "native and wasm map-file reads differ" >&2; exit 1; }
if [ -n "${C4X_MAP_DIR:-}" ] && [ -d "$C4X_MAP_DIR" ]; then
  for F in "$C4X_MAP_DIR"/*.[mM][pP]; do
    B=$(basename "$F" | tr 'A-Z' 'a-z')
    node tools/wasm_check.mjs obj/wasm/ac.wasm mapfile "$F" > "obj/wasm-usermap-$B.txt"
    cmp -s "obj/native-usermap-$B.txt" "obj/wasm-usermap-$B.txt" || { echo "native and wasm differ on $B" >&2; exit 1; }
  done
  MAPS_LINE=", user map files $(ls "$C4X_MAP_DIR"/*.[mM][pP] | wc -l)"
fi
RULES_LINES="$(grep -c "result=0" obj/wasm-map.txt) map hashes, $(grep -c "^D " obj/wasm-map.txt) no-scatter maps, $(grep -c '^S ' obj/wasm-flow.txt) flow steps, faction file fixture + 14 built-in factions${FACTIONS_LINE:-}, map file fixture${MAPS_LINE:-}, intro attractor $(grep -c '^P ' obj/wasm-intro.txt) marks, sample + built-in rule dumps ($(tail -1 obj/wasm-builtin.txt | sed 's/.*hash=/hash /'))"
if [ -n "${C4X_RULES_FILE:-}" ] && [ -f "$C4X_RULES_FILE" ]; then
  node tools/wasm_check.mjs obj/wasm/ac.wasm rules "$C4X_RULES_FILE" > obj/wasm-userrules.txt
  cmp -s obj/native-userrules.txt obj/wasm-userrules.txt || { echo "native and wasm parse of the user rules file differ" >&2; exit 1; }
  RULES_LINES="$RULES_LINES, user rules file"
fi
echo "native = wasm: $(wc -l < obj/wasm-game.txt) game hashes, $(grep -c '^S ' obj/wasm-start.txt) start-rule games, $(grep -c '^A ' obj/wasm-auto.txt) auto games, play $(tr -d '\n' < obj/wasm-play.txt), $(wc -l < obj/wasm-oracle.txt) oracle lines, $RULES_LINES"
python3 tools/embed.py obj/wasm/ac.wasm web/template.html index.html version.txt
node tools/check_clean.mjs
# v0.23.8: private portrait guard, only with your own zip (nothing of it is copied)
if [ -n "${C4X_REAL_ZIP:-}" ] && [ -f "$C4X_REAL_ZIP" ]; then
  node tests/real_portraits.mjs
fi
