# Colony4X roadmap (Ada core, `ac/`)

Status: written 2026-12-04 against `ac/` v0.24.0; section 0, the rules build order, added 2026-12-08 at v0.29.3. Plain-English plan, not a
promise. Robert's order of priority: **mechanics and play feel first** (4X
rules, turn flow, sound), **graphics later**.

Full design target, system by system, with the build path: [`DESIGN-TARGET.md`](DESIGN-TARGET.md).

All names, words, numbers and pictures in this repo stay our own
([`CLEAN-ROOM-AUDIT.md`](CLEAN-ROOM-AUDIT.md)). Where we compare with the
original game we compare **behaviour only**.

## How we check behaviour (S-014)

For every gap below the same three steps are used:

1. **Experiment.** A short black-box run of the original on Robert's own
   copy, private to the build box (never committed). One question per
   experiment, e.g. "what happens at turn 1 with the survey-first option off".
2. **Raw-data log.** What was seen, written down privately with the setup,
   what is certain and what is not. Only the behaviour is carried over,
   in our own words, never labels, texts or numbers from the screen.
3. **Test in this repo.** The behaviour becomes a rule in the Ada core (or
   the page) with a native check in `ac/tests/ac_check.adb` and, where it is
   visible, a browser check (`ac/tests/*browser_test.mjs`, Chromium, Firefox,
   WebKit one after the other). Synthetic data only.

First experiment (start of a game, easiest level, survey-first option off),
as behaviour:

- the first base founds itself from the settler pod at the start; the pod is
  used up and only one scout is left;
- a scout has one move per turn;
- the turn ends by itself once no unit has a move left (no End Turn press);
- a move that is (probably) refused shows nothing at all;
- the view stays where it was, it does not follow the moving unit;
- no pop-ups between turns; the year goes up by one each turn.

Still open from it: the same start with the survey-first option on, at a
harder level, a clean refused move into water, the manual found-base order
and its name prompt, and whether the automatic end of turn is an option.

## 0. Rules build order (2026-12-08)

Robert, 2026-12-08: "We should aim to have them in 100% then build step by step." Every rule of the original now has an id and
a row in [`DESIGN-TARGET.md`](DESIGN-TARGET.md) (491 ids on 2026-12-08; the `rules` gate keeps the list and the doc in step). This is the order
we build the **must** rules in: mechanics before graphics, each build small, with a red test first, all gates green, and a
48-game batch before and after when a build moves the balance. **Later** rules (sea, air, covert teams, council, multiplayer,
editors) come after this list, in M3. Every must rule that is not done is named once below; the `rules` gate checks that.

<!-- build-order -->

| Build | Content | Rule ids |
|---|---|---|
| R1 (v0.29.4) | Workers stay and find work; capture between offworld and human sides; three seeds and Replay this report | TFM-24, AIB-06, CAP-04, OFW-03, SAV-03, SAV-04 |
| R2 (own build) | Research cost: easing over time, catch-up for a side behind, a gentler curve | RES-02 |
| R3 (own build) | The Hauler: convoy a tile's yield, melt into a build, caps, no support, brain terms | HAU-01, HAU-02, HAU-03, HAU-04, HAU-05, HAU-07, HAU-09 |
| R4 | Turn order inside a base, the warning before the last year, riot marker | TRN-01, TRN-04, UNR-15 |
| R5 | Combat core: strike against guard with modifier groups, rounds and hit points, wear, repair, the best defender, stack loss, unarmed units, odds window | CMB-01, CMB-02, CMB-03, CMB-04, CMB-12, CMB-13, CMB-14, CMB-15 |
| R6 | Combat terrain and bodies, morale levels, Elder stone visits | CMB-05, CMB-06, CMB-08, POD-04 |
| R7 | Capture: any size, facility loss, size 0, capture unrest, beasts in a base | CAP-02, CAP-05, CAP-10, UNR-12, WLD-16 |
| R8 | Social settings, first three rows, ratings and their tables, change cost, faction leanings | SOC-01, SOC-02, SOC-03, SOC-04, SOC-05, SOC-07, SOC-08, SOC-09, SOC-10, SOC-12 |
| R9 | What the ratings move: growth rating and boom growth, spirit, economy, industry, morale | GRW-02, GRW-04, GRW-05, UNR-13, ECO-04, ECO-09, CMB-09 |
| R10 | Unrest complete: second calming facility, order units, units abroad, specialist kinds, inspired citizens, Flourishing | UNR-05, FAC-11, UNR-06, UNR-07, UNR-09, UNR-10, UNR-11 |
| R11 | Economy: capital and waste by distance, faithful buying price, switching loss, production to energy, specialist energy | ECO-02, FAC-01, STA-10, ECO-06, ECO-08, FAC-45, ECO-12 |
| R12 | Tiles: the three cap-lifting advances, the wider radius, tiles by hand, stone cut details, recycling vats, base tile | YLD-02, YLD-07, YLD-08, YLD-09, YLD-14, FAC-03 |
| R13 | Terrain works: collector by height, forests with fixed yields that spread, exclusions, workers stacking, watchtower, rivers along edges | YLD-03, TFM-05, TFM-06, YLD-10, TFM-20, TFM-01, TFM-11, MOV-03 |
| R14 | Native growth and wild life: growth yields and roads, sides moving in growth, spires, mind-force contests, Harmony, life setting, nests | NGR-03, NGR-06, NGR-10, NGR-11, WLD-04, WLD-09, CMB-20, WLD-11, WLD-12, MAP-03, WLD-17, UDS-23, UDS-30 |
| R15 | Pollution complete: per-work weights, forestry hall, preserve, hard-level step | ECL-01, ECL-04, ECL-05, FAC-13, FAC-31, DIF-08 |
| R16 | Unit design: parts, bodies, strike and guard tiers, power plants, work modules, cost, first-of-a-kind, ready designs, disband and rehome, command post | UDS-01, UDS-02, UDS-03, UDS-04, UDS-05, UDS-06, UDS-08, UDS-09, UDS-11, UDS-44, FAC-27 |
| R17 | Research tree of our own (about ninety advances), lab facilities, advances from finds | RES-04, RES-11, FAC-07, FAC-08, FAC-19, RES-08 |
| R18 | Great projects, first wave: the race, loss with the base, buying, and six projects | PRJ-00, PRJ-0A, PRJ-0C, PRJ-01, PRJ-03, PRJ-04, PRJ-08, PRJ-13, PRJ-25, STA-08 |
| R19 | Nursery and growth facilities | GRW-11, FAC-02 |
| R20 | Diplomacy: states, truce, treaty, pact, moods, trust, talks, breaches, territory, commerce; machine sides at war by mood | DIP-02, DIP-03, DIP-04, DIP-05, DIP-06, DIP-07, DIP-08, DIP-09, DIP-10, DIP-14, ECO-07, AIB-08, AIB-10 |
| R21 | Planet events and level effects: timing, leaders and trailers, facility pairs, yield swings, machine build cost, protections, pods at size 1 | EVT-01, EVT-02, EVT-03, EVT-04, DIF-03, DIF-04, AIB-11, DIF-06, STA-06 |
| R22 | Orders and governor: go-to with waypoints, sentry, hold, explore, governor modes, automation per unit, fair information | MOV-09, MOV-11, AIB-02, AIB-14, AIB-03 |
| R23 | Start party and factions; planet setup; supply pods everywhere with the full set | STA-01, STA-02, MAP-01, MAP-02, MAP-05, POD-01, POD-02 |
| R24 | Score with the timed win bonus; support details; machine sides use every unit kind | WIN-08, UPK-07, AIB-12 |

<!-- /build-order -->

Graphics (section 2) follow the mechanics; the M1 and later milestones in DESIGN-TARGET map onto these builds as the
steps there say.

## 1. Feel: mechanics and play-feel gaps, in priority order (2026-12-04, kept for history)

Size: S = one build, M = two to four builds, L = five or more.

| # | Gap | What we have now | Verify against the original | Size |
|---|---|---|---|---|
| 1 | **Start rules** | pod and scout are placed, the player founds by hand | exp01 done; repeat with the survey-first option on and at a harder level; then native check of the start state per level and option | M |
| 2 | **Automatic end of turn** | End Turn button only | experiment: does it happen with units on hold, is it an option; native check of the turn counter, browser check that no press is needed | S |
| 3 | **Founding and growth** | found order, a base appears; no growth yet | experiment: found order, name prompt, growth turns on plain land; native check of size over N turns | M |
| 4 | **Production queue** | none | experiment: what a new base builds first, how the queue advances, what happens when an item is done; native check of the queue and completion turn | L |
| 5 | **Terrain yields** | yields per tile in the core and the tile info, not used yet | experiment: worked tiles around a base, yield of a few terrain kinds; native check of the totals per turn | M |
| 6 | **Research** | faction stock counters only, no advances | experiment: research per turn and when the first advance arrives; native check of points and the turn it lands | M |
| 7 | **Combat odds** | none (units do not fight) | experiment: a few fixed fights with known units on known terrain, many repeats; native check of the odds formula over seeded fights | L |
| 8 | **AI factions** | a simple AI that founds and moves | experiment: what an AI does in its first ten turns; seeded replays, native checks that AI turns are legal and deterministic | L |
| 9 | **Contact and talks** | none | experiment: when first contact happens and what choices it offers (behaviour only); page check of the dialog flow with our own text | M |
| 10 | **Planet events** | none | experiment: frequency and kind of random events early on; seeded native check of their rate | M |
| 11 | **Audio cues and music flow** | voices, clicks, turn sound and ambience in zip mode | experiment: which actions make a sound, when music changes or stops; browser check of the cue log (already in F9) | M |
| 12 | **Turn flow and pop-ups** | no pop-ups | experiment: which notices appear between turns and in which order; page check of the order with our own words | M |
| 13 | **Map follow and centre** | view stays; drag on empty ground pans; numpad moves the unit (v0.24.0) | exp01 says the view does not follow; add a centre-on-unit key and check that only it moves the view | S |
| 14 | **Refused-move feedback** | our note at the unit (v0.24.0) | exp01: the original shows nothing; keep ours as an option (it helps play), default to be decided by Robert | S |

Also waiting: **CX-37**, an Autoplay log file written when Autoplay is switched
off (S, page only, browser check that the file appears and parses).

## 2. Look: two tracks

### (a) Zip mode: still missing with the player's own files

- **Relief and coasts**: shore lines and raised land from the planet files,
  so the map reads like the player's own game.
- **Native growth overlay** on the tiles that carry it.
- **Bases from the faction sheets**: the base picture of each faction taken
  from its own atlas, not our drawing.
- **Console frame** cut from the interface files (pieces, panels, corners),
  completing the bar we draw today.
- **Pod model**: the settler pod from the player's model files, like the scout.

Each item: a cut found from the file's own layout (as the portraits in
v0.23.9), a private real-zip guard with numbers only, and a synthetic fixture
in the repo. Size: M each, relief and coasts L.

### (b) Clean mode: our own art (needed for stage 2 and release)

No assets, names or text from anywhere else. Goal: the same readability as
zip mode, in our own style.

- tile set (land kinds, water depth, relief, coasts) drawn by us; M
- units (pod, scout, later fighting units) with eight facings; M
- bases by size and faction colour; S
- console and panels in our own frame; S
- faction emblems and leader pictures (our emblem today); M
- sounds and music of our own for every cue in the F9 cue list; M

Check: screenshot tests at three window sizes, contrast and size checks of
labels, and the clean-room check (`check_clean`) on every build.

## 3. Milestones

### Stage 1: plays similar with the zip

| Step | Content | Size | Proof |
|---|---|---|---|
| 1.1 | Start rules + automatic end of turn | M | native start-state checks per level; browser check of a 5-turn game without End Turn |
| 1.2 | Founding, growth, yields | M | native checks of base size and totals over 20 seeded turns |
| 1.3 | Production queue | L | native queue checks; replay hash unchanged after save and reload |
| 1.4 | Research | M | native checks of points per turn and first advance turn |
| 1.5 | Audio flow and turn notices | M | F9 cue log in the browser test; notice order check |
| 1.6 | AI factions, first pass | L | 100 seeded AI games without illegal actions, native = wasm hashes |
| 1.7 | Combat | L | odds checks over seeded fights |
| 1.8 | Zip look items from 2(a) | L | private real-zip guards, synthetic fixtures |

### Stage 2: plays without the zip

| Step | Content | Size | Proof |
|---|---|---|---|
| 2.1 | Own data for everything stage 1 uses (rules, names, texts) | M | `gen_own_data.py` output checked, no zip needed in any test |
| 2.2 | Own art and sound from 2(b) | L | screenshot tests, `check_clean` |
| 2.3 | Contact, talks and events with our own text | M | page checks in en, de, es, fr |

### Stage 3: mobile

| Step | Content | Size | Proof |
|---|---|---|---|
| 3.1 | Touch: tap to select, drag to move, two-finger pan and zoom | M | browser tests with touch emulation |
| 3.2 | Small screens: console and dialogs that fit 390 px wide | M | screenshot tests at phone sizes |
| 3.3 | Performance on a phone-class device | S | frame time budget in the browser test |

### Stage 4: triple copyright check

| Step | Content | Size | Proof |
|---|---|---|---|
| 4.1 | Automatic: `check_clean` term list reviewed and extended | S | run on every build |
| 4.2 | Second pass by another bot: every name, text, number table, image and sound traced to its source | M | written audit in `CLEAN-ROOM-AUDIT.md` |
| 4.3 | Third pass by Robert (or a person he names) before release | S | signed-off list |

## 4. Risks and open questions for Robert

Risks:

- Experiments are slow and partly uncertain (coordinates and refusals were
  hard to read in exp01). Each item may need two or three runs.
- Combat and AI are large; they can hold up stage 1 for many builds.
- The more the feel matches, the more care is needed to keep words,
  numbers and pictures our own.
- The WebKit wide-window console check still fails (pre-existing).

Questions, one per item:

1. Start rules: should our start copy the original (base founds itself, one scout left) or keep founding by hand as an option?
2. Automatic end of turn: on by default, or a setting that is off at first?
3. Founding and growth: do you want the name prompt when a base is founded?
4. Production queue: is a simple one-item queue enough for stage 1?
5. Terrain yields: is it fine to show yields on every tile, or only in a base view?
6. Research: pick the next advance yourself, or automatic at first?
7. Combat odds: should the odds be shown before a fight?
8. AI factions: how strong should the AI be at the easiest level?
9. Contact and talks: needed for stage 1, or can it wait for stage 2?
10. Planet events: in stage 1, or later?
11. Audio cues and music flow: which three sounds matter most to you?
12. Turn flow and pop-ups: should notices between turns stay off, as in the original?
13. Map follow and centre: which key should centre the view on the selected unit?
14. Refused-move feedback: keep our note at the unit, or show nothing like the original?
15. CX-37 Autoplay log: where should the file go, a download or the F9 report?
16. Clean-mode art: do you have a style reference of your own, or should we propose one?
17. Mobile: phones only, or tablets as well?
18. Copyright check: who does the third pass?
