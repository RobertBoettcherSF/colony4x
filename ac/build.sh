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
node tools/wasm_check.mjs obj/wasm/ac.wasm oracle > obj/wasm-oracle.txt
cmp -s obj/native-game.txt obj/wasm-game.txt || { echo "native and wasm game hashes differ" >&2; diff obj/native-game.txt obj/wasm-game.txt >&2; exit 1; }
cmp -s obj/native-oracle.txt obj/wasm-oracle.txt || { echo "native and wasm oracle lines differ" >&2; exit 1; }
echo "native = wasm: $(wc -l < obj/wasm-game.txt) game hashes, $(wc -l < obj/wasm-oracle.txt) oracle lines"
python3 tools/embed.py obj/wasm/ac.wasm web/template.html index.html version.txt
