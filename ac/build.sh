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
node tools/wasm_check.mjs obj/wasm/ac.wasm builtin > obj/wasm-builtin.txt
node tools/wasm_check.mjs obj/wasm/ac.wasm rules tests/fixtures/sample-alphax.txt > obj/wasm-sample.txt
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
if [ -n "${SMAC_FACTIONS:-}" ] && [ -d "$SMAC_FACTIONS" ]; then
  for F in "$SMAC_FACTIONS"/*.[tT][xX][tT]; do
    ./obj/native/ac_check faction "$F" > obj/native-smac-faction.txt
    node tools/wasm_check.mjs obj/wasm/ac.wasm faction "$F" > obj/wasm-smac-faction.txt
    cmp -s obj/native-smac-faction.txt obj/wasm-smac-faction.txt || { echo "native and wasm differ on $F" >&2; exit 1; }
  done
  FACTIONS_LINE=", real faction files $(ls "$SMAC_FACTIONS"/*.[tT][xX][tT] | wc -l)"
fi
node tools/wasm_check.mjs obj/wasm/ac.wasm mapfile tests/fixtures/sample-map.mp > obj/wasm-mapfile.txt
cmp -s obj/native-mapfile.txt obj/wasm-mapfile.txt || { echo "native and wasm map-file reads differ" >&2; exit 1; }
if [ -n "${SMAC_MAPS:-}" ] && [ -d "$SMAC_MAPS" ]; then
  for F in "$SMAC_MAPS"/*.[mM][pP]; do
    B=$(basename "$F" | tr 'A-Z' 'a-z')
    node tools/wasm_check.mjs obj/wasm/ac.wasm mapfile "$F" > "obj/wasm-smac-$B.txt"
    cmp -s "obj/native-smac-$B.txt" "obj/wasm-smac-$B.txt" || { echo "native and wasm differ on $B" >&2; exit 1; }
  done
  MAPS_LINE=", real map files $(ls "$SMAC_MAPS"/*.[mM][pP] | wc -l)"
fi
RULES_LINES="$(grep -c "result=0" obj/wasm-map.txt) map hashes, $(grep -c "^D " obj/wasm-map.txt) no-scatter maps, $(grep -c '^S ' obj/wasm-flow.txt) flow steps, faction file fixture + 14 built-in factions${FACTIONS_LINE:-}, map file fixture${MAPS_LINE:-}, intro attractor $(grep -c '^P ' obj/wasm-intro.txt) marks, sample + built-in rule dumps ($(tail -1 obj/wasm-builtin.txt | sed 's/.*hash=/hash /'))"
if [ -n "${SMAC_ALPHAX:-}" ] && [ -f "$SMAC_ALPHAX" ]; then
  node tools/wasm_check.mjs obj/wasm/ac.wasm rules "$SMAC_ALPHAX" > obj/wasm-smac.txt
  cmp -s obj/native-smac.txt obj/wasm-smac.txt || { echo "native and wasm parse of the real alphax.txt differ" >&2; exit 1; }
  RULES_LINES="$RULES_LINES, real alphax.txt"
fi
echo "native = wasm: $(wc -l < obj/wasm-game.txt) game hashes, play $(cat obj/wasm-play.txt | tr -d \"\n\"), $(wc -l < obj/wasm-oracle.txt) oracle lines, $RULES_LINES"
python3 tools/embed.py obj/wasm/ac.wasm web/template.html index.html version.txt
