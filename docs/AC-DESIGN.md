# Colony4X: Alien Crossfire rules in Plain Ada (design doc, v2)

Date: 30 Nov 2026 (Europe/Berlin). Author: Grok Bot, for Robert Boettcher.
Status: v2.1. Robert's answers (30 Nov 2026) are folded in; item 1 has Go.

This replaces draft 1, the "fork GLSMAC" plan. The GLSMAC inventory from draft 1 is still useful as a reference and is kept unchanged in `DESIGN-v1-glsmac-inventory.md`. Appendix A has a short summary of it.

## 0a. Robert's answers (30 Nov 2026)

- **Clean-room mode** uses the **same numbers as AC**: numbers only, with no AC names or text. The public Autoplay link therefore tests the real rules.
- **F9 in SMAC mode** may include the parsed rule numbers, as plain integers.
- **Assets come from ONE zip** of his SMAC folder.
  - He picks it once on the start screen, and it's cached in that browser's IndexedDB.
  - The JS host parses the zip, including deflate: `DecompressionStream("deflate-raw")` where the browser has it, otherwise our own small inflater.
  - No CDN and no external library.
- **A fresh `ac/` core is fine.** We reuse code from branch `cursor/ada-wasm-demo-d895` and from v0.9. **The repo's goal is to recreate SMAC/AC.**
- **The AC map generator moves much earlier.** It's now item 3.

## 0. What changed since v1

| v1 (fork GLSMAC) | v2 (this doc) |
|---|---|
| Fork `afwbkbc/glsmac`, C++ and GSE scripts | **No fork, nothing sent upstream.** We continue in our own public repo, `RobertBoettcherSF/colony4x` |
| Native SDL2 desktop app | **Browser only.** One HTML file per build, tested through a commit-pinned githack link with Autoplay |
| C++ engine | **Plain Ada core compiled to wasm32**, written so it can move to SPARK without refactoring. A small JS host draws, plays sound and reads files |
| Rules hard-coded in scripts | **Alien Crossfire rules by default**, read at runtime from Robert's `alphax.txt` and followed as closely as possible. Tweaks come later |
| GLSMAC loads his SMAC folder from disk | His SMAC folder is **picked once in the browser** and parsed there. Nothing is ever committed or uploaded |

## 1. Goals and constraints

### 1.1 Goals
1. **A browser game that plays by SMAC/Alien Crossfire rules.** It's built step by step in the Colony4X repo, and every backlog item can be played in the browser.
2. **Robert's own assets.** With his SMAC folder picked, the game shows AC names, art, sounds and rule numbers, all read from his copy.
3. **A clean-room fallback mode.** Without SMAC files, the same engine runs with the same numbers as AC but original names and art, so the public githack link and Autoplay always work.
4. **Plain Ada, SPARK-ready** (D-001, D-014, D-022). SPARK proofs start only after Robert freezes features (D-008).
5. **Reuse Colony4X groundwork.** That means the JS v0.9 engine as the test oracle, the existing Ada/wasm toolchain and tests on branch `cursor/ada-wasm-demo-d895`, and the hunter-swarm package and host pattern.

### 1.2 Hard rules
- **GLSMAC (AGPL v3) is a reference for ideas and file formats only.** No GLSMAC code is copied or translated line by line, and no GLSMAC file lands in our repo. Credit uses "ideas inspired by" with a link, which is not an endorsement (PRACTICES, "Proof tables… and credit"). The same goes for any decompiled or reverse-engineered SMAC code: we don't use it.
- **SMAC/AC assets are never committed.** That covers PCX, WAV, MP3, TXT, FLC, CVR, WVE and fonts. They're never put into test fixtures, CI or zips either. Reports carry no SMAC text; an SMAC-mode F9 report may carry the parsed rule **numbers** (Robert, 30 Nov 2026).
  - Tests use **synthetic fixtures**: made-up files in the same format, with invented names and numbers.
  - Reports list file names, sizes and a hash only, never contents.
- **Assets load at runtime** from his own copy, from ONE zip of his SMAC folder, picked once (see 4.3). They're parsed in the browser and cached locally in that browser's IndexedDB. Nothing leaves the machine.
- **Keep for later; don't delete.** These stay in the data model and code paths, switched off by rule bits until their backlog item:
  - air movement
  - the AC terraform flags not yet used (condenser, mirror, borehole, sensor, bunker, airbase, mag tube)
  - Colony4X's underground (warrens, tunnels, flood/collapse)
  - sea units
  - the v0.9 JS edition and `classic.html`
  - the d895 Ada branch
- **F9 report and replay.** The report follows D-007/D-017: a `poncelet-report` v1 header with the current `col-feedback` content kept under `custom.col_feedback`. Every game is a seed plus an action log, the state hash is checked on replay, and native and wasm must produce the same hash.
- **The JS v0.9 engine is the oracle for every behaviour we port from Colony4X:** RNG, hash, map generator, fog, replay and log format. A port only counts as done when the Ada output matches `node` on the same seed (the d895 `tools/js_trace.mjs` pattern).
  - AC-specific rules have no JS oracle. They're checked against hand-worked fixtures taken from the rule numbers in `alphax.txt` and the in-game help texts (`helpx.txt`, `conceptsx.txt`). Robert can also compare side by side with his Steam copy.
- **Brain rules apply in full:**
  - Plan/Go per item (D-010), and merge plus the commit-pinned link after Go (D-024)
  - a D-005 stamp plus `version.txt`, bumped on every push
  - D-025 page defaults: en-GB/de/es/fr flags for our own UI text, a Sound off toggle, reduced motion and a visible Debug button
  - warning-free on GNAT 12.3 and 14 (D-012, D-015)
  - wasm builds with `-gnatp` and a native `-gnata` smoke (D-027)
  - the shared AdaWebPack at `~/toolchains/adawebpack-24` (D-016)

### 1.3 Repo layout (proposal)
- The repo root stays the live v0.9 (GitHub Pages) until Robert says to switch.
- The new edition lives in `ac/`:
  - `ac/src/`: the Ada core
  - `ac/web/`: host JS, template HTML and the asset parsers
  - `ac/tests/`: native smoke, oracle and fixture tests
  - `ac/tools/`: embed and stamp scripts, reused from d895 and hunter-swarm
  - `ac/index.html` and `ac/version.txt`: the build products
- Test link: `https://rawcdn.githack.com/RobertBoettcherSF/colony4x/<commit>/ac/index.html`. Autoplay runs with `?autoplay=1&seed=…`, and there's also a "Watch a game" button.
- Version: the stamp starts at `v0.10` and bumps the minor number each item, for example `v0.10 b20261201-1030 abc1234`.

## 2. What we reuse

| Source | What we take | How |
|---|---|---|
| Colony4X v0.9 JS (`game.js` in this repo, 1022 lines, at commit `90b4ee2`) | the single command entry point `act(S,{type,…})`, the `logEv` event kinds, `buildLog` / `replay`, `rand` (mulberry32 on `S.rs`), `ri`, `genMap`, fog (`updateSeen`, `markVis`), the autoplayer, `sim.js` batches, the test scripts `test-*.js` | **Oracle and design source.** We port them into Ada packages and check them against `node` on the same seeds. The JS stays in the repo unchanged |
| Branch `cursor/ada-wasm-demo-d895` (unmerged; last commit `808ddc76`, 8 Nov 2026) | `build.sh`, `tools/get-toolchain.sh`, `tools/embed.py`, `src/wasm_glue.c` (`__gnat_grow`, `__gnat_put_exception`), `tools/smoke_wasm.mjs`, `tools/browser_test.mjs`, `tools/js_trace.mjs` / `js_mechanics.mjs` (the JS-vs-Ada trace method), `web/template.html` | **Toolchain and test harness, reused as-is or lightly adapted.** Its rules core is one 9,167-line `src/colony.adb` that uses `Long_Float` and package-level state, so it isn't SPARK-ready. It stays on its branch as a reference for the Colony4X rules it already matches (map generator for seed 7919, warrens, tunnels, bombardment). We take ideas from it, not structure |
| hunter-swarm (`v0.8 b20261125-1308 65233d1`) | the package split `Swarm` (core: `type Game is limited private`, contracts, state passed in) / `Swarm.API` (integer exports, names collected by `build.sh` from `External_Name`) / `Swarm.Report` / `Swarm.Last_Chance`; `run-tests.sh` (gnatmake `-gnata -gnatwa -gnatwe`, static, checks for no libgnat); `tools/embed.py` (D-005 stamp in Europe/Berlin time, `+` when dirty) | **The template for the new core** |
| ada-bot-brain | D-001, D-004–D-007, D-012, D-015–D-017, D-022, D-025–D-027; the web-safe checklist; the wasm maths pitfalls (no `Elementary_Functions`; avoid `Float'Floor`; `Integer (Float)` rounds) | **Rules** |
| GLSMAC `main` (81ab9d48), https://github.com/afwbkbc/glsmac | how a SMAC install is laid out and detected (`ResourceManager.cpp`: `terran.exe`, `terranx.exe`, Arial Narrow fonts, WAVs in `fx/`); which PCX sheet holds what (unit sprites in `units.pcx`, pop icons in `newicons.pcx` / `aliencit.pcx`, facility art in `facs/facNNN.pcx`, base sprites and colours in `<faction>.pcx`, base names in `<faction>.txt`); its event model (validate / resolve / apply / rollback) | **Ideas and formats only (AGPL).** We read it, write our own code, and never copy |

## 3. Ada architecture

### 3.1 Principles
- **Web-safe subset in the core.** No tasking, no heap or allocators, no access types, no exception handlers, no `Text_IO`, fixed-size arrays and records only (D-001). Native runners and tests may use `Text_IO`.
- **Integer-only arithmetic in the rules.**
  - SMAC's own rules are integer maths, and integers make native and wasm agree bit-for-bit.
  - The JS oracle's `ri(S,n) = floor(rand*n)` is reproduced exactly as `(U32 * n) / 2**32` in `Unsigned_64`, with no float.
  - Percentages are integers scaled by 100.
- **All state lives in one record.** `type Game is limited private` holds bounded arrays: map, factions, units, bases, log and RNG. Every operation takes `G : in out Game` or `G : Game`, so there are no hidden globals. That makes adding SPARK `Global` and `Depends` later a matter of annotation, not a rewrite.
- **Contracts are written from the start:** ranged subtypes for every quantity, plus `Pre`/`Post` on every public subprogram, and `pragma Assert` for invariants. Loop invariants come later, during the SPARK item.
- **One command entry point.** `Act (G, Code, A, B, C, Result)` is the only way state changes, whether the player, the AI or Autoplay is acting (PRACTICES-games). Every action is logged, and an action that fails still costs what the rules say it costs.
- **One-way dependencies.** Rules never import host, report or render code (PRACTICES-games).
- **Size cap.** No source file over about 1,500 lines. A package grows by adding child packages.

### 3.2 Core packages (`ac/src/`)

| Package | Responsibility | First item |
|---|---|---|
| `AC` | root: limits (`Max_Tiles`, `Max_Units`, `Max_Bases`, `Max_Factions` = 8 incl. natives), ranged subtypes, result codes | 1 |
| `AC.Random` | mulberry32 on a `Unsigned_32` state, `Below (S, N)`; must match `game.js` `rand`/`ri` | 1 |
| `AC.Hash` | FNV-1a over a canonical integer serialisation of `Game`; the same canonical form is produced by the JS oracle tool | 1 |
| `AC.Rules` | the rule tables as fixed integer arrays: techs (prereqs, flags), chassis, weapons, armor, reactors, abilities, facilities, secret projects, Social Engineering choices and effects, terrain yields, constants from `#RULES`. Names are **not** stored, only an index the host maps to text | 2 |
| `AC.Rules.Text` | the `alphax.txt` reader: parses a byte buffer (sections such as `#RULES`, `#TECHNOLOGY`, `#CHASSIS`, `#WEAPONS`, `#DEFENSES`, `#REACTORS`, `#ABILITIES`, `#FACILITIES`, `#UNITS`, `#SOCIO`, `#FACTIONS`) into `AC.Rules`, and records a byte offset and length for each name so the host can show it | 2 |
| `AC.Rules.Fallback` | built-in tables for clean-room mode: the **same numbers as AC**, with original names in the host string table | 2 |
| `AC.Map` | tiles: elevation, rainfall, rockiness, feature bits (river, fungus, monolith, pods…), **all** terraform bits incl. kept-for-later ones, owner, and an `Underground` layer field kept for the Colony4X warrens | 3 |
| `AC.Map.Gen` | port of `genMap` (oracle-checked); an AC-style generator (ocean/erosion/clouds/native settings) as a later item | 3 |
| `AC.Factions` | faction slots, AC faction bonuses and penalties from `#FACTIONS` / faction files, energy reserves, labs | 4 |
| `AC.Units` | unit designs (chassis + weapon + armor + reactor + abilities), unit instances, morale; `Movement_Kind` = Land, Sea, Air, Immovable (Air kept for later) | 4 |
| `AC.Move` | move costs (roads, rivers, fungus, rough terrain, ZOC), pathing (bounded BFS as in v0.9) | 4 |
| `AC.Bases` | found base, population, nutrient box, worked tiles, yields, growth, drones/talents (psych later) | 5 |
| `AC.Production` | queue, minerals, unit/facility completion, hurry with energy, maintenance | 6 |
| `AC.Terraform` | former orders and turn counts per AC rules; sets `AC.Map` bits | 7 |
| `AC.Tech` | research points, tech choice, discovery, unlocks | 8 |
| `AC.Combat` | AC combat odds: weapon vs armor, morale, terrain, fortify/base/sensor bonuses, psi combat for natives | 9 |
| `AC.Fog` | per-faction explored/visible bitsets (port of v0.9 fog) | 11 |
| `AC.Social` | Social Engineering choices and effects (`#SOCIO`) | 13 |
| `AC.Natives` | mind worms, fungus spread, ecodamage, native spawning | 14 |
| `AC.Diplomacy`, `AC.Probe`, `AC.Projects`, `AC.Victory` | later items | 15+ |
| `AC.AI` | Autoplay and computer factions, using **only** `Act` and what a faction can see | 4 (basic), grows each item |
| `AC.Actions` | `Act` dispatcher, validation, action log ring (bounded), numeric event queue with dropped count | 1 |
| `AC.Save` | versioned byte buffer (header, version, seed, action log, optional snapshot) | 12 |
| `AC.API` | the only package with `Export`; owns the single `Game` instance | 1 |
| `AC.Report` | numeric report fields for F9 (counts, hashes, last errors) | 1 |
| `AC.Last_Chance` | last-chance handler that sends exception, file and line to the host (D-003) | 1 |

### 3.3 Integer-only export interface (`AC.API`, D-004)

All exports use C convention and integer arguments and results. The export prefix is `ac_`. `build.sh` collects the names from `External_Name` (hunter-swarm pattern), and the release build uses one `--export=` per name (D-006).

| Group | Exports (illustrative, fixed in item 1) |
|---|---|
| Lifecycle | `ac_ready`, `ac_abi_version`, `ac_new(seed_map, seed_ai, width, height, factions, difficulty, rule_bits)`, `ac_tick` (advance AI / Autoplay by one action) |
| Commands | `ac_act(code, a, b, c)` returns a result code (0 = ok, >0 = numbered refusal reason) |
| Queries | `ac_turn`, `ac_tile(x, y, field)`, `ac_unit(id, field)`, `ac_base(id, field)`, `ac_faction(id, field)`, `ac_rule(table, row, col)`, `ac_option_count(kind, owner)`, `ac_option(kind, owner, i)` |
| Draw | `ac_frame` (fill a frame buffer), `ac_frame_ptr`, `ac_frame_len` (versioned layout) |
| Events | `ac_event_count`, `ac_event(i, field)`, `ac_events_dropped`, `ac_events_clear` |
| Buffers | `ac_buf_ptr(kind)`, `ac_buf_cap(kind)`, `ac_buf_commit(kind, len)` for kind = rules text, save, action log. The host writes bytes into Ada-owned static memory. No pointers cross in the other direction (D-004) |
| Checks | `ac_hash`, `ac_rng_state`, `ac_last_error(field)`, `ac_check_*` self-tests |

Strings never cross the ABI. Names are offsets into the rules-text buffer, or indexes into the host's fallback string table. Event wording, sounds and the UI language all live in the host.

### 3.4 JS host (`ac/web/`)
- **`host.js`** instantiates from fetched bytes, not MIME streaming, because githack serves `application/octet-stream` (PRACTICES 8).
  - It keeps a small `Proxy` that returns 0 for missing imports, logging unknown names in dev.
  - It runs the input → `ac_act` → events → draw loop.
  - It runs Autoplay with `ac_tick` on a timer, with speed buttons.
- **`render.js`** uses a 2D canvas with an isometric tile view.
  - In SMAC mode it draws from his decoded PCX sheets, composited into an atlas.
  - In fallback mode it draws simple original shapes and colours.
- **`assets.js`** is the asset loader: picker, file index, cache and parsers.
  - PCX goes to RGBA: 8-bit RLE with a 256-colour palette trailer.
  - WAV and MP3 go through the browser's `decodeAudioData`.
  - TTF goes through the `FontFace` API.
  - The `alphax.txt` bytes are copied into the Ada rules-text buffer, and **Ada parses them**. Rules logic stays in Ada (D-014); PCX and audio decoding are presentation, so they stay in the host.
- **`report.js`** builds F9 and the Debug button report: `poncelet-report` v1 plus `custom.col_feedback` and `custom.assets` (mode, files found, sizes, hash, never contents).
- **`i18n.js`** holds en-GB/de/es/fr strings for our own UI. AC text comes from his files as it is.

## 4. Asset plan

### 4.1 Robert's install (read-only checks, 30 Nov 2026)
- **Folder:** `~/.steam/debian-installation/steamapps/common/Sid Meier's Alpha Centauri`
  - Steam Planetary Pack layout, with `terran.exe` and `terranx.exe`, so Alien Crossfire is included.
  - About 1.1 GB in total.
- **Subfolders:** `fx` (366 WAV), `voices` (154 MP3), `movies` (62 WVE), `facs` (47 PCX), `techs` (90 PCX), `projs` (37 PCX), `maps` (4 `.MP`), `saves`, `scenarios`, `Alternative Art`, `Color Blind Palette`.
- **File-name case is mixed.** For example `Units.pcx`, `Icons.pcx`, `Jackal.pcx`, `console_A.pcx`, `FACTION.TXT`. The file index must match names without regard to case, as GLSMAC's resolver does.
- **Sections in his `alphax.txt`** (section names only were read):
  - `#RULES #TERRAIN #RESOURCEINFO #WORLDBUILDER #WORLDSIZE #TIMECONTROLS`
  - `#TECHNOLOGY #CHASSIS #REACTORS #WEAPONS #DEFENSES #ABILITIES #MORALE #DEFENSEMODES #OFFENSEMODES #UNITS #FACILITIES #ORDERS #COMPASS #PLANS #TRIAD #RESOURCES #ENERGY #CITIZENS`
  - `#SOCIO #SOCECONOMY #SOCEFFIC #SOCSUPPORT #SOCTALENT #SOCMORALE #SOCPOLICE #SOCGROWTH #SOCPLANET #SOCPROBE #SOCINDUSTRY #SOCRESEARCH`
  - `#DIFF #BONUSNAMES #FACTIONS #NEWFACTIONS #CUSTOMFACTIONS #MANDATE #MOOD #REPUTE #MIGHT #PROPOSALS #NATURAL`
  - Secret projects are rows inside `#FACILITIES`, not a separate section.

### 4.2 File → system map

| His file(s) | Parsed by | Feeds | Item |
|---|---|---|---|
| `terranx.exe`, `alphax.txt` (presence only, plus size and hash) | host | detection: "Alien Crossfire found" | 1 |
| `alphax.txt` (fallback to `alpha.txt` only if he picks SMAC rules later) | **Ada** `AC.Rules.Text` | all rule tables (3.2) | 2 |
| `texture.pcx`, `ter1.pcx` | host PCX | terrain tiles, rivers, fungus, features | 3 |
| `Units.pcx`, `flags.pcx` | host PCX | unit sprites, faction flags | 4 |
| `<faction>.pcx` (e.g. `gaians.pcx`, `angels.pcx`, `fungboy.pcx`, `caretake.pcx`, `usurper.pcx`) and `<faction>.txt` | host PCX; Ada for the rule lines | faction colours, base sprites, base names, faction rules | 4–5 |
| `newicons.pcx`, `aliencit.pcx`, `Icons.pcx`, `interface.pcx`, `console*.pcx` | host PCX | base screen pop icons, UI frames | 5–6 |
| `facs/facNNN.pcx`, `projs/projNNN.pcx` | host PCX | facility and project pictures | 6, 15 |
| `techs/techNNN.pcx`, `TECHLONGS.TXT`, `TECHSHORTS.txt`, `blurbsx.txt` | host | research screen and datalinks text | 8 |
| `helpx.txt`, `conceptsx.txt`, `labels.txt`, `xscript.txt` | host (text by index) | help, labels, popups | 6+ |
| `fx/*.wav` | host `decodeAudioData` | UI, combat, terraform and turn sounds | 4+ |
| `voices/*.mp3` | host `decodeAudioData` | faction and leader voices | 19 |
| `ALPHC___.TTF`, `arialn*.ttf` | host `FontFace` | fonts in SMAC mode | 5 |
| `*.flc`, `movies/*.wve`, `*.cvr`, `maps/*.MP`, `saves/*.SAV` | not planned yet | leader animations, movies, 3D unit models, Map of Planet, original saves | later or never |

Fallback mode uses none of these. It draws original shapes and colours and uses original names from `ac/web/fallback-names.js`.

### 4.3 The one-time SMAC zip (decided)
- **Making the zip:** in the Nemo file manager, right-click the `Sid Meier's Alpha Centauri` folder and choose Compress… → `.zip`. No terminal is needed.
- **First visit:** the start screen offers **"Pick SMAC zip…"** (`<input type="file" accept=".zip">`). The host does the rest:
  1. It reads only the zip's central directory, using `File.slice`.
  2. It indexes the entries with lower-cased names, ignoring the top folder.
  3. It checks for `alphax.txt` and `terranx.exe`, case-insensitively.
  4. It shows **"Alien Crossfire found"**. If only `alpha.txt` and `terran.exe` are there, it shows "SMAC only (no Alien Crossfire)". Otherwise it shows "Not a SMAC zip", with the expected names.
  5. It stores the **zip file itself** in IndexedDB under the page origin. A `Blob` is kept as-is, so there's no copy in memory.
- **Later visits** to any commit-pinned `rawcdn.githack.com` or `raw.githack.com` link find the cached zip and skip the pick. Each githack host is its own origin, so it's one pick per host. "Forget SMAC zip" clears it.
- **Deflate:** entries are inflated on demand. The host uses `DecompressionStream("deflate-raw")` when present (WebKitGTK ≥ 2.40 ships Compression Streams; Mint 21.3's WebKitGTK version is still to be confirmed). Otherwise it uses the self-written inflater in `ac/web/inflate.js` (RFC 1951, stored, fixed and dynamic Huffman). That inflater is tested against `zlib` output in Node.
  - Item 1 only needs the directory and the presence checks. Item 2 is the first item that inflates `alphax.txt`.
- **Zip64:** a whole-folder zip is about 1.1 GB, which is under the 4 GB zip32 limit. Zip64 records are still recognised, and an entry that would need them gives a clear message.
- **Original-name mode:** the "Play without SMAC files" button starts at once. Clean-room mode is the default for the public link and for Autoplay.

## 5. Testing (no terminal for Robert)

- **His path:**
  - a commit-pinned githack link, sent after Go (D-024)
  - "Watch a game" or `?autoplay=1` for Autoplay
  - F9 or the Debug button pauses, asks "what did you expect?", and downloads the report
- **Our path, on the box and in CI:**
  - `./ac/run-tests.sh` runs the native smoke with `-gnata -gnatwa -gnatwe`, statically linked (D-002, D-015, D-027).
  - `./ac/build.sh` builds wasm with `-gnatp`, then embeds it and writes the stamp.
  - `node ac/tests/oracle.mjs` checks every ported Colony4X behaviour against `game.js` on the same seeds.
  - `node ac/tests/smoke_wasm.mjs` makes sure native and wasm agree on hashes. The wasm side is fed ticks in uneven chunks.
  - A browser check runs in WebKit, Firefox and Chromium, covering both the `application/wasm` and `application/octet-stream` MIME labels.
  - Synthetic AC-format fixtures stand in for SMAC files (1.2).
- **Golden replays:**
  - Each item adds one seed with an action log, and its final hash, to `ac/tests/golden/`.
  - An F9 report from Robert replays on the box to the same hash. In SMAC mode that needs the rule tables, so the report carries an `alphax.txt` hash, and on the box we rebuild the tables from the synthetic fixture with his numbers. **This needs his OK** (see question 2).
- **Fidelity checks for AC rules:**
  - Each rule item lists the `alphax.txt` fields and help-text paragraphs it implements.
  - Each one gets 3–5 hand-worked fixtures, for example "speeder, 2 moves, road → 6 road steps".
  - A **side-by-side note** tells Robert what to compare against his Steam copy, if he wants to.

## 6. Backlog (dependency order; each item is playable in the browser when shipped)

Sizes: S ≈ one session, M ≈ 2–3 sessions, L ≈ 4+ sessions. The working method is the usual one: "Plan for item N?" gets a 4–6 step plan ending "Any changes, or Go?", then the item is built after Go and shipped with a commit-pinned link.

1. **Minimal Ada wasm core, host and one-time SMAC zip pick, with a build stamp (S).**
   - *Scope:* `ac/` skeleton from the hunter-swarm template.
     - Packages: `AC`, `AC.Random`, `AC.Hash`, `AC.Actions` (only `End_Turn`), `AC.API`, `AC.Report`, `AC.Last_Chance`.
     - Build and test tooling from d895 and hunter-swarm: `build.sh`, `run-tests.sh`, `embed.py` with the D-005 stamp and `version.txt`.
     - Host: loads from bytes, has a turn counter and "End turn", and Autoplay ends turns on a timer.
     - Start screen with the one-time SMAC zip pick and IndexedDB cache (4.3), plus an original-name mode with no zip. The SMAC-mode badge shows "Alien Crossfire found", entry count and `alphax.txt` size.
     - Fallback mode is the default.
     - F9/Debug report: poncelet-report v1, with `custom.col_feedback` and `custom.assets`.
     - D-025 defaults.
   - *Done when:*
     - The githack link plays in GNOME Web and Firefox, and the stamp equals `version.txt`.
     - `AC.Random` matches `game.js` `rand`/`ri` for seeds 7919 and 1 over 10,000 draws.
     - The hash is the same native vs wasm.
     - F9 downloads a valid report.
     - Picking his zip shows "Alien Crossfire found" without uploading anything, and a reload skips the pick.
   - *Status:* shipped 30 Nov 2026 (v0.10).
2. **`alphax.txt` reader and rule tables (M).**
   - *Scope:* `AC.Rules`, `AC.Rules.Text` (Ada parser over the host-filled buffer), `AC.Rules.Fallback`. A read-only "Rules" panel lists techs, chassis, weapons, armor, reactors, facilities and Social Engineering with their numbers. Names come from his file in SMAC mode, or from our originals in fallback mode.
   - *Done when:*
     - Row counts per section match his file.
     - The synthetic fixture parses with no errors in native and wasm.
     - A malformed file gives a numbered error with a line number, not a crash.
   - *Status:* shipped 30 Nov 2026 (v0.11).
     - As built: `AC.Rules` (tables, column ranges, parser) and `AC.Rules.Builtin` (the AC numbers, generated by `tools/gen_builtin.py`; numbers only).
     - Sections: `#RULES`, `#TERRAIN`, `#RESOURCEINFO`, `#WORLDBUILDER`, `#WORLDSIZE`, `#TECHNOLOGY`, `#CHASSIS`, `#REACTORS`, `#WEAPONS`, `#DEFENSES`, `#UNITS`, `#FACILITIES` (with the secret projects), `#FACTIONS` and `#NEWFACTIONS`.
     - Later: Social Engineering (`#SOCIO` …), `#ABILITIES`, `#MORALE` and the other sections. Faction numbers live in the 14 faction files, not in `alphax.txt`; they come with the faction item.
3. **AC map generator and terrain view (M).**
   - *Scope:* `AC.Map` (all terraform bits and the underground field present but unused) and `AC.Map.Gen`.
     - The generator follows AC's own world settings: map size from `#WORLDSIZE`; ocean coverage, erosive forces, native life and cloud cover from `#WORLDBUILDER`.
     - It covers elevation, rainfall, rockiness, rivers, fungus, monoliths, unity pods and the AC landmarks.
     - It uses integer noise seeded by `AC.Random`.
     - The renderer is isometric, with `texture.pcx`/`ter1.pcx` in SMAC mode and flat colours in clean-room mode. Scroll, zoom and a tile info panel.
   - *Done when:*
     - The same seed gives the same map native and wasm.
     - The land/ocean share and the elevation, rainfall and rockiness bands for each world setting fall inside the ranges the `#WORLDBUILDER` numbers imply (fixture table).
     - SMAC mode draws his terrain art.
   - *Status:* shipped 30 Nov 2026 (v0.12).
     - As built: one Pure package `AC.Map` (tile record, generator, yields, counts, hash); no separate `AC.Map.Gen`. The tile record has the improvement bits, an underground field and an owner, all unused for now.
     - The generator reads `#WORLDBUILDER` (land, continents, hills, plateaus, rivers, cloud mass, rainfall, depth bands, fungus, continent ratio per size, islands) and `#WORLDSIZE`. It is our own reading of those numbers; the comments in `ac-map.adb` say which number drives which step.
     - Tests: 26 maps (4 seeds x 5 sizes, plus setting variants and two refusals) repeat exactly, are equal native and wasm, and are pinned in `tests/fixtures/map-hashes.expect`; the land share per ocean setting stays inside AC's bands.
     - Renderer: diamonds with horizontal wrap, drag, wheel/+/− zoom, click for terrain and yields. SMAC mode draws terrain from his `texture.pcx` (decoded in the browser); clean mode draws its own tiles. Rivers and monoliths are our own drawing in both modes.
     - Not yet: `ter1.pcx` sprites, unity pods, landmarks, forest. Yields are an assumption until the tech items (land: nutrients by rainfall, minerals on rolling/rocky, energy on rivers; at most 2 each).
   - *Item 3b (shipped 30 Nov 2026, v0.13):*
     - Relief: corner heights from the neighbouring tiles, light from the north-west, deeper sea darker.
     - `AC.Map.File` reads SMAC map files (format in `docs/MP-FORMAT.md`): terrain, height, rain, rocks, fungus, rivers, monoliths, bonus squares, pods, forest, improvements, landmarks, regions and named places; bad data gives warnings with positions.
     - Named places are drawn as map labels. Landmark effects follow the landmark list (crater, volcano, jungle, uranium, fresh water, canyon, geothermal, ridge, fossil ridge yields; ruins with monoliths, sargasso with sea fungus and pods, borehole cluster with boreholes, wreckage with pods).
     - The generator places the same kinds (15, no canyon) plus the largest seas and land masses, with our own names.
     - New map offers your planet maps in SMAC mode (the `x...` Alien Crossfire copies first). Native = wasm for both of Robert's files and the made-up fixture.
     - Not yet: `ter1.pcx` sprites, seed-scattered bonus squares and pods of map files, the nexus effect.
   - *Item 4 (shipped 1 Dec 2026, v0.14): title screen and start flow.* (Robert's numbering: the start flow is item 4; the factions item below follows as item 5.)
     - Zip import fix: cache format version 2 (older copies, or copies without `.mp` files, are stale and he is asked to pick again); a new pick clears the old facts first; Start and Quick Start stay locked with a progress bar until every file is saved; one IndexedDB connection with batched writes (64 files or 16 MB); Forget resets the file input so the same file can be picked again.
     - Title screen after his mockup 1: plain dark background, a reworked NASA Blue Marble Earth (public domain) on the right, the title scaled so it never touches the planet, menu Start Game, Quick Start, Scenario, Load Game, Multiplayer, View Credits, Exit Game (Scenario, Load, Multiplayer and Credits greyed; Exit goes to the landing page).
     - `AC.Setup` (Ada, pure) owns the start flow: map menu (random, customize, the Map of Planet, the Huge Map of Planet; Load Map File greyed), size, the four world settings, six difficulty levels, game rules (standard = built-in numbers, current = his `alphax.txt`, customize greyed), the faction screen (list greyed until item 5) and the PLANETFALL! dialog, then the map at M.Y. 2100. Quick Start repeats the last setup (localStorage); the first time it uses an average world, Gaians and the easiest level. Clean mode greys out the planet maps and current rules. 72 flow steps are pinned in `tests/fixtures/flow.expect`, native = wasm.
     - Random maps place and label landmarks only (no sea or land-mass names). In SMAC mode their names come from his own planet maps at run time; the size, difficulty and faction names come from his files too. Clean mode keeps our own names.
     - Left side panel: Sound, Auto (clicks the defaults through the menus, then plays from the player's view), Debug (F9 report, now with the setup and year), language flags and the build stamp.
     - Not yet: Scenario, Load Game, Multiplayer, View Credits, Load Map File, custom size, the faction pick and leader screen (item 6, now shipped), the Quick Start resign and score sequence.
   - *Item 5 (shipped 1 Dec 2026, v0.15): title planet, space and Customize Rules.* (Robert's numbering; the factions item below now follows as item 6.)
     - Title after his AC reference (facts only, no pixels copied): a much bigger, darker planet shows only its left limb as a curved band on the right (about 62–100 % of the width), lit from the left. It is our own rework of the NASA Blue Marble (public domain) into a rusty, red-brown, cloud-streaked alien world by `ac/tools/make_planet.py` (seeded noise, about 39 KB webp). Behind it a procedural canvas sky: a faint seeded starfield, a bright distant sun with a warm glow at the top left, and a small red and a small pale yellow planet further back.
     - Game rules now offer Customize Rules (always open). Its screen holds the 18 AC game options as on/off toggles plus Standard Rules, OK and Back. The labels are our own words in clean mode; SMAC mode reads them at run time from his own `script.txt` if present (never committed). The toggles start at Standard (the five victory types plus research by priorities) and are remembered in localStorage for the next game and Quick Start. Customize uses his `alphax.txt` numbers when his files are there, else the built-in ones.
     - `AC.Setup` keeps the options as a bit set (`Rule_Bits`, field 9); `AC.Game.Start` takes them and they are part of the state hash (canonical text v2) and the F9 report (bits, on, live, dormant). Auto walks the new screen by its default (OK). ABI 6.
     - Live today: *Supply pods only at landing sites* (no unity scattering) removes every supply pod from a generated map (`AC.Map.Drop_Pods`, pinned as `D` lines in `map-hashes.expect`); planet map files keep theirs. Dormant (stored, hashed, reported, act in later items): the five victory types, shared victory, no restarts, choose first base, slower research, tech on capture, research by priorities, fiercer rivals, no world survey, no random events, fast-forward start, save only on quit, random personalities and random agendas.
   - *Item 6 (shipped 1 Dec 2026, v0.16): Choose Your Factions.* (Robert's numbering.)
     - Laid out like the original (facts only): a window at the top left over the title with a row of leader portraits, Play Selected / Play Random Faction, the seven factions of this game (each slot has a dropdown to swap in any of the 14; the seven stay distinct), Info, Change Name, OK and Cancel; below it an info box with the big portrait and the quote (Info: the profile).
     - `AC.Faction_File` (Ada, pure) reads one faction file from a byte buffer: the faction section's head lines and fields (offsets only), the `#BLURB` and `#DATALINKS1/2` lines, the special rules as codes with integer parameters (TECH, FACILITY, UNIT, SOCIAL ±EFFECT …, 41 keywords), the AI values and warnings. `AC.Faction_File.Builtin` holds the same numbers for the 14 factions (generated from the faction files by `tools/gen_factions.py`, numbers only); his real files must read with 0 warnings and equal it (box-only check). Strengths and weaknesses act in a later item.
     - SMAC mode: names, ideology, leader, quote and profile come from his `<key>.txt`, the portraits from his `<key>.pcx` (the portrait band is found by fill density, not assumed), all read at run time from his cached zip. Clean mode: our own ideologies, leaders, lines and drawn emblems.
     - `AC.Setup` gains the lineup (fields 10–16), the renamed bits (field 17), Play Random (FNV of a host seed picks the slot) and Info; new names stay in the host (localStorage `ac.facnames`). PLANETFALL names the faction and leader. ABI 7.
     - Fixes from his first F9 report: the setup is saved after every choice (his Customize Rules picks, options 1 and 14 = 16386, were lost because it was saved only at game start), and F9 reports the mode and rule options on screen, plus the setup and a factions block, also before a game starts.
   - *Item 7 (shipped 1 Dec 2026, v0.17): faction screen polish, Customize Your Faction, Enter Your Name, sound.* (Robert's numbering.)
     - Info box as the original (facts only): LEADER / BACKGROUND / AGENDA / TECH, a blank line, then the strength and weakness lines, keys in light blue (SMAC mode: his `#DATALINKS1/2` lines at run time). The button reads Quote in info mode and Info in quote mode. The leader title is added only when the name does not already carry it (fixes "Colonel Col. …"). The title block moves below the panels and shrinks to fit, or hides when there is no room; a browser test asserts no overlap at 1920, 1280 and 390 px.
     - Change Name opens Customize Your Faction at the bottom right: Name, Formal, Noun, Adjective, Title, Description, Gender, with Restore Defaults / OK / Cancel (host words in `ac.facnames`, bit 17 in the setup as before).
     - OK on the faction screen opens Enter Your Name (`AC.Setup` screen 13, `Scr_Name`): "Name (Male/Female)", Change Gender, OK / Cancel. The setup gains `Leader_Gender` (field 18, default from the faction file's leader gender, `AC.Faction_File.Builtin.Leader_Gender`) and `Own_Name` (field 19); both are hashed. The name itself stays in the host (`ac.player`); PLANETFALL and Quick Start use it. Escape from PLANETFALL returns to the name screen. ABI 8.
     - Sound, SMAC mode: the zip cache (version 3) also keeps `voices/*.mp3` without digits in the name (faction lines, not tech/facility quotes); version-2 caches still work and show a hint to pick the zip again. The F9 report lists the audio files by folder and extension (names and counts, no content). Leader voice: matched at run time from the zip index (voices file named like the faction key, then the same name anywhere, then a voices file starting with the key; mp3 preferred). Menu click: the first `fx/*.wav` whose name contains click, button, menu or select, else a synthesized blip. All matches are logged in F9. Clean mode: speechSynthesis reads our own quote with an English voice picked by leader gender (voice name heuristics), silent if none. Everything honours the Sound toggle.
   - *Item 8 (shipped 1 Dec 2026, v0.18): Scan, voices, menu sounds.* (Robert's numbering.)
     - Root cause of "no voices" in v0.17 (from his F9 reports): the 16 voice files were cached (cache v3, +3.2 MB), but the leader voice was only started by clicking a faction slot, and he never clicked one (his faction was already selected); so no attempt was ever made or logged. Now the selected leader speaks when Choose Your Factions opens (not when coming back from Enter Your Name), on every slot pick, on Play Random and on a swap; every request and play (or the reason it did not play: sound off, no file, decode error, audio context blocked) is logged and shown in F9 (`audio.requests`, `audio.plays`).
     - Planetfall plays the opening narration: a voices file whose name starts with `opening` and ends in `m` or `f`, by the leader gender (setup field 18), matched at run time; original-name mode reads the Planetfall text with the browser's speech.
     - Menu sounds by event: `AC.Setup.Sound_Of (Screen, Item, Result)` (pure, integer) names the event of each step: click, OK, cancel (also Esc), toggle (rule options, Info, Change Gender), select (faction slots, Play Random), open (Customize Rules, Change Name), close. It is exported as `ac_flow_sound` and pinned per flow step (`snd=` in `flow.expect`, native = wasm). ABI 9. The host picks one fx `.wav` per event from the zip's file names with generic words only (ok/confirm; cancel/menu out/back; switch/toggle/change; menu up/open; menu down/close; select/data/pop; click/button/menu), shortest name first, each file used once where possible; original-name mode uses a soft tone per event.
     - Scan (left panel, below Debug): one click checks Web Audio and the autoplay state, the sound switch, the cache record and version, the stored file count, each needed file (rules, 14 faction `.txt`/`.pcx`, 14 voices, both openings, the event sounds) in the zip index, in IndexedDB (bytes) and readable with a good CRC, the faction files and the seven portraits, the saved setup against the engine (every field, the seven, validity, the typed name), then plays a short sample of every sound kind (each menu event, leader voice, opening; tones and speech in original-name mode) and tests the browser's audio element `play()` promise (autoplay policy). It writes `colony4x-scan-<stamp>.json` with pass/fail and a reason per check, the event-to-file mapping and the audio report: names, numbers and reasons only, never file contents.
   - *Item 9 (v0.19): intro splash, menu music, equal loudness, `ac/assets/`.*
     - `AC.Intro` (pure, integer): a Lorenz attractor in Q16 fixed point (sigma 10, rho 28, beta 8/3, midpoint steps of 1/128, saturating at +-100 units; the run stays within about +-48), `Steps_Until (T_Ms)` (180 steps a second at the start, 600 at the end, so the picture at a given time of the music is the same everywhere), `Spin`, and `Alpha (Cue, T_Ms)` in thousandths for the attractor, "presents" (0:05), the title "Robert Boettcher's Colony4X" (0:25, stays to the end; v0.19.2) and the pulses (2:14, 2:56); the menu crossfade is at 3:16 and the music ends at 3:19.6. Exported as `ac_intro_*`; ABI 10. Pinned in `tests/fixtures/intro.expect` (attractor at nine step counts, largest swing, cue table), native = wasm.
     - The host draws it on a canvas (the last 14,000 points in eight fading bands, slow turn, glow at the head and at the pulses), steps the engine to the audio clock, and shows the texts. It waits for a click when the browser blocks sound, runs silent with Sound off or when the file cannot be fetched, skips on click or key (not on the side panel), and respects `?autoplay=1`, `?intro=0` and the Intro button (`ac.intro`). Test knob: `?introseek=<seconds>`.
     - Menu music: the loop is a Web Audio buffer source with `loopStart`/`loopEnd` set to the first and last moment above -52 dBFS, so it repeats without a gap. It starts when a screen of the start flow is shown (after the intro, or after the first click), fades out over 2.5 s at Planetfall, stops in the game and returns on Back to title; Sound off stops it.
     - Equal loudness: every decoded buffer is measured (BS.1770 K-weighting, 400 ms blocks, absolute -70 and relative -10 LU gates, sample peak) and played at -20 LUFS (clamped to -30 .. +24 dB, peaks below -1 dBFS); the synthetic tones are measured the same way and sit 8 dB lower. Voices and narration duck the music by 9 dB. A limiter closes the chain. Speech synthesis cannot be measured and is listed as such.
     - `ac/assets/music/intro.mp3` and `menu.mp3` are Robert's own Suno tracks (committed with his approval, metadata stripped); `assets/ASSETS.md` lists every image, sound, voice and video the game needs with done / placeholder / to-make and the source. The zip's own music is used instead if it ever has `music/intro*` or `music/menu*`.
     - Scan and F9: music assets path and zip path, the Ada timeline and attractor, and an "equal loudness" check; `custom.audio` has `loudness`, `music` and `intro`.
   - The Colony4X `genMap` port is no longer needed. `game.js` stays the oracle only for RNG, hash, replay and fog.
4. **Factions, first units, movement, basic Autoplay (M).**
   - *Scope:*
     - `AC.Factions`: the 7 + 7 AC factions from `#FACTIONS`/`#NEWFACTIONS`, using original names in fallback mode.
     - `AC.Units`: designs from `#UNITS` (Scout Patrol, Colony Pod, Former at start, per AC rules).
     - `AC.Move`: AC move costs, roads and rivers, rough terrain, fungus, ZOC.
     - `AC.AI`: an Autoplay that explores and moves legally.
     - `Units.pcx` sprites and `fx/` move sounds.
   - *Done when:*
     - Hand-worked move-cost fixtures pass.
     - Autoplay runs 50 turns with no refusal loops.
     - The replay hash is stable, native equals wasm.
5. **Found bases, yields and growth (M).**
   - *Scope:* the Colony Pod founds a base using names from `<faction>.txt`. `AC.Bases` covers the work radius, worked tiles and auto-assignment, nutrient/mineral/energy yields from `#TERRAIN`/`#RESOURCES`, the nutrient box and growth, and starvation. Base sprite from `<faction>.pcx`, and a simple base panel.
   - *Done when:* yield and growth fixtures match the AC numbers, and Autoplay founds 3+ bases by turn 30.
6. **Production (M).** Build queue, minerals, unit and facility completion, energy hurry, maintenance. Facility list from `#FACILITIES`, with `facs/` art. *Done when:* the cost and hurry fixtures pass, and Autoplay builds formers, scouts and Recycling Tanks.
7. **Terraforming (M).** Formers do farm, mine, solar, road, forest and sensor, with AC turn counts and yield changes. The other AC flags stay switched off. *Done when:* yields change on the base panel, roads cut move costs, and the fixtures pass.
8. **Tech tree (M).** Labs from the energy split, research choice, discovery and unlocks from `#TECHNOLOGY`; datalink text and `techs/` art. *Done when:* the unlock chain fixtures pass, and Autoplay researches toward unlocks.
9. **Combat (M).** AC odds (weapon vs armor, morale, terrain, fortify, base defense, psi vs natives), damage rounds, retreat and capture rules as far as the help text states them. *Done when:* the odds fixtures pass and the combat log is in F9.
10. **Computer factions and conquest victory (M).** `AC.AI` plays every non-human slot with expand / build / research / defend, and conquest ends the game. *Done when:* a 6-faction Autoplay game reaches a winner, or turn 300, with no stalls.
11. **Fog of war (S).** Port of v0.9 fog, oracle-checked; the AI only sees what its faction sees. *Done when:* the oracle matches on the visible sets.
12. **Save and load (S).** Versioned buffer: seed plus action log, plus a snapshot. Saved to IndexedDB, with download and upload. *Done when:* load → replay gives the same hash.
13. **Social Engineering (M).** `#SOCIO` choices, effects, upheaval cost and faction preferences. *Done when:* the effect fixtures pass.
14. **Native life and planet (M).** Fungus, mind worms and natives, ecodamage and pops; psi combat details. *Done when:* the fixtures pass, and the spawn rate behaves sensibly in a 300-turn Autoplay batch.
15. **More facilities, secret projects, drones and talents/psych (L, repeatable).**
16. **Diplomacy and the Planetary Council (L).** `#MANDATE`, `#MOOD`, `#REPUTE`, `#PROPOSALS`, with text from `xscript.txt`.
17. **Probe teams (M).**
18. **Remaining victory types (M):** economic, diplomatic, transcendence, and AC's progenitor rules.
19. **Sound, voices and music (S–M).** Fuller `fx/` mapping and `voices/*.mp3`.
20. **Kept-for-later systems (each S–M):**
    - sea units and transports
    - air units (`Movement_Kind` Air)
    - the remaining AC terraform flags
    - the Colony4X underground (warrens, tunnels), behind a rule bit and off by default
    - an AC-style map generator
    - `.MP` planet maps, if a format reader is practical
21. **SPARK pass (L, only after Robert freezes features, D-008).** Stone → Bronze → Silver, with an honest list of unproved checks (D-011, D-022).

## 7. Open questions for Robert

All five v2 questions were answered on 30 Nov 2026 (section 0a). New questions will be added here as items raise them.

## Appendix A. GLSMAC reference summary (full inventory in `DESIGN-v1-glsmac-inventory.md`)

Reference: GLSMAC `main` 81ab9d48 (26 Nov 2026). AGPL v3, ideas and formats only.

- **Done there:** SMAC install detection and case-insensitive file lookup; PCX/TTF/WAV loading; perlin map generator; rendering and minimap; 14 factions with colours and base names; bases with pop types, growth and hunger; base screen; production with 2 facilities; faction energy; turns; TCP multiplayer with mid-game join.
- **Partial or placeholder there:** 4 native units only; native-only movement and combat formulas; hard-coded 0.4/0.2 labs and psych split; difficulty names only.
- **Missing there:** tech tree, unit design, colony pods, formers, terraforming actions (the flags exist), Social Engineering, diplomacy, AI, fog, secret projects, victory, save/load, `alpha.txt` parsing.
- **Useful format facts:**
  - unit sprite cells in `Units.pcx` are 100×75 with a 102-px morale x-shift
  - pop icons are 38×48 in `newicons.pcx` (y 501) and `aliencit.pcx` (y 41)
  - facility art is 215×215 in `facs/facNNN.pcx`
  - base sprites are a 100×75 grid in `<faction>.pcx`
  - `fx/` holds the WAVs, for example `cpu turn complete.wav`, `menu up.wav`, `psi attack.wav`

  Facts like these are what we take. The code isn't.
- The upstream Linux release needs glibc 2.38, and the FastDebug build of `main` fails at `src/main.cpp:157`. Neither matters for the browser plan.
