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
echo "smoke ok"
