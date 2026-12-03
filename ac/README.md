# Colony4X – Alien Crossfire edition (`ac/`)

A fresh Ada core that recreates Sid Meier's Alpha Centauri: Alien Crossfire
step by step. The plan is in [`../docs/AC-DESIGN.md`](../docs/AC-DESIGN.md).
The v0.9 JavaScript game at the repo root stays as it is and serves as the oracle.

**Item 1:** the Ada/wasm core (RNG and FNV-1a matching `game.js`,
one `Act` entry point, an action log and events). The page has End turn,
Autoplay, an F9 / Debug report (`poncelet-report` v1), a build stamp, and a
one-time pick of a zip of your own SMAC folder. The zip is checked in the
browser and cached in IndexedDB; it is never uploaded.

**Item 2:** rule tables read from `alphax.txt` by an Ada
parser (numbers only; a bad line becomes a warning with its line number,
never a crash), a read-only Rules panel with one tab per section, and the
rule numbers in the F9 report. Without your zip the game uses a built-in
copy of the Alien Crossfire numbers (`src/ac-rules-builtin.adb`, numbers
only) with our own original names.

**Item 3:** the planet. `AC.Map` generates land and ocean,
elevation, rainfall, rockiness, rivers, native growth, monoliths and
bonus squares from the `#WORLDBUILDER` and `#WORLDSIZE` numbers; the same
seed always gives the same map. The page draws it as diamonds that wrap
round the planet: drag to scroll, wheel or +/− to zoom, click a tile for
its terrain and yields. With your zip it uses the terrain art of your
`texture.pcx`; without it, our own drawn tiles. New map takes a size, a
seed and the four world settings. F9 records the map seed, size, hash
and tile counts.

**Item 3b:** relief shading (light from the north-west,
deeper sea darker), named places and landmarks on the map, and in SMAC
mode your own planet maps from the zip (standard and huge), read by an
Ada reader (`AC.Map.File`, format in `../docs/MP-FORMAT.md`). Generated
maps get the same kinds of landmarks with our own names. If your planet
maps are missing, pick your zip once more: older caches did not keep
`.mp` files.

**Item 4:** a title screen and the start flow. Start Game
walks the map menu (random, customized, or your own planet maps in SMAC
mode), planet size and world settings, six difficulty levels and the game
rules (standard numbers or your `alphax.txt`), then the PLANETFALL! dialog
and the map at M.Y. 2100. Quick Start repeats your last setup. Random maps
label only their landmarks; in SMAC mode the landmark names come from your
own planet maps. The left side panel has Sound, Auto (walks the menus with
the defaults, then plays) and Debug (the F9 report). The zip import is
fixed: a saved copy from an older version asks for the zip again, and the
menu stays locked until every file is saved.

**Item 5:** the title shows a large, dark alien planet on
the right, lit from the left, in front of a drawn sky (stars, a distant
sun, two small planets). Game Rules has Customize Rules: 18 game options
as toggles with Standard Rules, OK and Back. They start at Standard and are
remembered for the next game and Quick Start. Only "supply pods only at
landing sites" acts so far (generated maps get no pods); the others are
stored, hashed and shown in the F9 report, and act in later items.

**Item 6:** Choose Your Factions, a window at the top left
over the title: leader portraits along the top, Play Selected Faction and
Play Random Faction, the seven factions of this game (each slot can swap in
any of the 14), and Info, Change Name, OK and Cancel. Below it, the leader's
portrait and quote. With your zip, the names, quote and profile come from
your own faction `.txt` files and the portraits from your faction `.pcx`
files, read in the page (`AC.Faction_File`); nothing is uploaded or
committed. Without it: our own names, leaders, lines and emblems. The
lineup, your faction and any new names are kept in the setup, Quick Start
and the F9 report. The setup is now saved on every choice (so Customize
Rules picks are kept even if you leave before starting), and F9 shows the
mode and rule options on screen. Faction strengths and weaknesses are read
and shown, and take effect in a later item.

**Item 7:** the faction Info box now reads as the original
(Leader, Background, Agenda, Tech, then strengths and weaknesses), and the
button toggles between Info and Quote. Change Name opens Customize Your
Faction (name, formal name, noun, adjective, title, description, gender;
Restore Defaults / OK / Cancel). OK opens Enter Your Name with Change Gender;
your name and gender are kept in the setup and Quick Start and used at
Planetfall. With your zip, picking a leader plays that leader's voice line
if your files have one, and menu clicks use a click sound from `fx/`
(pick the zip once more so the cache keeps the voices). Without it, the
browser's own speech voice reads our quotes. The Sound button mutes all of it.

**Item 8:** a Scan button below Debug checks sounds, voices,
portraits, your faction files, the cached copy of your zip and the saved
setup, plays a short sample of each sound, and saves
`colony4x-scan-<version>.json` with a pass/fail and reason per check. The
selected leader now speaks when Choose Your Factions opens and on every
pick; Planetfall plays the opening narration (male or female by your
leader); menu sounds differ for OK, Cancel, option toggles, faction picks
and opening windows, chosen from the names of your own sound files.

**Item 9:** an intro splash before the start screen: a Lorenz
attractor (integer maths in `AC.Intro`) draws itself to the intro music,
"Robert Boettcher presents" fades in at 0:05 and out by 0:18, "Robert Boettcher's
Colony4X" (the same type as the menu title) fades in at 0:25 and stays until the
music ends, the picture pulses at 2:14 and 2:56, and the menu music fades in at 3:16. Click or press a
key to skip; the Intro button in the side panel switches it off (`?intro=0`
does too). If your browser holds back sound until a click, the splash asks
for one; with Sound off it runs silently. The menu music loops gaplessly
behind the start screens and Choose Your Factions, fades out at Planetfall
and stays off in the game. All sounds, voices and music are measured and
brought to the same loudness (-20 LUFS); F9 and Scan list each level. Our own
music and the list of everything the game still needs are in
[`assets/`](assets/ASSETS.md); the page uses them when the zip has no equivalent.

**v0.19.1:** the menu loop is now Robert's Suno track "Unresolved Note" (2:38).

**v0.19.2:** the intro title is now "Robert Boettcher's Colony4X", in the menu title's type, fading in 7 seconds after "presents" has gone and staying until the music ends.

**v0.19.3:** the Lorenz attractor stays in the upper part of the splash; "Robert Boettcher presents" and "Robert Boettcher's Colony4X" sit in their own band below it, with a gap and a soft dark fade so the lines never cross the letters. Timing, fonts and audio are unchanged. On a phone in portrait the two stack.

**v0.19.4:** the skip hint is a row of its own under the title, and the title shrinks to fit the column beside the side panel with a margin on both sides, including on a narrow phone.

**v0.19.5:** a few seconds after the title is up, a quiet continue hint appears in that same row. From 0:45 the picture drifts slowly and its colour moves from green to teal to violet; at 2:14, 2:56 and 3:16 it brightens and spreads, still never crossing the text. Timing, fonts and audio are unchanged. Reduced-motion keeps the motion minimal.

**v0.19.6:** on Choose Your Factions, changing faction plays a short click (under half a second; in zip mode a short `fx` sound by measured length, otherwise the usual one faded at 0.4 s). When a leader's voice starts, that click fades out, and a new pick stops the previous voice at once. F9 logs the file, its length, and any cut.

**v0.21.1:** zip-mode art lookup prefers the top folder's main PCX files
(`console2.pcx` / `console.pcx`, `Units.pcx`, `flags.pcx`, `texture.pcx`,
`interface.pcx`, faction portraits) over `Color Blind Palette` and
`Alternative Art`. Those folders stay behind an `ac.artpack` setting hook
for a later option. The console is the native 257-pixel-high bar, centred
at the bottom of the window; sides stay black unless the end pieces tile
cleanly. `interface.pcx` is never painted as a whole sheet (only cut
pieces, none in this build). The map keeps the rest of the height.
Regression-tested with a synthetic zip that includes visibly different
subfolder copies and a 750×900 interface sheet.

**v0.21.0:** the original look in zip mode, on the desktop first. After
Planetfall the map opens in a close view on your units. Unexplored tiles are
black (a faint diamond grid is fine); fog is part of the hashed game state
(ABI 12, sight 1). Terrain is drawn with elevation lift so hills stand up.
Debug map controls (seed, size, New map, Art) are hidden unless you turn
them on with Debug. Units show a sprite (from `Units.pcx` when the zip has
it, otherwise a clearly sized drawn figure), a faction flag (`flags.pcx`),
a unit number and a `Faction (Unit)` label. The zip console is built from
`console*.pcx` / `interface.pcx`, stretched to the window width, with the
original layout (MENU, unit box, tile box, centre stats, TURN COMPLETE);
clean mode keeps our drawn frames. Unit text says `Moves 1`. Zip mode plays
faction `.amb` ambience (or a loop wav if the `.amb` is not wav-like); our
Suno tracks stay for clean mode. There is no music in a typical SMAC zip.

**v0.20.0:** after Planetfall the map opens on your Colony Pod (and a Scout). Scroll with drag, arrow keys and the screen edge; zoom with the wheel. A bottom console shows MENU, COMMLINK, the selected unit, the tile under the cursor, Mission Year, Energy, Econ, Psych, Labs and TURN COMPLETE (drawn frames, or zip `console*.pcx` / `interface.pcx` when the zip is loaded). You can move a unit tile by tile, found a base with the Colony Pod (B), and end the turn; the AI then plays and the year advances. Every order is in the F9 action log and a replay of that log returns the same hash. Clean mode is Red Team (Commander Mara Hess) against Blue Team (Captain Niels Voss), with code-drawn emblems and three original quotes each, spoken by the browser. Robert's Suno tracks play at planetfall and as map music (equal loudness, looped before their fade-out). The placeholder map is gone.

**v0.19.7:** the committed intro and menu tracks are fetched from the relative path first, then from jsDelivr and raw.githubusercontent at the pinned commit (a retry on a network failure); if the intro file still cannot load, the menu track plays instead. Scan lists every candidate and which one worked. Faction portraits are cropped from the layout of each `.pcx` (the Alien Crossfire files do not share one fixed rectangle). Quick Start from a fresh profile is logged in F9. In a non-English UI, zip-mode quotes carry a short "Original: English" note. Sounds held back by the peak ceiling are a Scan note, not a failure.

## Your SMAC files

Right-click your *Sid Meier's Alpha Centauri* folder, choose Compress…, and
pick `.zip`. Choose that zip once in the small box on the title screen. No SMAC or Alien
Crossfire file is ever committed to this repo. Without a zip, the game runs in
original-name mode with the same rule numbers.

## Build and test (developers)

    ./run-tests.sh   # native: oracle vs game.js (10,000 draws x 5 seeds), smoke, inflater, rules, maps
    ./build.sh       # AdaWebPack 24 wasm build, native = wasm check, writes index.html + version.txt

Box only, with your own `alphax.txt` (never committed):
`SMAC_ALPHAX=/path/to/alphax.txt ./build.sh` also checks that its numbers
equal the built-in copy, native = wasm, and
`SMAC_MAPS=/path/to/maps` checks that your `.MP` files read with no
warnings, native = wasm. `tools/gen_builtin.py` rebuilds
the built-in copy from `ac_check rules` output, and
`tools/check_names.mjs` checks that no original name equals a game name.
`SMAC_FACTIONS=/path/to/faction-txt-folder` (with `SMAC_ALPHAX`) checks that
every faction file reads with no warnings and that its special rules equal
the built-in numbers, native = wasm; `tools/gen_factions.py DIR ALPHAX`
rebuilds `AC.Faction_File.Builtin` (numbers only) from those files.

Optional browser check (needs `playwright-core`):
`node tests/browser_test.mjs`. It uses a synthetic zip with made-up contents.

## Credits

Title planet: drawn by `tools/make_planet.py` from "Earth Eastern
Hemisphere" (Blue Marble), NASA Visible Earth / MODIS, public domain,
reworked into an alien planet (new colours, cloud streaks, lighting).

Ideas inspired by [GLSMAC](https://github.com/afwbkbc/glsmac) (AGPL v3).
This is a reference for ideas and file formats only: no GLSMAC code is used.
Sid Meier's Alpha Centauri and Alien Crossfire are trademarks of their
owners. You need your own copy of the game to use its files.
