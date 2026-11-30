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
echo "smoke ok"
