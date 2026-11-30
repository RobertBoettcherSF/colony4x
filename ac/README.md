# Colony4X – Alien Crossfire edition (`ac/`)

A fresh Ada core that recreates Sid Meier's Alpha Centauri: Alien Crossfire
step by step. The plan is in [`../docs/AC-DESIGN.md`](../docs/AC-DESIGN.md).
The v0.9 JavaScript game at the repo root stays as it is and serves as the oracle.

**Item 1 (this build):** the Ada/wasm core (RNG and FNV-1a matching `game.js`,
one `Act` entry point, an action log and events). The page has End turn,
Autoplay, an F9 / Debug report (`poncelet-report` v1), a build stamp, and a
one-time pick of a zip of your own SMAC folder. The zip is checked in the
browser and cached in IndexedDB; it is never uploaded.

## Your SMAC files

Right-click your *Sid Meier's Alpha Centauri* folder, choose Compress…, and
pick `.zip`. Choose that zip once on the start screen. No SMAC or Alien
Crossfire file is ever committed to this repo. Without a zip, the game runs in
original-name mode with the same rule numbers.

## Build and test (developers)

    ./run-tests.sh   # native: oracle vs game.js (10,000 draws x 5 seeds), smoke, inflater
    ./build.sh       # AdaWebPack 24 wasm build, native = wasm check, writes index.html + version.txt

Optional browser check (needs `playwright-core`):
`node tests/browser_test.mjs`. It uses a synthetic zip with made-up contents.

## Credits

Ideas inspired by [GLSMAC](https://github.com/afwbkbc/glsmac) (AGPL v3).
This is a reference for ideas and file formats only: no GLSMAC code is used.
Sid Meier's Alpha Centauri and Alien Crossfire are trademarks of their
owners. You need your own copy of the game to use its files.
