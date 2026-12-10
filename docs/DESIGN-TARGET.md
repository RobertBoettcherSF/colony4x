# Colony4X design target

Status: rules pass on 2026-12-08 against `ac/` v0.29.3 (Robert, 2026-12-08: "We should aim to have them in 100% then build step
by step"). First written 2026-12-05 against v0.26.8.

This is the whole game we are building toward. Every rule of the original game, base game and expansion, has an id below, in the
section of its system, in our own words, with what our code does today, what is missing and how much it matters. We build from the
must-haves in the order of [`ROADMAP.md`](ROADMAP.md), mechanics before graphics.

**Method, per system** (Robert, chat, 2026-12-05 12:10 CET):
1. **As in the original:** write down how the rule works.
2. **Implemented:** build it like that.
3. **Tuning after test:** change what plays badly, and log it.

> "write it in design doc as it is in original game / try to implement like that / after testing
> consider what might be changed to work better" (Robert, chat, 2026-12-05 12:10 CET)

**Release gate:** no system ships with an empty **Tuning after test** line. Before any release every baseline number is replaced
with our own tuned value and logged under Tuning after test (S-014.3).

**In code,** baseline constants live in one table marked `-- TESTING BASELINE, retune before release`, so every one of them can be
found and replaced.

**Rule tables.** Each system section opens with a table of its rules:
- **Id:** a fixed rule id, listed with its label in [`rules-ids.txt`](rules-ids.txt). The `rules` gate (`tools/check_rules.sh`) fails
  when an id has no row here, a row has no id there, a status or priority word is not one of those below, or the coverage counts
  are off.
- **Rule:** our own short label.
- **As in the original:** the mechanism, in our own words. The original's exact numbers and formulas are not in this repo: they
  stay in a private baseline file off the repo, and the code may use them only as TESTING BASELINE constants until tuned. Where
  we already have a value, the Implemented column gives **our current value**.
- **Status:** **done** (in the game), **partial** (some of it is in), **missing** (not in the game), **excluded** (left out by our
  values: no atrocities, nothing gas-like, no mass or base destruction, no harm to people, no real weapon names).
- **Implemented:** what our code does, with its module or function (`ac/src`) and the build.
- **Missing:** what is left to build.
- **Priority:** **must** (needed for the game to play like the original, single player), **later** (breadth: sea, air, covert
  teams, council, multiplayer, editors), **-** for excluded rules.

Rules that still hold:
- All names, words and pictures in this repo are ours ([`CLEAN-ROOM-AUDIT.md`](CLEAN-ROOM-AUDIT.md), [`GLOSSARY.md`](GLOSSARY.md)).
  A rule is described by what it does; facilities, projects and parts that we have not built yet are named by their effect, and
  get a name of our own in the glossary when they are built.
- Behaviour is checked as behaviour only (S-014; see [`ROADMAP.md`](ROADMAP.md)).
- No value here is claimed to be anyone else's.

## Coverage

Counted from the rule tables (2026-12-08, v0.29.3). "Must-have open" counts must rules that are partial or missing.

<!-- coverage -->

| Area | Section | System | Ids | Done | Partial | Missing | Excluded | Must-have open |
|---|---|---|---|---|---|---|---|---|
| TRN | 1 | Turn flow and calendar | 7 | 2 | 2 | 3 | 0 | 2 |
| STA | 2 | Start and founding | 10 | 5 | 4 | 1 | 0 | 5 |
| GRW | 3 | Growth and size limits | 12 | 6 | 1 | 5 | 0 | 4 |
| YLD | 4 | Tiles and yields | 14 | 4 | 7 | 3 | 0 | 7 |
| NGR | 5 | Native growth | 14 | 6 | 3 | 5 | 0 | 4 |
| WLD | 6 | Wild life | 18 | 6 | 4 | 8 | 0 | 6 |
| UNR | 7 | Unrest | 15 | 4 | 3 | 8 | 0 | 9 |
| UPK | 8 | Upkeep and unit support | 9 | 5 | 1 | 3 | 0 | 1 |
| ECL | 9 | Pollution and planet backlash | 10 | 4 | 4 | 2 | 0 | 3 |
| MOV | 10 | Terrain movement and zones of control | 13 | 4 | 5 | 4 | 0 | 3 |
| TFM | 11 | Terrain improvement | 24 | 7 | 3 | 14 | 0 | 5 |
| RES | 12 | Research | 13 | 6 | 4 | 3 | 0 | 3 |
| FAC | 13 | Facilities | 48 | 7 | 5 | 35 | 1 | 11 |
| PRJ | 14 | Great projects | 42 | 0 | 0 | 42 | 0 | 9 |
| UDS | 15 | Units and unit design | 46 | 1 | 3 | 38 | 4 | 12 |
| CMB | 16 | Combat and morale | 20 | 0 | 4 | 16 | 0 | 13 |
| DIP | 17 | Contact, diplomacy and territory | 16 | 1 | 3 | 11 | 1 | 10 |
| SOC | 18 | Social settings | 12 | 0 | 2 | 10 | 0 | 10 |
| CNC | 18 | Council | 7 | 0 | 0 | 7 | 0 | 0 |
| ECO | 19 | Economy | 14 | 4 | 2 | 8 | 0 | 7 |
| POD | 20 | Exploration finds | 7 | 0 | 3 | 4 | 0 | 3 |
| EVT | 21 | Planet events | 10 | 0 | 3 | 7 | 0 | 4 |
| AIB | 22 | Computer sides (AI), governor and Auto | 14 | 6 | 2 | 6 | 0 | 7 |
| DIF | 23 | Difficulty levels | 12 | 5 | 2 | 5 | 0 | 4 |
| WIN | 24 | Victory, score and end of term | 11 | 3 | 1 | 7 | 0 | 1 |
| SAV | 25 | Save, load, seeds and multiplayer | 7 | 4 | 1 | 2 | 0 | 0 |
| SEA | 26 | Sea units and sea bases | 8 | 1 | 1 | 6 | 0 | 0 |
| AIR | 26 | Air units and orbit | 7 | 0 | 0 | 7 | 0 | 0 |
| COV | 26 | Covert teams | 11 | 0 | 0 | 10 | 1 | 0 |
| MNU | 27 | Menus | 3 | 1 | 0 | 2 | 0 | 0 |
| MAP | 28 | Planet and map | 11 | 5 | 5 | 1 | 0 | 4 |
| CAP | 29 | Base capture and loss | 10 | 3 | 3 | 3 | 1 | 3 |
| HAU | 30 | Hauler and convoys | 9 | 0 | 0 | 9 | 0 | 7 |
| OFW | 31 | Offworld sides | 7 | 1 | 0 | 6 | 0 | 0 |
| **all** | | | **491** | **101** | **81** | **301** | **8** | **157** |

<!-- /coverage -->

Rules the sources do not settle are listed under [Open for Robert](#open-for-robert) with the default that holds until a black-box
run or Robert decides.

### Systems and build steps

| # | System | Steps |
|---|---|---|
| 1 | Turn flow and calendar | 1, 44 |
| 2 | Start and founding | 14 (done) |
| 3 | Growth and size limits | 2, 15 |
| 4 | Tiles and yields | 4, 19 |
| 5 | Native growth | 3, 4 |
| 6 | Wild life | 5, 6, 25 |
| 7 | Unrest | 7, 23 |
| 8 | Upkeep and unit support | 8, 9 |
| 9 | Pollution and planet backlash | 10 |
| 10 | Terrain movement and zones of control | 18, 19 |
| 11 | Terrain improvement | 18, 19 |
| 12 | Research | 20, 21, 38 |
| 13 | Facilities | 2, 7, 22, 38 |
| 14 | Great projects | 32, 38, 39 |
| 15 | Units and unit design | 28 |
| 16 | Combat and morale | 26, 27, 29 |
| 17 | Contact, diplomacy and territory | 30, 31 |
| 18 | Social settings and council | 24, 36 |
| 19 | Economy | 8, 23, 31 |
| 20 | Exploration finds | 34, 35 |
| 21 | Planet events | 10, 33 |
| 22 | Computer sides (AI) and Auto | every step |
| 23 | Difficulty levels | 40 |
| 24 | Victory, score and end of term | 37a (done), 37, 39 |
| 25 | Save and load | 16 |
| 26 | Sea, air and covert units | 41, 42, 43 |
| 27 | Menus | v0.29.3 (done) |
| 28 | Planet and map | 35, 44 |
| 29 | Base capture and loss | 37, 45 |
| 30 | Hauler and convoys | 46 |
| 31 | Offworld sides | 47 |

## 1. Turn flow and calendar

<!-- rules:TRN -->

**Rules (TRN):** 7 ids: 2 done, 2 partial, 3 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| TRN-01 | Turn order inside a base | Each base runs its turn in a fixed order: tally yields and support, add production and finish a build, grow or starve, pay unit support, settle riot or flourishing, add research, roll pollution, add to the reserve, pay upkeep. | partial | `Base_Turn` runs food, production, growth, support, energy; `Upkeep_Turn`, `Pollution_Turn`, `Research_Turn` after it | riot after growth, research added per base, our order checked against this list | must |
| TRN-02 | One year per turn | The calendar moves one year with every turn from the first landing year. | done | `AC.Setup.Year` (v0.28.8) | - | must |
| TRN-03 | Last year of the term by level | The term ends at a set last year, earlier on the three hardest levels. | done | `Retire_Year` 300 / 240, `End_Term` (v0.28.1) | - | must |
| TRN-04 | Warning before the last year | The player is warned a set number of years before the term ends. | missing | - | the warning note and window | must |
| TRN-05 | Retire at any time | The player may end the game early from the Game menu and is scored as at term end. | missing | menu entry greyed (v0.29.3) | retire command with score | later |
| TRN-06 | Time controls | Optional per-turn time limits in several presets for multiplayer play. | missing | - | time limit presets | later |
| TRN-07 | Move order of the sides | The player moves, then each machine side in slot order; multiplayer may move at once. | partial | `Do_End_Turn` runs the machine sides in slot order | simultaneous mode (multiplayer only) | later |

<!-- /rules:TRN -->

- **Testing baseline:**
  - The turn ends by itself once no unit can move. There are no pop-ups between turns.
  - The view does not follow a moving unit.
  - The colony year moves on as turns pass.
  - The term ends at a last turn (later on easier levels), with an early warning.
  - Inside a base, a turn runs food, production, growth, support, energy.
- **Now:** partial. Automatic end of turn (v0.24.2); the term now really ends at the last turn and shows
  a result window (v0.28.1). Calendar (v0.28.8): one colony year per turn, the colony starts in year 1.
- **As in the original:** one year passes with every turn (Robert, 2026-12-06, "like the original game, one year per turn").
  Our own numbers: start year 1, so the year of a turn is the turn number; the term stays 300 turns (240 on the three hard
  levels), which is now retire year 300 (240).
- **Implemented:** `AC.Setup.Year (T) = Start_Year + T - 1`; `Retire_Year` 300 / 240; a term of N years ends on turn N
  (`Default_Term_Year` 300); the conquest bonus still counts the turns left, halved. Page text unchanged: "Year N", the result
  window says "colony year N".
- **Left:** an early warning before the last turn.
- **Unclear:** whether the automatic end of turn is an option. Black-box: look for it in the
  preferences.
- **Tuning after test:** (v0.28.8) none needed for the calendar: the turn limits did not change, so no long game or score moved; only
  the year numbers, the short test terms (a 20-year term is 20 turns now) and the hashes of runs that set a term did. (v0.28.1) the browser Auto cap is one turn past 300 so turn 300 is played and
  ends the game; long browser runs at the harder levels stop on their earlier term end.

## 2. Start and founding

<!-- rules:STA -->

**Rules (STA):** 10 ids: 5 done, 4 partial, 1 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| STA-01 | Landing party | Each side lands with a small fixed party: settler pods, an armed scout and a worker, plus its faction's extras. | partial | `Land` places a pod and a scout per side (v0.24.1) | the exact party (second pod, worker), faction extra units | must |
| STA-02 | Faction start bonuses | A faction starts with its own free advances, energy, units and free facilities in each new base. | partial | faction traits for size limit, support, restlessness, study (`AC.Faction_File`) | free advances, free facility per base, starting energy | must |
| STA-03 | Founding a base | A settler pod founds a base on a land tile (or a sea tile with the sea advance); the base tile gets a road and works itself. | done | `Do_Found` (v0.24.1) | sea founding (SEA-02) | must |
| STA-04 | Gap between bases | A new base needs at least one free tile to the next base. | done | our own rule (Robert): one-tile gap, `Min_Base_Dist` (v0.26.7) | - | must |
| STA-05 | No base on an Elder stone | A base cannot stand on an Elder stone tile. | done | `Err_Stone` (v0.27.0) | - | must |
| STA-06 | Settler pod at size 1 | Building a settler pod costs one size; at size 1 it empties the base, except on the easiest two levels where it waits. | partial | a pod waits for size 2 on every level | removing the base on the harder levels | must |
| STA-07 | Help for weak starts | A poor landing site gets extra settler pods. | done | `Site_Rating`, `Help_Level`, `Ev_Helped` (v0.28.7) | - | must |
| STA-08 | New base starts at size | A new base starts at size 1 (bigger with a great project) and gets a free facility if its faction has one. | partial | size 1 | project and faction free facility | must |
| STA-09 | Base names from lists | Each faction names its bases from its own lists, a coastal base from a second list; numbers once a list runs out. | done | `OWN_BASE_NAMES`, zip-mode lists (v0.28.9) | a coastal list of our own | later |
| STA-10 | Headquarters in the first base | The first base gets the headquarters, which cuts waste by distance. | missing | - | headquarters facility and its move (ECO-03) | must |

<!-- /rules:STA -->

- **Testing baseline:**
  - Each side lands with a settler pod and a scout. At the easiest level the first base founds itself.
  - A base can't be founded on an Elder stone.
  - Our own rule (Robert): a new base needs one empty tile around it.
- **Now:** done. Start rules (v0.24.1, v0.24.3), the one-tile gap (v0.26.7), and no base or start on an
  Elder stone (v0.27.0, with a refusal note). Step 14, help for weak starts (v0.28.7): landing rates each
  start site and a poor one gets 1 or 2 extra settler pods (our own rule, TESTING BASELINE).
- **Left:** the start option with a second pod (ROADMAP item 1, a black-box run is still owed).
  (The help for weak starts, step 14, is done: see Now.)
  Housekeeping (low priority): rename the `LM_*` landmark identifiers in `ac/src/ac-map.ads` to neutral
  names.
- **Tuning after test:** (v0.26.7) one-tile gap between bases, Robert's rule; (v0.27.0) a start that
  falls on a stone moves to the next free tile.
- **Base names (v0.28.9, Robert's request 2026-12-06):**
  - **As in the original:** each faction names its bases from its own list, a coastal base from a second list, and a
    number is added when a list is used up.
  - **Implemented:** the page names a side's n-th base (the number the core already keeps, 1 + the bases the side has founded
    or taken) after the n-th entry of its list: sixteen names of our own for each of the 14 built-in factions (`OWN_BASE_NAMES`,
    generated by `tools/gen_own_data.py`), the 17th base is the first name and 2. In zip mode the faction file's `#BASES` and
    `#WATERBASES` lines are read at runtime by `AC.Faction_File` (parts 4 and 5) and used instead; nothing of them is stored in the
    repo. The name shows on the map label, in the base view, in the event lines and the notes, and in F9 (`custom.base_names`).
    A taken base gets the next number of its new owner, as it always did, so a side never has two bases of one name. The core and
    the saves are unchanged. No separate list for coastal bases of our own yet: the file's water names come after its land names.
  - **Tuning after test:** none; names are display only, so no game moved.

## 3. Growth and size limits

<!-- rules:GRW -->

**Rules (GRW):** 12 ids: 6 done, 1 partial, 5 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| GRW-01 | Food eaten per citizen | Every citizen eats a fixed amount of food each turn. | done | citizens eat `Food_Eat` (v0.27.3) | - | must |
| GRW-02 | Food store to grow | A base grows by one when its food store is full; the store grows with size and shrinks with a better growth rating. | partial | our own store 10 + 8 x size (v0.27.3) | the growth rating term | must |
| GRW-03 | Starving | A base with a food deficit and an empty store shrinks by one. | done | `Ev_Starved` (v0.27.3) | - | must |
| GRW-04 | Growth rating effect | The growth rating speeds or slows growth in steps; at the bottom growth stops. | missing | - | growth rating from social settings (SOC) | must |
| GRW-05 | Boom growth | At the top growth rating, or with a growth project, a base with spare food grows every turn. | missing | - | boom rule | must |
| GRW-06 | Size limit without housing | A base stops at a first size limit until its first housing facility. | done | `Pop_Limit` (v0.26.9) | - | must |
| GRW-07 | Second size limit | The first housing facility raises the limit; the second removes it. | done | Dwelling Ring, High Terraces (v0.26.9) | - | must |
| GRW-08 | Faction size offset | A faction trait moves both limits up or down. | done | size trait `Set_Size_Cut` (v0.27.2) | - | must |
| GRW-09 | Limit raised by a project | A great project raises the limit of every base. | missing | - | project (PRJ) | later |
| GRW-10 | Note at the limit | At the limit the store stays full and a note names the facility needed. | done | `Ev_Capped` (v0.26.9) | - | must |
| GRW-11 | Growth from a nursery | The nursery facility improves the growth rating of its base. | missing | - | nursery facility (FAC-02) | must |
| GRW-12 | Sea base growth | Sea bases follow the same growth rules with sea yields. | missing | - | sea bases (SEA-02) | later |

<!-- /rules:GRW -->

- **Testing baseline:**
  - **Size limit.** A base has a size limit. A **Dwelling Ring** raises it, and **High Terraces**,
    which need a Dwelling Ring, remove it. A great project can raise it for every base.
  - **At the limit.** Food fills the store but the base does not grow, and a note names the facility
    it needs.
  - **Food store.** The store a base needs to grow grows with its size and shrinks with a better growth
    setting.
  - **Food use and starving.** Every citizen eats food. A full store grows the base by one; a hungry
    base with an empty store shrinks by one.
  - **Growth setting.** A very good setting, or a growth project, lets a base grow every turn while
    it has spare food. A very poor setting stops growth.
  - **Nursery.** It improves its base's growth setting.
  - **Settler pods.** A pod costs one size.
- **Now:** partial. Size limit with Dwelling Ring and High Terraces and their advances (v0.26.9); a
  faction trait that lowers or raises the limit (v0.27.2, v0.27.3); the growing food store, citizens
  eating, and starving (v0.27.3).
- **Left:** the growth setting (comes with social settings, system 18), the Nursery, a growth project
  (system 14), every-turn growth at a top setting.
- **Unclear:** the store and note behaviour at the limit. Black-box: grow a base to its limit and
  watch it for 5 turns.
- **Tuning after test:** (v0.27.3) faithful food use stalled bases at size 1, so food use stays and our
  governor and AI changed instead: they work food tiles first when a base would starve, and pods found
  only where a small base can feed itself; (v0.26.9) the housing advances come early in the AI's order.

## 4. Tiles and yields

<!-- rules:YLD -->

**Rules (YLD):** 14 ids: 4 done, 7 partial, 3 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| YLD-01 | Rain gives food | A land tile gives food by its rain level: dry, moderate or wet. | done | `Mask_Nutrients`, `Gathered` (v0.25.0) | - | must |
| YLD-02 | Roughness gives minerals | A land tile gives minerals by its roughness: flat, rolling or rocky; a mine adds more, most on rocky with a road. | partial | roughness yields (v0.25.0); stone cut job (v0.28.4) | the road condition, the food penalty of a mine | must |
| YLD-03 | Height gives energy | Energy rises with a tile's height; collectors add more on high ground. | partial | rivers and height give energy (v0.25.0) | collector by height (TFM-04) | must |
| YLD-04 | Sea tiles | A sea tile gives food; sea works add food, minerals and energy. | partial | sea tiles give food | sea works (SEA-03) | later |
| YLD-05 | Base tile | The base tile gives a fixed minimum of food, minerals and energy. | done | base tile works itself (v0.25.0) | - | must |
| YLD-06 | Bonus tiles | Food, mineral and energy bonus tiles give extra of their kind. | done | bonus tiles (v0.25.0) | - | must |
| YLD-07 | Early cap per tile | Early on, no tile gives more than a set amount of each kind until three advances lift the cap for food, minerals and energy. | partial | the cap (v0.25.0) | the three lifting advances | must |
| YLD-08 | Working radius | A base works tiles in a fixed radius around it (21 tiles); bases share no tile. | partial | our own ring of 8 (v0.25.0) | the wider radius, shared-tile rule | must |
| YLD-09 | Citizens work tiles | Each citizen works one tile or is a specialist; the governor picks tiles unless the player does. | partial | `Works_Tile`, `Worked_Mask` (v0.25.0) | choosing worked tiles by hand | must |
| YLD-10 | Forest tile | A forest gives fixed food, minerals and energy regardless of the ground. | missing | - | forest (TFM-05) | must |
| YLD-11 | Elder stone tile | An Elder stone gives food, minerals and energy on any ground. | done | stone yields (v0.27.0) | - | must |
| YLD-12 | Heat vent tile | A deep heat vent gives much minerals and energy but no food and lots of pollution. | missing | - | vent job (TFM-13) | later |
| YLD-13 | Special land regions | Named land regions give bonuses of one kind across their tiles. | partial | zip-mode landmark yields | own regions in clean mode (MAP-08) | later |
| YLD-14 | Recycling base bonus | A recycling facility lifts the base tile's yields. | missing | - | facility (FAC-03) | must |

<!-- /rules:YLD -->

- **Testing baseline:**
  - Rain gives food, rock gives minerals, rivers and height give energy, and bonus tiles give more.
  - Early on, a tile's yield is capped until certain advances. The base tile and bonus tiles are
    exempt.
  - A base works its own tile plus one tile per citizen.
  - Elder stones give food, minerals and energy on any ground. Landmark regions add a resource.
- **Now:** partial. Yields, the early per-tile cap and the base view (v0.25.0).
- **Our current value:** one worked neighbour per size, in a ring of 8.
- **Left:** a wider working radius, the advances that lift the per-tile cap, growth yields (system 5).
- **Tuning after test:** (v0.25.0) a base works one neighbour per size, our pace.

## 5. Native growth

<!-- rules:NGR -->

**Rules (NGR):** 14 ids: 6 done, 3 partial, 5 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| NGR-01 | Slow entry into growth | Entering growth costs a normal unit several moves; with fewer left it gets a chance-based try that uses all its moves. | done | `Entry_Cost`, `Err_Bogged` (v0.27.1) | - | must |
| NGR-02 | Friendly tile and workers enter freely | A unit can always enter growth holding a friendly unit or base; workers always get in. | done | `Entry_Cost` (v0.27.1) | - | must |
| NGR-03 | Wild life moves through growth freely | Beasts, and sides with a later growth advance or project, move through growth like a road. | partial | beasts roam along growth (v0.27.7) | the advance and the project for sides | must |
| NGR-04 | Defence in growth | A defender in growth is stronger against another side but not against wild life; wild life is much stronger in growth. | done | `In_Growth`, `Defence` (v0.27.1) | - | must |
| NGR-05 | No falling back into growth | A worn unit cannot fall back into a growth tile. | missing | - | needs falling back (CMB-07) | later |
| NGR-06 | Growth yields by advances | Growth yields nothing until growth advances add food, then minerals, then energy; a poor Harmony rating takes some away. | missing | growth yields 0 | the growth advances and their yields | must |
| NGR-07 | Works count for nothing on growth | Tile works and bonus marks on a growth tile give nothing except a heat vent and an Elder stone. | done | works clear growth first (v0.27.1) | - | must |
| NGR-08 | Clearing growth | Workers clear growth over several turns; a special ability does it faster. | done | Burn Back Growth job `T_Clear` (v0.28.4) | the faster-clearing ability | must |
| NGR-09 | Planting growth | After a later advance, workers can plant growth on a tile. | missing | - | Seed Growth job | later |
| NGR-10 | Roads in growth | Roads can be laid in growth only after a later advance. | missing | - | the road rule | must |
| NGR-11 | Growth spreads | Growth spreads with planet backlash and from growth spires, never onto a base tile. | partial | backlash spreads growth (v0.27.6) | spires (WLD-04) | must |
| NGR-12 | Growth hides units | Units in growth are harder to see. | missing | - | decide after a black-box run | later |
| NGR-13 | Sea growth | Growth also grows on the sea with the same rules for sea units. | partial | beasts wake in sea growth (v0.27.7) | sea movement in growth | later |
| NGR-14 | Beasts wake in growth | A unit entering empty growth away from bases can wake a beast; rivers and roads make it rarer. | done | `Wild_Entry`, `Wake` (v0.27.7) | - | must |

<!-- /rules:NGR -->

- **Testing baseline:**
  - **Movement.**
    - Entering growth costs a normal unit several moves.
    - A unit short of moves gets a chance-based try that uses all its moves.
    - A unit can always step into growth that holds a friendly unit or base.
    - Workers always get in.
    - Wild life moves through growth like a road.
    - Roads and rivers override the cost.
  - **Combat.**
    - A defender in growth is stronger against another side, but not against wild life.
    - Wild life is much stronger in growth.
    - A unit can't fall back into growth.
  - **Yields.** Growth yields nothing until growth advances add food, minerals and energy. A poor
    Harmony setting reduces growth yields. Improvements and bonuses on growth count for nothing.
  - **Clearing and planting.** Workers clear growth (Burn Back Growth). Planting growth (Seed Growth)
    needs a later advance.
  - **Spread.** Growth spreads through backlash (system 9) and from growth spires (system 6). It never
    covers a base tile.
- **Now:** partial. Slow entry with a chance try and a "stuck" note, moves kept in thirds, defence in
  growth, works clear growth first (v0.27.1); growth spreads with backlash (v0.27.6); creatures wake in
  it (v0.27.7).
- **Left:** the growth advances that make growth yield; Seed Growth (workers clear growth since v0.28.4); growth
  spires; no falling back into growth (needs combat rounds).
- **Unclear:** whether growth hides units. Black-box: a rival unit in growth at 1, 2 and 3 tiles from
  a scout.
- **Tuning after test:** (v0.27.1) the pods-in-flight bound of the Auto check was raised because growth
  slows pods; the AI's first growth weighting left pods bouncing next to bases, so it weighs the
  distance gained and may cross growth when no plain step gains.

## 6. Wild life

<!-- rules:WLD -->

**Rules (WLD):** 18 ids: 6 done, 4 partial, 8 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| WLD-01 | Wild side | The planet controls a wild side whose beasts are not a faction and cannot be talked to. | done | wild side (v0.27.7) | - | must |
| WLD-02 | Land beasts | The common land beast fights with mind force and moves fast in growth. | done | beasts (v0.27.7) | own art | must |
| WLD-03 | Spitter | A beast that bombards from range and can spoil tile works. | missing | - | the spitter | later |
| WLD-04 | Growth spire | A spire never moves, blocks the way, spawns beasts and seeds growth nearby; it is stronger when defending. | missing | - | spires | must |
| WLD-05 | Sea beasts | Sea beasts fight at sea and can carry land beasts ashore. | partial | sea beasts (v0.27.7) | carrying land beasts | later |
| WLD-06 | Flyers | A rare flying beast strikes anywhere and does not refuel. | missing | - | flyers | later |
| WLD-07 | Brood levels | Beasts have levels, each stronger by a set step. | done | brood level 0..6 (v0.27.7) | - | must |
| WLD-08 | Reward for a kill | Driving off a beast pays glow seeds (energy) by its level. | done | `Ev_Beast_Lost` (v0.27.7) | - | must |
| WLD-09 | Mind-force contests | Against beasts, gear does not count; the attacker has an edge on land; morale, level and Harmony matter. | partial | beasts fight by level (v0.27.7) | the attacker's edge by realm, Harmony term | must |
| WLD-10 | Early grace | Beasts are weaker early, for longer against bases. | done | early grace (v0.27.7) | - | must |
| WLD-11 | More beasts against polluters | The planet sends more beasts against sides that pollute or run a poor Harmony rating. | partial | backlash adds to the wake chance (v0.27.7) | the Harmony term | must |
| WLD-12 | Native life setting | A setup option scales beast numbers and growth cover. | missing | - | setup option (MAP-03) | must |
| WLD-13 | Peak season | In a recurring long season beasts are a level stronger and pollution counts double. | missing | - | peak season | later |
| WLD-14 | Taming beasts | A good Harmony rating lets a side tame a beast it beats instead of killing it, and caps how many it holds. | missing | - | taming | later |
| WLD-15 | Breeding beasts | Sides can breed their own beasts after growth advances; on growth they need no support. | missing | - | breeding | later |
| WLD-16 | Beasts in a base | A beast entering an undefended base wrecks a facility or eats a citizen and leaves. | partial | `Hurt_Base` costs size, at most every few turns (v0.27.7) | the facility loss | must |
| WLD-17 | Nests from finds | Some supply pods hold a nest of beasts. | missing | - | nest find (POD-02) | must |
| WLD-18 | Creature cap | The number of beasts on the map is bounded and rises over time. | done | `Wild_Cap` (v0.27.8) | - | must |

<!-- /rules:WLD -->

- **Testing baseline:**
  - **Who.** The planet controls a wild side:
    - land beasts;
    - a spitter that gives ranged support and can spoil tile works;
    - growth spires that never move, block the way and seed growth nearby;
    - sea beasts that can carry land beasts;
    - rare flyers.
  - **Brood levels.** Beasts have brood levels, and each level makes them stronger. Driving off a beast
    pays **glow seeds** (energy) by its level.
  - **Mind-force contests.** Gear doesn't count. The attacker has an edge on land. Morale, brood level
    and Harmony matter. Beasts are stronger in growth.
  - **Early grace.** Beasts are weaker early in the game, for longer against bases.
  - **Spawning.**
    - A unit entering empty growth away from bases can wake a beast; rivers and roads make it rarer.
      The unit is stopped but loses no moves.
    - Pollution backlash wakes beasts too (system 9).
    - Some supply pods hold a nest.
    - The planet sends more beasts against sides that pollute or run a poor Harmony setting.
    - The native-life setting scales all of this.
  - **Peak season.** Now and then a long season makes wild life stronger and pollution count more.
  - **Taming.** A good Harmony setting lets a side tame beasts and caps how many it keeps. Tamed beasts
    on growth need no support.
  - **Breeding.** Sides can later breed their own beasts.
  - **Bases.** When a base's last defender is defeated, the base loses one size.
- **Now:** partial (v0.27.7, v0.27.8). Creatures wake in land and sea growth away from bases, roam along
  growth, strike units and bases next to them, are driven off for glow seeds, are stronger by brood level
  and in growth, and are weaker early. A base is hurt at most every so many turns and a size-1 base is
  never reduced. The creature cap rises with the turn; the planet's backlash adds to the wake chance.
  Pods keep clear of creatures unless escorted.
- **Left:** creature art (placeholder now), taming and breeding (M2), growth spires and the peak season,
  different creature kinds beyond brood level, nests that can be cleared, a page setting for native
  life, hunting further than one tile, crossing from sea to land.
- **Unclear:** brood level of new creatures over time; how they pick targets. Black-box: meet wild life
  early, mid and late game.
- **Tuning after test:** (v0.27.7) the first strengths killed most scouts early and sides never met, so
  the growth bonus is smaller, the early grace is longer and bases are hurt less often; (v0.27.8) the
  creature cap now rises with the turn.

## 7. Unrest

<!-- rules:UNR -->

**Rules (UNR):** 15 ids: 4 done, 3 partial, 8 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| UNR-01 | Content citizens by level | In each base the first few citizens are content (fewer on harder levels); the rest start restless. | done | `Content_Citizens` (v0.27.4) | - | must |
| UNR-02 | Sprawl limit | A side can run so many bases without extra unrest; each base beyond adds restless citizens spread across its bases. | done | `Sprawl_Limit`, `Sprawl_Share` (v0.27.4) | the efficiency term from social settings | must |
| UNR-03 | Riot | When restless citizens outnumber inspired ones, the base riots: no production, food and energy as usual. | done | `Riots_Now`, `Ev_Riot` (v0.27.4) | - | must |
| UNR-04 | Long riots get worse | A riot that lasts can wreck a facility and, at worst, the base can break away. | missing | - | escalation | later |
| UNR-05 | Calming facilities | A first calming facility calms some restless citizens; a second one calms more and strengthens mood spending. | partial | Lantern Hall (v0.27.4) | the second facility | must |
| UNR-06 | Order units | Armed units at home keep order; how many count and how much each calms depends on the order rating. | missing | `Police_At` hook | order units | must |
| UNR-07 | Units abroad upset citizens | Under some settings, armed units outside the side's land make citizens restless. | missing | - | abroad unrest | must |
| UNR-08 | Mood spending | Each share of a base's mood energy calms a restless citizen, then inspires a content one. | done | `Mood_Calm_Of` (v0.28.3) | - | must |
| UNR-09 | Specialists | A citizen can leave the tiles to add coin, mood or study; better kinds come with advances; large bases only for some. | partial | specialists calm (v0.27.4) | kinds and their yields | must |
| UNR-10 | Inspired citizens | Inspired citizens offset restless ones; facilities, projects and settings add them. | partial | trait and mood inspire (v0.28.3) | facility and project sources | must |
| UNR-11 | Flourishing | A base with no restless citizens and at least half inspired gets an economy and growth boost. | missing | - | flourishing | must |
| UNR-12 | Restless after capture | A base taken by capture has extra restless citizens for a while. | missing | - | capture unrest | must |
| UNR-13 | Spirit rating moves content count | The spirit rating of a setting adds or removes content citizens in every base. | missing | - | rating (SOC) | must |
| UNR-14 | Extra unrest from certain facilities | A heavy industry facility makes a citizen restless. | missing | - | facility (FAC-21) | later |
| UNR-15 | Riot marker | A rioting base shows a marker on the map. | missing | - | the map marker | must |

<!-- /rules:UNR -->

- **Testing baseline:**
  - **Restless citizens.** In each base the first few citizens are content (fewer on harder levels).
    The rest start restless.
  - **Sprawl.** A side's council can run only so many bases, depending on level, efficiency and map
    size. Each base beyond that adds restless citizens, spread across the side. Founding past the
    limit gets a warning.
  - **Joined bases.** A base that joins by capture is restless for a while.
  - **Riot.** When restless citizens outnumber inspired ones, the base riots. It eats and pays upkeep,
    but its production is lost.
  - **Calming:**
    - a **Lantern Hall**, and a second hall built after it;
    - units at home keeping **order** (how many depends on the order setting);
    - mood spending;
    - specialists;
    - projects.
  - **Flourishing.** A base with no restless citizens and many inspired ones gets an economy and
    growth boost.
- **Now:** partial (v0.28.3). Content and restless citizens by level, the sprawl limit with its
  warning and AI brake, riots that stop production, specialists (the governor sets them to stop a
  riot unless the base would starve), the Lantern Hall, mood spending (every 2 energy of a base's mood
  share calms a restless citizen, then inspires a content one; the AI and Auto raise it while a base
  would riot).
- **Left:** units at home keeping order, Flourishing, a second hall, extra restlessness
  in a newly joined base, a riot marker on the map.
- **Tuning after test:** (v0.27.4) the first sprawl brake let bases keep founding, so a base also holds
  a finished pod back when its side is well past the limit; specialists are only taken when they stop
  the riot completely and never when the base would starve; (v0.28.3) at the hardest level riots took a
  third to a half of the base-turns, so mood now comes first (17.6 %, 14.7 % and 20.0 % on the three seeds).

## 8. Upkeep and unit support

<!-- rules:UPK -->

**Rules (UPK):** 9 ids: 5 done, 1 partial, 3 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| UPK-01 | Facility upkeep | Each facility costs a set amount of energy a turn, paid from the reserve. | done | `Fac_Upkeep`, `Upkeep_Turn` (v0.27.5) | - | must |
| UPK-02 | Sale when upkeep fails | If the reserve cannot pay, a facility is sold at random. | done | `Ev_Sold` (v0.27.5) | - | must |
| UPK-03 | Free facilities cost nothing | Facilities given by projects or faction traits have no upkeep. | missing | - | with projects | later |
| UPK-04 | Unit home base | Every unit has a home base that supports it. | done | home bases (v0.27.5) | rehoming a unit by order | must |
| UPK-05 | Free units per base | A base supports a few units for free by the support rating; each further unit costs production. | done | `Free_Units`, `Support_Cost` (v0.27.5) | the rating from social settings | must |
| UPK-06 | Disband when support fails | If a base cannot pay support, one of its units is disbanded. | done | `Fix_Support`, `Ev_Disband` (v0.27.5) | - | must |
| UPK-07 | Support of settler pods and workers | Non-combat units cost support like others; pods and workers can cost food too under some settings. | partial | every unit counts | food cost check | must |
| UPK-08 | Units that need no support | A clean power plant ability, tamed beasts on growth, and some settings remove a unit's support. | missing | - | the exemptions | later |
| UPK-09 | New base gets free minerals | A side with a poor support rating loses the free minerals a new base gets. | missing | - | with social settings | later |

<!-- /rules:UPK -->

- **Testing baseline:**
  - **Upkeep.** Facilities cost energy each turn, paid from the reserve. If the reserve runs short, a
    facility is sold. Facilities given by projects are free.
  - **Support.** Every unit has a home base. A base supports a few units for free, depending on the
    support setting. Each further unit costs minerals from its home base. If the base can't pay, a
    unit is sent home for good (disbanded).
- **Now:** done for this system (v0.27.5). Facility upkeep from the reserve with a random sale when it
  can't be paid; every built unit has a home base; units past the free count cost their base
  production, and a base that can't pay disbands one; the free count is a faction trait.
- **Left:** support changes from social settings (system 18). The coin/study split of income belongs to
  the economy (system 19).
- **Tuning after test:** (v0.27.5) at the hardest level the AI's emergency Lantern Hall pushed upkeep
  past income, so that exception now needs a reserve; a base whose units take all its production now
  lets its oldest unit go.

## 9. Pollution and planet backlash

<!-- rules:ECL -->

**Rules (ECL):** 10 ids: 4 done, 4 partial, 2 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| ECL-01 | Pollution chance per base | Each base has a pollution chance each turn from its works, its mineral output over the clean allowance, the side's advances, a poor Harmony rating, the level and the life setting. | partial | `Pollution_Chance`: works and production over `Clean_Cap`, advances known, level and Harmony (`Pollution_Pct`, v0.27.6) | the life setting, the per-work weights | must |
| ECL-02 | Clean allowance | A side has a clean allowance that grows with each backlash it has had and with the clean facilities it builds after one; it never shrinks. | done | `Clean_Cap` (v0.27.6) | - | must |
| ECL-03 | Backlash | When the roll hits, growth blooms around the base, wiping works under it, and beasts wake. | done | `Backlash` (v0.27.6) | - | must |
| ECL-04 | Heavy works pollute more | Deep heat vents, mirror banks and condensers add more pollution; forests take some away. | partial | tile works count (v0.27.6) | the per-work weights, forests | must |
| ECL-05 | Clean facilities | Forestry and clean-up facilities cut the base's pollution; a later one more. | partial | Filter Marsh (v0.27.6) | the forestry pair, the preserves | must |
| ECL-06 | Blight on tiles | Pollution leaves blight on a tile, lowering its yields until cleared. | done | `Ev_Pollution`, `Act_Cleanse` (v0.27.6) | - | must |
| ECL-07 | Peak season doubles pollution | During the peak season pollution counts double. | missing | - | peak season (WLD-13) | later |
| ECL-08 | Global warming | Long-run pollution raises the sea level, flooding low coasts; a council vote can cool or warm the world. | missing | - | climate shift | later |
| ECL-09 | Pollution makes beasts attack | Pollution and backlash wake beasts near the base. | done | backlash wakes beasts (v0.27.6) | - | must |
| ECL-10 | Pollution report | A side can see each base's pollution chance and its clean allowance. | partial | F9 has the numbers | a page display | later |

<!-- /rules:ECL -->

- **Testing baseline:**
  - **Chance.** Each base has a pollution chance per turn. It rises with its tile works (worked ones
    more, heavy works most), its mineral output, the side's advances known, a poor Harmony setting,
    harder levels and the native-life setting. Forests and clean facilities lower it.
  - **Clean allowance.** A side has a clean allowance that grows with every backlash it has had and
    with the clean facilities it builds afterwards. The allowance never shrinks. Peak season raises the
    chance.
  - **Backlash.** When the roll hits, growth blooms around the base, wiping the tile works under it, and
    beasts wake.
- **Now:** partial (v0.27.6). A pollution chance per base from minerals and tile works over the side's
  clean allowance; backlash spreads growth over nearby tiles and wipes their works; the allowance grows
  with each backlash and with Filter Marshes built after it; blight on tiles that bases and pods clear.
  The old "spore bloom" event is gone.
- **Left:** the peak season, the Harmony effect (system 18), the life and level settings as real inputs,
  clean-up without a keyboard. (v0.28.4: Timber Belts built by workers lower it.)
- **Tuning after test:** (v0.27.6) the first clean allowance gave no pollution at our base sizes, so it
  starts lower; the AI keeps nearly all blight cleared.

## 10. Terrain movement and zones of control

<!-- rules:MOV -->

**Rules (MOV):** 13 ids: 4 done, 5 partial, 4 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| MOV-01 | Moves in thirds | Moves are counted in thirds so roads and rivers can cost a third. | done | steps, `Step_Cost` (v0.28.2) | - | must |
| MOV-02 | Rough ground is slow | Rocky land and forest cost double to enter. | done | `Rough_Steps` (v0.28.2) | - | must |
| MOV-03 | Roads and rivers are fast | Moving road to road, or along a river, costs a third. | partial | road and river tiles (v0.28.2) | river along an edge | must |
| MOV-04 | Fast rails | A later rail work makes moves along it free. | missing | - | Rail Spur job (TFM-07) | later |
| MOV-05 | A short move always enters | A unit with any move left can enter a tile that is not growth. | done | our rule: a step left always enters (v0.28.2) | - | must |
| MOV-06 | Zones of control | A land unit next to a non-friendly unit may not step to another tile next to one, unless a friendly unit or base is there. | done | `Zone_Blocks`, `Err_Zone` (v0.28.2) | allies as friendly zones, hidden units | must |
| MOV-07 | Units that ignore zones | Covert teams, hidden units and the wild side ignore zones of control. | partial | scouts and attacks are exempt (ours) | covert and hidden units | later |
| MOV-08 | Hover body ignores terrain | A hover body pays flat cost on rough ground. | missing | - | hover body (UDS-02) | later |
| MOV-09 | Go-to orders and waypoints | A unit can be given a far target with waypoints and walks there over turns. | partial | go-to for one land unit: `G` then a tile, or a click on a tile more than one step away; the core plans the walk (`Goto_Plan`, `ac_goto`, v0.30.1; round native growth, up to 16 steps over its own land mass), the page sends one ordinary move per step each turn and stops on arrival, near a rival or with no way (page functions `orderGoto`, `gotoRun`) | waypoints, targets beyond 16 steps or across water, orders in saves | must |
| MOV-10 | Patrol orders | A unit can patrol between points and wakes when a rival comes near. | missing | - | patrol order | later |
| MOV-11 | Sentry, hold, explore | A unit can sleep until a rival comes near, hold its tile, or explore by itself. | partial | Auto explores; sentry (`H`, `L` or the Sentry entry): the unit is not waited for and wakes when a rival comes next to it (`sentryTick`, v0.30.1); a counter of units waiting and Next Unit (`.` or Tab) | explore for the player, hold for a number of turns, sentries in saves | must |
| MOV-12 | Moving onto a transport | Land units board a transport at sea or in a base and land from it. | missing | - | transports (SEA-04) | later |
| MOV-13 | Heights give sight | Units see farther from high ground; watchtowers and a wide-sight ability widen it. | partial | units and bases see 2 tiles (`Sight_Unit`, `Sight_Base`) | height and radar | later |

<!-- /rules:MOV -->

- **Testing baseline:**
  - Rocky land and forest are slow to enter. Moving along a river or a road is fast.
  - A unit can always enter a friendly base.
  - **Zones of control.** Every land unit holds a zone of control around it. A unit next to a
    non-friendly unit may not slip to another tile next to one, unless a friendly base or unit is
    there. Wild units and truce partners hold zones too.
  - A slowed unit keeps at least one move.
- **Now:** done in v0.28.2 with our own numbers: flat land 3 steps (one move), rocky land and forest 6, a river tile to a river tile
  1, a road tile to a road tile or from a base 1 (workers lay roads since v0.28.4), native growth 9 as before; a unit with a step left
  always enters a tile that is not growth. Zones of control as in the baseline: a settler pod or rover in a zone may not step to another
  tile in one (result 17); open exceptions are your own base, a tile with a unit of your side, scouts and attacks. Wild beasts and
  units of sides that are not allies hold zones. The AI and Auto never try a refused step.
- **Left:** river movement along an edge, alliances as friendly zones (system 17),
  forest generation, the fast chassis that ignores terrain, hidden units' zones.
- **Tuning after test:** rocky ground made the sides meet later (seed 7919 at turn 157, it was 64; seed 1 at 109, it was 87), so the
  contact checks allow 180 turns in the browser and 160 in the core and the first fight check 230; about a quarter of the land is rocky,
  and a rover now crosses one rocky tile a turn. If contact feels too late the first lever is `Rough_Steps` (6 -> 4), the second is the
  scout's sight. The pinned Auto lines changed and were regenerated (idle pods 0 on all).

## 11. Terrain improvement

<!-- rules:TFM -->

**Rules (TFM):** 24 ids: 6 done, 4 partial, 14 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| TFM-01 | Workers | A worker unit changes tiles over several turns; several workers on one tile add up. | partial | `Kind_Worker`, `Work_Turn` (v0.28.4) | stacking work on one tile | must |
| TFM-02 | Plot (more food) | A plot adds food on a land tile. | done | `T_Field` job (v0.28.4) | - | must |
| TFM-03 | Compost bed | After a later advance, a compost bed adds food on a plot. | missing | - | Compost Bed job | later |
| TFM-04 | Stone cut (more minerals) | A stone cut adds minerals and costs food. | done | `T_Mine` job (v0.28.4) | the food cost | must |
| TFM-05 | Collector (more energy) | A collector adds energy by height. | missing | - | Mirror Array job | must |
| TFM-06 | Timber Belt | A planted forest gives fixed yields, spreads slowly and lowers pollution. | partial | `T_Timber` job (v0.28.4) | spreading, fixed yields | must |
| TFM-07 | Dirt Road | A road speeds moves and makes beasts rarer. | done | `T_Road` (v0.28.4) | roads across rivers need an advance | must |
| TFM-08 | Rail Spur | A later rail makes moves along it free. | missing | - | job | later |
| TFM-09 | Bunker | A fortified tile helps a defender like a base wall. | missing | - | job | later |
| TFM-10 | Landing Pad | An airstrip lets air units refuel outside bases. | missing | - | job (AIR) | later |
| TFM-11 | Watchtower | A sensor tile widens sight and helps defenders near it. | missing | - | job | must |
| TFM-12 | Rain catcher | A condenser raises rain on nearby tiles. | missing | - | job | later |
| TFM-13 | Mirror bank | A mirror bank lifts energy of nearby collectors. | missing | - | job | later |
| TFM-14 | Heat vent | A deep vent gives many minerals and energy but no food. | missing | - | job | later |
| TFM-15 | Spring | Drilling a spring makes a river from that tile. | missing | - | job | later |
| TFM-16 | Reshape the ground up or down | Workers raise or lower the ground one step, which moves energy and rain and can flood or drain coasts; it costs energy. | missing | - | jobs | later |
| TFM-17 | Level the ground | Workers flatten rough ground. | missing | - | job | later |
| TFM-18 | Burn Back Growth | Workers clear growth. | done | `T_Clear` (v0.28.4) | - | must |
| TFM-19 | Beacon Mast | A mast keeps beasts from waking nearby and widens sight. | done | `T_Mast` (v0.28.4) | wider sight | must |
| TFM-20 | Works replace each other | Some works exclude others (stone cut, collector, forest); building one removes the other. | partial | one job per tile | the exclusions table | must |
| TFM-21 | Sea works | Sea workers build sea farms, platforms and tide harnesses. | missing | - | sea works (SEA-03) | later |
| TFM-22 | Faster work | A great project and a worker ability speed work. | missing | - | both | later |
| TFM-23 | Auto workers | A worker can be told to improve its base's tiles by itself. | done | `Pick_Job` (v0.28.4) | the menu order for the player | must |
| TFM-24 | Worker survival | Workers stay while their side still wants more and look for jobs further out and around blight. | done | `Worker_Turn`: a walk of 16 steps round beasts and armed foes, blight two steps out first, a new goal when blocked, flight from armed foes; `Workers_Keep`: no stand-down while the side has no more than it keeps (v0.29.4) | - | must |

<!-- /rules:TFM -->

- **Testing baseline:**
  - Workers change tiles over several turns:
    - Tilled Plot, Compost Bed, Stone Cut, Mirror Array, Timber Belt;
    - Dirt Road, Rail Spur;
    - Watchtower, Landing Pad, Beacon Mast;
    - Burn Back Growth, Seed Growth;
    - later, reshaping the land.
  - Works add yield, and some add pollution.
  - Timber Belts spread slowly and lower pollution.
  - Roads speed moves and make beasts rarer.
  - A Beacon Mast keeps beasts from waking nearby and widens sight.
- **Now:** partial. Bases buy field works and mine works with production (v0.25.8, v0.26.0); works clear
  growth first (v0.27.1); bases and pods clean blight (v0.27.6). Worker units (v0.28.4, built after Soil Lore) lay roads
  and do plot, stone cut, clearing, Timber Belt and Beacon Mast jobs over turns; the AI and Auto build and use them (one
  per four bases, at most 3); the bases' own field works stay as a fallback. v0.29.4 (TFM-24, AIB-06): a worker plans on a walk of up to
  16 steps on its land mass (round beasts and armed foes at war), cleans blight two steps from a base before other jobs of its class,
  also tills and cuts on every tile next to a base and lays roads to every base of its side within reach; it no longer stands down
  after three idle turns while its side has no more than it keeps (the ones it wants, one for each four bases or part of four), it
  waits at the nearest base, and it drops its job and runs for a base when an armed foe comes within two steps.
- **Left:** Rail Spur, Mirror Array, Watchtower, Landing Pad, Seed Growth, Compost Bed, belts that spread, reshaping the land,
  the mast's wider sight beyond its one reveal.
- **Tuning after test:** (v0.25.8, v0.26.0) works are bought with base production until workers exist. (v0.28.4) one worker per
  two bases lifted riots at level 5 (28.6 % on seed 1) and broke pinned contact and pod checks; one per four from size 3 holds
  them. Lever: `Workers_Wanted` and the size test in `Pick_Build`. (v0.29.4) in a debug count on three calm games armed foes had
  killed 543 workers against 11 stood down and 19 lost to beasts, so the flight rule and the keep floor mattered more than the stand-down
  time; the table before and after is in the changelog. Levers: `Worker_Reach` 16, `Worker_Foe_Keep` 2, `Worker_Keep_Per` 4, `Blight_Lead` 50.

## 12. Research

<!-- rules:RES -->

**Rules (RES):** 13 ids: 5 done, 5 partial, 3 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| RES-01 | Research from study energy | Research points come from the study share of each base's energy and from specialists. | done | `Labs_Rate` (v0.28.3) | specialists | must |
| RES-02 | Cost of the next advance | The next advance costs more with every one found and on harder levels; it eases slowly over time and is cheaper for a side behind the leader; map size and the rules' discovery rate scale it. | done | `Adv_Cost_For` (v0.30.0): the original's six steps, advances found scaled by 7 (our list is a seventh of the original's), 18 per cent lab size | machine sides' cheaper figure (R21), cost cut for advances other sides know (RES-09, unsettled) | must |
| RES-03 | Research rating | A side's research rating speeds or slows study in tenths. | done | study rating trait (v0.28.5) | from social settings | must |
| RES-04 | Advance tree | About ninety advances in four directions, each needing one or two earlier ones. | partial | twelve advances of our own (v0.24.9, v0.26.9) | the full tree of our own | must |
| RES-05 | Steering by direction | The player can steer study by direction instead of picking each advance. | partial | pick or pick-for-me (v0.28.5) | a direction setting | later |
| RES-06 | Research goal | The player can set a far advance as the goal and study goes there. | done | Research Goal menu entry (v0.29.3) | - | must |
| RES-07 | Research complete notice | Learning an advance shows what it brings and asks for the next. | done | panel and sound (v0.29.0) | - | must |
| RES-08 | Advances from finds and trade | Advances also come from supply pods, relics, trade, covert teams and projects. | partial | ruins add study to the current advance (`Ruin_Lore`, v0.26.6) | advances from finds, trade, covert teams and projects | must |
| RES-09 | Advances known by many get cheaper | An advance already known to other sides costs less. | missing | - | decide (unsettled) | later |
| RES-10 | Endless advances | After the tree, further advances add score. | missing | - | endless advances | later |
| RES-11 | Research lab facilities | Lab facilities add a share to research in their base. | partial | Study Hall +2 study (v0.25.2) | the percentage labs (FAC) | must |
| RES-12 | Research stored when switching | Points already spent carry over when the target changes. | done | points kept | - | must |
| RES-13 | No research at the very start on easy levels | On the two easiest levels research starts after a few turns. | missing | - | the delay | later |

<!-- /rules:RES -->

- **Testing baseline:**
  - A deep tree of advances in four directions (explore, build, defend, discover). The player can steer
    by direction instead of picking each advance.
  - Cost grows with advances known and with level, eases slowly over time, and is lower for a side
    that is behind the leader. Map size scales it.
  - Research comes from the energy share set to study.
- **Now:** partial. Thirteen advances of our own (v0.24.9, v0.26.9, v0.29.6). The cost of the next advance (RES-02, v0.30.0) follows
  the original's steps: E is the advances the side found (not start advances) times 7; the base figure is 8 + 4 x difficulty (1 .. 5;
  the six levels share five steps) and at most 12 + E; add E less one eighth of the turn (at least 0, at most the base figure); take
  off (leader's E - E) / 5 rounded up, at most 30 per cent of the figure plus 1; multiply by E (at least 1); then scale by map size
  (75 + 25 x tiles / 3200 per cent, at most 200), by 100 / the rules' technology discovery rate (read from the zip's rules at game
  start, else 100), by the study rating (100 - 5 per point) and by 18 per cent (our lab points are small). A machine side's cheaper
  figure (29 - 3 x difficulty, a catch-up divisor 8 .. 3) is in `Adv_Cost_For` but unused until the level effects (R21). Study panel
  with turns left and "pick for me" (v0.28.5).
- **Pace (48 seven-side games, level 5):** advances known per side at turn 100 / 240: 6.2 / 8.5 before, 4.4 / 9.5 after (turns per
  advance 15.9 / 28.0 before, 22.3 / 25.1 after); the longest wait between two advances of a side fell from 105 to 58 turns on average;
  three-side games know the whole list of 13 by turn 200 to 300.
- **Tuning after test (v0.30.0):** the AI studies Tide Reading and Hydro Culture (food) right after Soil Lore: at the new pace
  its bases sat at size 2 for 100 turns and a base builds workers from size 3. A facility is bought only when the income carries the
  bill, the upkeep of the facilities other bases are building and the new one (the Lantern Hall is exempt from the second term): with
  the whole list known the bill had overtaken the income and 12 facilities were sold in three games.
- **Tuning after test:** (v0.26.9, v0.27.4) the AI's research order puts housing and the Lantern Hall
  advance early. (v0.28.5) from level 4, or once a base riots, the AI goes for the Lantern Hall chain
  first; with a glut of energy it moves budget share to study; its scouts may explore through growth
  (two sides on seed 7919 once never met); a pod 11 turns old only acts where it stands.

- **Research complete (v0.29.0, Robert's request 2026-12-06):**
  - **As in the original:** learning an advance stops play with a window that names it, says what it brings and asks for the next
    study; its voice line plays.
  - **Implemented:** when the player's side learns an advance (not under Auto, which has its summary) a panel in the map names it
    and what it unlocks and offers "Choose next" (the Research window) and "Pick for me"; with Auto-pick on it names the advance
    already picked. It is a panel, not a modal window, so nothing else is blocked; the automatic end of turn waits while it asks
    for a choice. Sound: in zip mode the cached `voices/tech<N>.mp3` (or `.wav`) whose number `ADV_VOICE` gives for our advance
    (a number of the original's voice list picked by theme, no names or audio in the repo), else our own generated chime (three
    sine notes, no copied audio). It follows the sound setting and the UI sound rules (cut at 6 s for the voice, no retrigger within
    0.25 s). F9: `custom.research.completed` (turn, advance, name, what played) and `custom.audio.plays`.
  - **Tuning after test:** none; no rule of the core changed.

## 13. Facilities

<!-- rules:FAC -->

**Rules (FAC):** 48 ids: 7 done, 5 partial, 35 missing, 1 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| FAC-00 | One of each per base, with upkeep | A base builds each facility once and keeps it; most have upkeep; each needs an advance; some later advances make a facility outdated. | done | `Is_Fac`, `Has_Fac`, `Fac_Adv` | outdating by advance | must |
| FAC-01 | Headquarters | The capital: no waste by distance there and less elsewhere; one per side; moves if lost. | missing | - | facility | must |
| FAC-02 | Nursery | Better growth rating in its base, and efficiency. | missing | - | facility | must |
| FAC-03 | Recycling vats | Raise the base tile's yields early on. | missing | our Greenhouse (+2 food) is the nearest | facility | must |
| FAC-04 | Wall facility (our Bulwark) | Doubles land defenders in its base; a lost defender costs no size. | done | Bulwark (v0.28.6) | - | must |
| FAC-05 | Shield Dome | Doubles all defenders against every kind of attack. | missing | - | facility | later |
| FAC-06 | First calming facility (our Lantern Hall) | Calms restless citizens. | done | Lantern Hall (v0.27.4) | - | must |
| FAC-07 | Vault (nearest: our Trade Exchange) | More coin energy in its base. | partial | Trade Exchange (v0.28.6) | our own value | must |
| FAC-08 | Data hub (nearest: our Study Hall) | More research in its base; works with a later project. | partial | Study Hall (+2 study) | the percentage | must |
| FAC-09 | Life lab | Research and mind-force strength. | missing | - | facility | later |
| FAC-10 | Prototype shop | New designs in its base cost no prototype extra. | missing | - | facility | later |
| FAC-11 | Second calming facility | Calms more and strengthens mood spending. | missing | - | facility | must |
| FAC-12 | Garden of ease | Adds inspired citizens. | missing | - | facility | later |
| FAC-13 | Forestry hall | Economy and mood from forests, halves pollution from works. | missing | - | facility | must |
| FAC-14 | Woodland weave | A stronger forestry hall; works pollute nothing. | missing | - | facility | later |
| FAC-15 | First power lab | Coin and research up. | missing | - | facility | later |
| FAC-16 | Second power lab | Coin and research up more. | missing | - | facility | later |
| FAC-17 | Clinic | Research and mood up. | missing | - | facility | later |
| FAC-18 | Second clinic | Research and mood up more. | missing | - | facility | later |
| FAC-19 | Robot works (nearest: our Forge) | Production up. | partial | Forge (v0.28.6) | our value | must |
| FAC-20 | Second robot works | Production up more. | missing | - | facility | later |
| FAC-21 | Third robot works | Production up again. | missing | - | facility | later |
| FAC-22 | Heavy works | Production up, but a citizen turns restless and pollution rises. | missing | - | facility | later |
| FAC-23 | Strict order facility | No restless citizens at the cost of half research. | excluded | - | (values: no coercive control facility; an own calmer can replace it) | - |
| FAC-24 | First housing facility (our Dwelling Ring) | Raises the size limit. | done | Dwelling Ring (v0.26.9) | - | must |
| FAC-25 | Second housing facility (our High Terraces) | Removes the size limit. | done | High Terraces (v0.26.9) | - | must |
| FAC-26 | Sea dome | Protects a sea base from flooding and adds yields. | missing | - | facility | later |
| FAC-27 | Command post (nearest: our Drill Yard) | Land units built there gain morale; land repair. | partial | Drill Yard (veterans, v0.28.6) | morale levels, repair | must |
| FAC-28 | Shipyard | Sea units gain morale; sea repair; defence vs ships. | missing | - | facility | later |
| FAC-29 | Air yard | Air units gain morale; air repair; defence vs air. | missing | - | facility | later |
| FAC-30 | Training center | All units gain morale. | missing | - | facility | later |
| FAC-31 | Wild preserve (nearest: our Filter Marsh) | Cuts pollution and raises the clean allowance. | partial | Filter Marsh (v0.27.6) | our second preserve | must |
| FAC-32 | Grove shrine | Stronger preserve, also helps against beasts. | missing | - | facility | later |
| FAC-33 | Jump gate | Units move between bases that both have one. | missing | - | facility | later |
| FAC-34 | Covert center | Stronger covert teams built there; more covert defence. | missing | - | facility (COV) | later |
| FAC-35 | Beast pen | Breeds stronger beasts; tamed beasts keep order. | missing | - | facility | later |
| FAC-36 | Sea farm hall | More food from sea tiles. | missing | - | facility | later |
| FAC-37 | Sea mine hall | More minerals from sea tiles. | missing | - | facility | later |
| FAC-38 | Tide hall | More energy from sea tiles. | missing | - | facility | later |
| FAC-39 | Missile screen | Stops or weakens missiles against the base. | missing | - | facility | later |
| FAC-40 | Orbital survey | Wider sight and the sensor bonus around the base. | missing | - | facility | later |
| FAC-41 | Orbital farm | +1 food at every base of the side (with a cap). | missing | - | orbital | later |
| FAC-42 | Orbital mine | +1 minerals at every base. | missing | - | orbital | later |
| FAC-43 | Orbital power | +1 energy at every base. | missing | - | orbital | later |
| FAC-44 | Orbital guard | Shoots down missiles anywhere. | missing | - | orbital | later |
| FAC-45 | Turn production into energy | A base with nothing to build turns its production into energy. | missing | - | build option | must |
| FAC-46 | Greenhouse (ours) | +2 food in its base. | done | `Fac_Greenhouse` (v0.25.2) | - | must |
| FAC-47 | Drill Yard (ours) | Armed units built there start as veterans. | done | `Fac_Drill` (v0.28.6) | - | must |

<!-- /rules:FAC -->

- **Testing baseline:**
  - Many facilities, one of each per base, most with upkeep:
    - housing (system 3);
    - Nursery, Lantern Halls, labs, vaults, a defence wall, a command post;
    - forestry and preserves against pollution;
    - orbital ones.
  - Buying a build costs energy, more for projects, more again when little is stored.
- **Now:** partial. Greenhouse Ring, Study Hall (v0.25.2), Dwelling Ring, High Terraces (v0.26.9),
  Lantern Hall (v0.27.4), Filter Marsh (v0.27.6); upkeep (v0.27.5); our own buying rule (v0.26.5).
  First wave (v0.28.6): Trade Exchange (Signal Craft, 40, upkeep 1: coin energy +half, +1), Forge
  (Foundry Work, 60, upkeep 2: production +a quarter, +1, more pollution), Bulwark (Light Frames, 40,
  upkeep 1: defence x2, raids and beast strikes keep the size) and Drill Yard (Grid Logic, 50,
  upkeep 1: veterans from the start). On seed 7919 the three sides hold 22/22/23 of them at turn 300.
- **Left:** Nursery, labs and vaults, a repair facility (needs hit points first), a command post,
  preserves, orbital facilities, the rest of the set.
- **Tuning after test:** (v0.27.4) the AI buys a Lantern Hall at once for a rioting base;
  (v0.27.5) with a reserve check at the hardest level. (v0.28.6) one base in four of a side builds a
  wave facility at a time, after its units; the Exchange only where the base has 2 coin energy.

## 14. Great projects

<!-- rules:PRJ -->

**Rules (PRJ):** 42 ids: 0 done, 0 partial, 42 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| PRJ-00 | One per world, a race | Each great project exists once in the world; the first side to finish it gets it, the others' work moves to another build. | missing | - | the race and its notices | must |
| PRJ-0A | Project lost with its base | A project is lost for everyone if its base is destroyed, and changes hands if the base is taken. | missing | - | with projects | must |
| PRJ-0B | Easy levels: machine waits | On the easy levels the machine sides do not start a project before the player has its advance. | missing | - | with projects | later |
| PRJ-0C | Buying a project costs double | Buying a project costs twice as much as a facility. | missing | - | with projects | must |
| PRJ-0D | Project film and notice | Finishing a project shows a notice to every side. | missing | - | with projects | later |
| PRJ-01 | Inspired citizen in every base | +1 inspired citizen in every base. | missing | - | project | must |
| PRJ-02 | Command post in every base | Free command post in every base. | missing | - | project | later |
| PRJ-03 | Faster terrain work | Workers work faster everywhere. | missing | - | project | must |
| PRJ-04 | More energy in one base | +1 energy on every worked tile of its base; more trade. | missing | - | project | must |
| PRJ-05 | Contact with every side | The owner can talk to every side and sees council votes. | missing | - | project | later |
| PRJ-06 | Defence wall in every base | Free defence wall in every base. | missing | - | project | later |
| PRJ-07 | Data hubs calm | Each data hub also calms restless citizens. | missing | - | project | later |
| PRJ-08 | New bases start bigger | New bases start at size 3. | missing | - | project | must |
| PRJ-09 | Growth counts as road | The owner's units move through growth as on a road. | missing | - | project | later |
| PRJ-10 | Stronger mind-force defence | Mind-force defence +50%. | missing | - | project | later |
| PRJ-11 | Sea power | Ships move faster and every sea base has a shipyard. | missing | - | project | later |
| PRJ-12 | Shared knowledge | The owner gets every advance known to three other sides. | missing | - | project | later |
| PRJ-13 | Research doubled in one base | Research +100% in its base. | missing | - | project | must |
| PRJ-14 | Higher size limit, more order | Size limit +2 for all bases; order rating +1. | missing | - | project | later |
| PRJ-15 | Calm or rich | Fewer restless citizens under one economy setting, more coin under another. | missing | - | project | later |
| PRJ-16 | Immune to covert teams | The owner's bases cannot be entered by rival covert teams. | missing | - | project | later |
| PRJ-17 | Growth yields and stronger beasts | Growth tiles yield more and the owner's bred beasts are stronger. | missing | - | project | later |
| PRJ-18 | Training center in every base | Free training center in every base. | missing | - | project | later |
| PRJ-19 | Research doubled in one base, later | A second research doubler. | missing | - | project | later |
| PRJ-20 | Stronger mind-force attack | Mind-force attack +50%. | missing | - | project | later |
| PRJ-21 | Two free advances | The owner gains two advances at once. | missing | - | project | later |
| PRJ-22 | Research from trade | Extra research per trade route and per data hub. | missing | - | project | later |
| PRJ-23 | Repair and cheap refits | Units repair fully in any base; refitting costs half. | missing | - | project | later |
| PRJ-24 | Better support | Support rating +2. | missing | - | project | later |
| PRJ-25 | Growth every turn | Every base of the owner grows each turn while it has food to spare. | missing | - | project | must |
| PRJ-26 | Half upkeep, more order | Facility upkeep halved; more order units count. | missing | - | project | later |
| PRJ-27 | Inspired citizen in every base, later | A second +1 inspired citizen per base; extra council votes. | missing | - | project | later |
| PRJ-28 | Orbital lift | Coin energy doubled and orbital facilities cost half. | missing | - | project | later |
| PRJ-29 | Third robot works everywhere | Free third robot works in every base. | missing | - | project | later |
| PRJ-30 | More minerals everywhere | +2 minerals in every base. | missing | - | project | later |
| PRJ-31 | No riots | The owner's bases never riot; covert defence up. | missing | - | project | later |
| PRJ-32 | Start of the final project | Opens the final project and ends taming for everyone. | missing | - | project (WIN-05) | later |
| PRJ-33 | Final project | Finishing it wins the game. | missing | - | project (WIN-05) | later |
| PRJ-34 | Resources in growth | Growth tiles yield more. | missing | - | project | later |
| PRJ-35 | Stronger covert teams | Covert teams of the owner are stronger. | missing | - | project | later |
| PRJ-36 | Better air units | Air units faster and stronger. | missing | - | project | later |
| PRJ-37 | Vault in every base | Free vault in every base. | missing | - | project | later |

<!-- /rules:PRJ -->

- **Testing baseline:**
  - One of each per world, costly, with side-wide effects. Others race for them, and the first to
    finish gets it.
  - Kinds of effect:
    - a higher size limit for all bases;
    - every base growing each turn;
    - new bases starting bigger;
    - growth counting as road;
    - stronger bred beasts.
  - A final project wins the game.
- **Now:** missing.
- **Left:** everything in this system.
- **Tuning after test:** nothing yet: not built.

## 15. Units and unit design

<!-- rules:UDS -->

**Rules (UDS):** 46 ids: 1 done, 3 partial, 38 missing, 4 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| UDS-01 | Design from parts | A unit design is a body, a strike or work module, a guard module, a power plant and up to two abilities. | missing | fixed kinds: pod, scout, rover, worker | the design workshop | must |
| UDS-02 | Bodies | Foot, fast ground and hover bodies on land; light and heavy hulls at sea; jet, rotor and lift bodies in the air; a one-shot missile body. | partial | foot (scout) and fast ground (rover) | the other bodies | must |
| UDS-03 | Strike modules | Strike modules come in tiers of strength opened by advances; two kinds of attack (shot and beam). | missing | fixed strengths | tiers Mk I..Mk n | must |
| UDS-04 | Guard modules | Guard modules come in tiers; some are stronger against one kind of attack. | missing | fixed strengths | tiers | must |
| UDS-05 | Power plants | A better power plant gives units more endurance in a fight and makes them cheaper per strength. | missing | - | power plants (needs CMB-02) | must |
| UDS-06 | Work modules | Non-combat modules: settler, worker, transport, hauler, covert. | partial | pod and worker kinds | transport, hauler, covert | must |
| UDS-07 | Mind-force module | A mind-force strike or guard module that ignores gear, for bred beasts. | missing | - | with breeding | later |
| UDS-08 | Unit cost | Cost rises with strike and guard tier and body speed, falls with a better power plant, and rises with abilities. | missing | fixed costs | the cost formula of our own | must |
| UDS-09 | First of a design costs more | The first unit of a new design costs extra and starts a morale level higher. | missing | - | first-of-a-kind | must |
| UDS-10 | Refit old units | Old units can be refitted to a new design for energy. | missing | - | refit | later |
| UDS-11 | Ready designs | The workshop offers ready designs after each advance; the player can add, rename and retire designs. | missing | - | workshop | must |
| UDS-12 | Ability: work speed | Workers with it work twice as fast. | missing | - | ability | later |
| UDS-13 | Ability: wide sight | Sees two tiles further. | missing | - | ability | later |
| UDS-14 | Ability: hidden | The unit is unseen unless next to a rival and ignores zones. | missing | - | ability | later |
| UDS-15 | Ability: attack from a ship | Land units attack from a transport. | missing | - | ability | later |
| UDS-16 | Ability: air drop | Drops onto a tile within range. | missing | - | ability | later |
| UDS-17 | Ability: air hunter | Attacks air units; weaker against ground. | missing | - | ability | later |
| UDS-18 | Ability: under water | Moves under water, hard to see. | missing | - | ability | later |
| UDS-19 | Ability: flight deck | A ship that air units can land on. | missing | - | ability | later |
| UDS-20 | Ability: air guard | Double defence against air attacks. | missing | - | ability | later |
| UDS-21 | Ability: speed guard | +50% defence against fast units. | missing | - | ability | later |
| UDS-22 | Ability: lift | One more move (more for air). | missing | - | ability | later |
| UDS-23 | Ability: mind-force strike | +50% attacking beasts. | missing | - | ability | must |
| UDS-24 | Ability: covert guard | Twice as hard to win over. | missing | - | ability | later |
| UDS-25 | Ability: fast clearing | Clears growth twice as fast. | missing | - | ability | later |
| UDS-26 | Ability: trained | Starts one morale level higher. | missing | - | ability | later |
| UDS-27 | Ability: long gun | Bombards from range. | missing | - | ability (CMB-10) | later |
| UDS-28 | Ability: clean plant | Needs no support. | missing | - | ability | later |
| UDS-29 | Ability: wall breaker | Ignores base defence facilities. | missing | - | ability | later |
| UDS-30 | Ability: mind-force guard | +50% defending against beasts. | missing | - | ability | must |
| UDS-31 | Ability: heavy hold | More transport room. | missing | - | ability | later |
| UDS-32 | Ability: poison attack | +50% attack as an atrocity. | excluded | - | (values: no gas-style attacks) | - |
| UDS-33 | Ability: field workshop | Repairs land units on board. | missing | - | ability | later |
| UDS-34 | Ability: gentle order | Counts double as an order unit. | missing | - | ability | later |
| UDS-35 | Ability: slow | One move less (for designs that need it). | missing | - | ability | later |
| UDS-36 | Ability: sleep gas | Lowers enemy morale. | excluded | - | (values: nothing gas-like) | - |
| UDS-37 | Ability: ability breaker | Cancels the enemy's abilities in a fight. | missing | - | ability | later |
| UDS-38 | Ability: boarders | Can take enemy ships. | missing | - | ability | later |
| UDS-39 | Ability: long range | More air range. | missing | - | ability | later |
| UDS-40 | Ability: covert boost | Covert failures halved. | missing | - | ability | later |
| UDS-41 | Mass-destruction payloads | A missile that wipes out a region. | excluded | - | (values: no mass destruction) | - |
| UDS-42 | Land-shaping payloads | Missiles that wreck the ground or seed growth on a base. | excluded | - | (values: no base-destruction payloads) | - |
| UDS-43 | Plain missile | A one-shot strike missile with a plain warhead. | missing | - | missiles (AIR-05) | later |
| UDS-44 | Disband and rehome | A unit can be disbanded (giving part of its cost to a base build) or rehomed to another base. | partial | stand down, disband for support | the order and its refund | must |
| UDS-45 | Special fixed units | Beasts and relics are fixed designs that sides cannot build (beasts can be bred later). | done | fixed kinds (v0.24.9) | - | must |
| UDS-46 | Heavy war machines of the offworld sides | The offworld sides field fixed heavy machines. | missing | - | with OFW | later |

<!-- /rules:UDS -->

- **Testing baseline:**
  - Units are designed from a body (foot, fast ground, hover, sea, air), a **strike module** in
    abstract tiers Mk I … Mk n, a **guard module** in tiers, a power plant (sets endurance), and up to
    two abilities.
  - Cost rises with strike tier, guard tier and speed, falls with a better power plant, and rises with
    abilities.
  - The first unit of a new design costs more and starts a little better.
  - Settler pods, scouts and workers are fixed designs.
- **Excluded by our values:** no gas-style attacks, no plague or poison, no mass-destruction or
  base-destruction payloads, and no real-world weapon names.
- **Now:** partial. Settler pod, scout, rover (v0.24.9); units have home bases (v0.27.5). No designs.
- **Left:** design from body, strike and guard modules, power plant and abilities; first-of-a-kind cost.
- **Tuning after test:** nothing yet beyond the fixed kinds.

## 16. Combat and morale

<!-- rules:CMB -->

**Rules (CMB):** 20 ids: 0 done, 4 partial, 16 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| CMB-01 | Strike against guard | A fight compares the attacker's strike with the defender's guard, each changed by modifiers that add within a group and multiply across groups. | partial | `Strength`, `Defence`, one roll (v0.25.3) | modifier groups | must |
| CMB-02 | Rounds and hit points | A fight runs in rounds until one side is out of hit points; the odds of each round follow the strengths; better power plants give more hit points. | missing | one roll per fight | rounds | must |
| CMB-03 | Wear | A unit that survives keeps its damage and moves slower when badly hurt. | missing | - | wear | must |
| CMB-04 | Repair | A hurt unit recovers each turn, faster in a base or with a repair facility, fully at an Elder stone; healing in the field stops short of full. | missing | - | repair | must |
| CMB-05 | Terrain defence | Rough ground and forest help a defender; so does a base and a bunker. | partial | own-base bonus (v0.25.3) | rough ground and forest | must |
| CMB-06 | Body modifiers | Foot units fight better against bases; fast units fight better in the open; ships caught in port are weak. | missing | - | the body modifiers | must |
| CMB-07 | Falling back | A faster defender that is losing can fall back to a nearby tile. | missing | - | falling back | later |
| CMB-08 | Morale levels | Units have seven morale levels, each a little stronger; winners are often promoted; facilities, settings and abilities add levels. | partial | veterans (one level, v0.26.4) | seven levels and promotion | must |
| CMB-09 | Morale rating | A side's morale rating moves the level of every unit; at low ratings bonuses are halved. | missing | - | with social settings | must |
| CMB-10 | Bombarding | Long guns hit units up to two tiles away without risk, with a cap on damage; height helps. | missing | - | bombarding | later |
| CMB-11 | Sensor and fort bonuses | Defenders near a friendly watchtower get a bonus. | missing | - | with TFM-11 | later |
| CMB-12 | Non-combat units defend weakly | Unarmed units defend at a penalty and are captured or killed when alone. | missing | - | the capture of lone unarmed units | must |
| CMB-13 | Stack loss | When the defender of a stack outside a base or bunker loses, every unit on the tile is lost. | missing | - | stack loss | must |
| CMB-14 | Best defender defends | The strongest defender on a tile meets each attack. | partial | `Rival_At` picks the strongest rival unit on the tile | the defender choice by guard value and terrain | must |
| CMB-15 | Odds shown before attacking | The page shows the strengths and odds before an attack and asks to confirm. | missing | - | odds window | must |
| CMB-16 | Fanatic and faction bonuses | Some factions gain an attack bonus or other fixed combat traits. | missing | - | faction combat traits | later |
| CMB-17 | Easy-level combat help | On the easiest levels the player gets a combat edge against the machine and beasts. | missing | - | the help | later |
| CMB-18 | Attacks cost moves | An attack uses a move; a unit with less than a full move attacks at reduced strength. | missing | attacks use the unit's turn | reduced strength with part moves | later |
| CMB-19 | Air and sea modifiers | Air hunters beat air units; ground guns beat ships bombarding them; air units suffer after a drop. | missing | - | with SEA/AIR | later |
| CMB-20 | Mind-force combat modifiers | Abilities, projects and Harmony change mind-force fights. | missing | - | with WLD-09 | must |

<!-- /rules:CMB -->

- **Testing baseline:**
  - Strike against guard values, with modifiers that add within a group and multiply across groups.
  - **Rounds.** Contests run in rounds until one side is defeated.
  - **Terrain.** Rough ground and forest help a defender, and so do bases. Growth helps a defender
    against other sides.
  - **Wear and repair.** Worn units move slower. They recover each turn, faster in a base with the
    right facility, and fully at an Elder stone.
  - **Falling back.** Faster units can fall back when badly worn.
  - **Ranged support** reaches two tiles.
  - **Morale.** Morale has several levels, each a little stronger. A winner is often promoted, and
    the top level moves faster.
  - **Bases.** When a base's last defender is defeated, the base loses one size and can be taken.
- **Our current value:**
  - one roll per contest;
  - rover stronger than scout, a bonus on own base (v0.25.3);
  - defence in growth (v0.27.1);
  - creatures fight by brood level (v0.27.7);
  - veterans (v0.26.4);
  - small bases change hands (v0.26.1).
- **Now:** partial.
- **Left:** rounds and wear, repair, falling back, rough-ground defence, ranged support, morale levels.
- **Tuning after test:** (v0.25.6) raids only by rovers on size 3+ bases, with a cool-down.

## 17. Contact, diplomacy and territory

<!-- rules:DIP -->

**Rules (DIP):** 16 ids: 1 done, 3 partial, 11 missing, 1 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| DIP-01 | Contact | Two sides meet when their units or bases come next to each other; a radio link or project can give contact too. | done | `Check_Met` (v0.25.3) | contact by trade of contacts | must |
| DIP-02 | Four states | Sides are in conflict, truce, treaty or pact; each step changes what their units may do. | partial | truce on meeting, then conflict (v0.25.3) | treaty, pact, talks to change state | must |
| DIP-03 | Truce | A truce stops fighting; units must leave each other's land; it lapses into conflict if broken. | partial | a 10-turn truce on meeting (ours) | truce by talks | must |
| DIP-04 | Treaty | Under a treaty sides trade and do not attack; their units may not stand in each other's bases. | missing | - | treaty | must |
| DIP-05 | Pact | Pact partners share bases for moving and repair, share sight and may share advances; their units ignore each other's zones. | missing | - | pact | must |
| DIP-06 | Moods | A machine side's mood toward each side runs over nine steps from warm to hostile, shaped by settings, nearness, strength, past dealings and trust. | missing | - | moods | must |
| DIP-07 | Trust record | Each side has a trust record that falls when it breaks agreements and rises slowly; it colours every talk. | missing | - | trust record | must |
| DIP-08 | Talks | Sides talk to propose states, swap advances, energy, maps, bases or contacts, ask for help against a third side, or demand tribute. | missing | - | talks window | must |
| DIP-09 | Breaking a deal | Attacking a truce or treaty partner without notice is a breach that costs trust and can bring council sanctions. | missing | - | breach | must |
| DIP-10 | Territory | A side's land is the ground nearer its bases than anyone else's, up to a distance; borders are drawn on the map. | missing | - | territory | must |
| DIP-11 | Units in a partner's land | A partner's units inside your land under a treaty annoy you; you may ask them to leave. | missing | - | requests | later |
| DIP-12 | Strength view | Each side sees a rough rating of the others' strength. | partial | standings (v0.25.9) | might rating | later |
| DIP-13 | Surrender | A side losing badly may offer to submit and become a partner of the winner. | missing | - | surrender | later |
| DIP-14 | Commerce between partners | Treaty and pact partners gain energy from commerce by their bases' energy. | missing | - | commerce (ECO-07) | must |
| DIP-15 | Atrocities | Acts against people bring sanctions and lasting hate. | excluded | - | (values: no atrocities in the game) | - |
| DIP-16 | Sides gang up on a leader | The machine sides turn on a side that is clearly winning. | missing | - | brain term | later |

<!-- /rules:DIP -->

- **Testing baseline:**
  - **States.** Sides meet and talk: truce, treaty, pact, or **conflict**.
  - **Moods.** Nine moods from friendly to hostile, shaped by:
    - social choices;
    - nearness;
    - strength;
    - past dealings;
    - each side's **trust record**.
  - **Trade.** Advances, energy and maps can be traded, and treaty partners gain from commerce.
  - **Territory.** A side's land is the land nearer to its bases than to anyone else's, up to a limit.
    Units inside a partner's land annoy it.
  - **Charter breach.** Breaking a truce or treaty brings sanctions and a trust penalty.
- **Our current value:** meeting starts a 10-turn truce, then conflict (v0.25.3). Standings are shown
  (v0.25.9). Scouts head for unseen ground so sides meet (v0.27.8).
- **Now:** partial.
- **Left:** treaties and pacts, moods, the trust record, trade, territory, charter breach.
- **Tuning after test:** (v0.25.3) truce length 10 turns; (v0.27.8) scouts seek unseen ground because
  some sides never met.

## 18. Social settings and council

<!-- rules:SOC -->

**Rules (SOC):** 12 ids: 0 done, 2 partial, 10 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| SOC-01 | Four rows of settings | A side picks one choice in each of four rows: Rule, Trade, Ethos, Horizon; each row has a neutral choice and three others opened by advances. | missing | - | social settings window | must |
| SOC-02 | Ratings | Choices move ten ratings up or down: economy, efficiency, support, order, growth, harmony, industry, research, morale, covert, plus spirit. | partial | hooks: study, support and harmony ratings (`Set_Study_Rating`, `Set_Support_Rating`, `Set_Planet_Rating`) | the settings that move them | must |
| SOC-03 | Rule row | Three rule choices: strict order (order and support up, efficiency down), open vote (efficiency and growth up, support down), creed (morale and covert up, research down). | missing | - | row | must |
| SOC-04 | Trade row | Three trade choices: open trade (economy up, harmony and order down), planned (growth and industry up, efficiency down), green (harmony and efficiency up, growth down). | missing | - | row | must |
| SOC-05 | Ethos row | Three ethos choices: might (morale and support up, industry down), learning (research and efficiency up, covert down), wealth (industry and economy up, morale down). | missing | - | row | must |
| SOC-06 | Horizon row | Three late choices opened by late advances: machine mind, plenty, mind rule; the last one is excluded by our values. | missing | - | row (our three of our own) | later |
| SOC-07 | Effect tables | Each rating has a table from its lowest to highest value with a fixed effect per step. | missing | - | tables of our own | must |
| SOC-08 | Faction leanings | A faction has fixed rating offsets, a favoured choice and a choice it will never take. | partial | faction traits (size, support, unrest, study) | leanings | must |
| SOC-09 | Cost to change | Changing settings costs energy, more when several rows change at once and on harder levels; there is a short upheaval. | missing | - | change cost | must |
| SOC-10 | Ratings capped | Ratings stop at a lowest and highest value; extreme values give the strongest effects. | missing | - | caps | must |
| SOC-11 | Machine mood by settings | Machine sides like sides with settings close to theirs and dislike their opposite. | missing | - | mood term (DIP-06) | later |
| SOC-12 | Order-rating limits | Very low order ratings bar order units and bring unrest from units abroad. | missing | - | with UNR-06, UNR-07 | must |

<!-- /rules:SOC -->

<!-- rules:CNC -->

**Rules (CNC):** 7 ids: 0 done, 0 partial, 7 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| CNC-01 | Council | Once enough sides are in contact, a council can be called; it meets at most every so many turns. | missing | - | council | later |
| CNC-02 | Votes by population | Each side's votes are its citizens, with bonuses from projects. | missing | - | votes | later |
| CNC-03 | Chair | The council elects a chair, who calls sessions and breaks ties and can veto some votes. | missing | - | chair | later |
| CNC-04 | Proposals | The council votes on fixed proposals: chair, mandate, energy gift to all, double or halve commerce, cool or warm the world, and lifting the charter. | missing | - | proposals (no charter lift: values) | later |
| CNC-05 | Mandate win | After a late advance, a side that wins most of the votes for supreme mandate wins the game. | missing | - | mandate (WIN-03) | later |
| CNC-06 | Sanctions | The council punishes breaches with trade sanctions. | missing | - | sanctions | later |
| CNC-07 | Vote deals | Sides can trade for votes before a session. | missing | - | deals | later |

<!-- /rules:CNC -->

- **Testing baseline:**
  - **Rows.** Social settings come in four rows: **Rule, Trade, Ethos, Horizon**.
  - **Effects.** Each choice moves some of ten effects up or down:
    - economy, efficiency, support, order, growth;
    - harmony, industry, research, morale, covert.
  - **Transition cost.** Changing a setting has a transition cost.
  - **Council.** Once all sides are in contact, a council votes, with votes by population. A chair
    holds a veto. A council-wide mandate with 75% of the votes, after a late advance, wins the game.
- **Now:** missing. Faction traits already change the size limit, unit support and restlessness.
- **Left:** everything in this system.
- **Tuning after test:** nothing yet: not built.

## 19. Economy

<!-- rules:ECO -->

**Rules (ECO):** 14 ids: 4 done, 2 partial, 8 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| ECO-01 | Energy split | Each base's energy is split by the side's budget into coin (the reserve), mood and study, within a cap set by settings. | done | `Act_Budget`, `Pool_Of` (v0.28.3) | cap from settings | must |
| ECO-02 | Waste by distance | Energy is wasted by a base's distance from the capital; the efficiency rating lowers it. | missing | - | waste | must |
| ECO-03 | Capital moves | If the capital is lost, it can be rebuilt elsewhere. | missing | - | with FAC-01 | later |
| ECO-04 | Economy rating | The economy rating adds or takes energy per base or per tile and adds commerce. | missing | - | with SOC | must |
| ECO-05 | Reserve | A side keeps an energy reserve that pays upkeep, buying, talks and covert work; sides start with a small reserve. | done | reserve (v0.26.5) | - | must |
| ECO-06 | Buying builds | Energy finishes a build: facilities cost twice their missing production, projects four times, units more; double when little is stored. | partial | our own buying rule `Buy_Price` (v0.26.5) | the faithful price | must |
| ECO-07 | Commerce | Partners in a treaty or pact gain energy from commerce, by their bases' energy and the economy ratings; a council vote can double it. | missing | - | commerce | must |
| ECO-08 | Switching builds loses work | Changing a base's build to another kind loses part of the stored production after the first few points. | missing | switching keeps all | retool loss | must |
| ECO-09 | Industry rating | The industry rating makes every build cheaper or dearer in tenths. | missing | - | with SOC | must |
| ECO-10 | Production from minerals | A base's production is its minerals after support. | done | `Prod_Rate` | - | must |
| ECO-11 | Build cost scale | Every cost is a number of rows times a set multiplier. | done | `Build_Cost` | - | must |
| ECO-12 | Energy from citizens and tiles | A base's energy comes from its tiles and specialists. | partial | one per citizen plus tiles (ours) | specialists | must |
| ECO-13 | Buy-out of rival bases | With a big enough reserve after a late advance, a side can buy out every rival and win. | missing | - | buy-out win (WIN-04) | later |
| ECO-14 | Energy grid of a world | Bases on special energy regions share energy. | missing | - | with OFW | later |

<!-- /rules:ECO -->

- **Testing baseline:**
  - Each base's energy is split into coin (the reserve), mood and study by the side's budget.
    Distance from the capital wastes some of it.
  - The reserve pays upkeep, buys builds, funds trades and covert work.
  - Specialists add coin, mood or study.
- **Now:** partial. A base's energy (one per citizen plus its tiles) is split by the side's budget into
  coin (the reserve), mood and study in steps of 10 %, no share above the side's cap (60, moved by a
  faction's economy setting; v0.28.3); upkeep from the reserve (v0.27.5); buying (v0.26.5).
- **Left:** waste with distance from the capital, specialists adding coin, mood or study, trade, the cap
  from social settings (a hook now).
- **Tuning after test:** (v0.26.5) the AI buys only when the price is low and a reserve is left over;
  (v0.28.3) the AI may use mood up to the whole cap (smaller limits left riots above a quarter), and keeps
  coin up first when the reserve and income cannot cover the upkeep.

## 20. Exploration finds

<!-- rules:POD -->

**Rules (POD):** 7 ids: 0 done, 3 partial, 4 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| POD-01 | Supply pods on the map | Supply pods lie across the map; a unit that enters one opens it. | partial | ruins near the starts (v0.26.6) | spread over the map | must |
| POD-02 | What a pod holds | A pod gives one of: energy (less early), a nearby build finished, a map reveal, resource marks, a free vehicle, an advance, a beast nest, a ground rise, a growth bloom, or a gate that moves the unit. | partial | three finds fixed by tile (v0.26.6) | the full set and its odds | must |
| POD-03 | Early pods are kinder | Pods opened early or by the first units hold fewer bad finds. | missing | - | timing | later |
| POD-04 | Elder stone visit | A unit at an Elder stone gains one morale level once and is fully repaired; a stone can rarely be used up. | missing | stones yield and refuse bases (v0.27.0) | the visit | must |
| POD-05 | Relics | Relics found in pods can be carried to a base with a life lab or data hub for a free advance. | missing | - | relics | later |
| POD-06 | Special land regions | Landmark regions give bonuses and mostly lose them if their height is changed. | partial | zip mode only | clean mode (MAP-08) | later |
| POD-07 | The wreck site | The landing ship's wreck holds pods with free vehicles nearby. | missing | - | wreck site | later |

<!-- /rules:POD -->

- **Testing baseline:**
  - **Supply pods** give one of these:
    - energy (smaller early);
    - completion of a nearby build;
    - a map reveal;
    - resource marks;
    - a free vehicle;
    - an advance;
    - a nest of beasts;
    - a ground rise;
    - a growth bloom;
    - a gate that moves the unit.
  - **Elder stones** give one morale level per unit, rarely used up, and full recovery.
  - **Landmark regions** give yield bonuses, mostly lost if their height is changed.
- **Now:** partial. Ruins with three finds (v0.26.6). Elder stones yield and refuse bases (v0.27.0).
  Landmarks read in zip mode.
- **Left:** the full supply-pod set, nests, Elder stone visits, landmark regions in clean mode.
- **Tuning after test:** (v0.26.6) up to 10 ruins near the starts, finds fixed by tile.

## 21. Planet events

<!-- rules:EVT -->

**Rules (EVT):** 10 ids: 0 done, 3 partial, 7 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| EVT-01 | When events start | No events before a turn set by level; none at small bases or a side's only base. | partial | one turn in ten (v0.25.4) | timing by level, size rule | must |
| EVT-02 | Leaders and trailers | Good events skip the leading sides and bad ones skip the trailing ones. | missing | - | leader rule | must |
| EVT-03 | Facility-gated pairs | Paired events turn out well or badly depending on whether the base has a certain facility. | missing | - | pairs | must |
| EVT-04 | Yield swings | Short-lived rises or drops in one yield at a base. | partial | two own events (v0.25.4) | the full set | must |
| EVT-05 | Resources found or lost | A bonus mark appears or vanishes near a base. | missing | - | event | later |
| EVT-06 | Storms | A storm spoils one kind of tile work near a base. | missing | - | event | later |
| EVT-07 | Volcano and quakes | The volcano landmark erupts, damaging nearby tiles; quakes raise land. | missing | - | event | later |
| EVT-08 | Blackout | A sun storm cuts sight and contact for a few turns. | missing | - | event | later |
| EVT-09 | Beast rising | A swarm of beasts rises from growth near a base. | partial | beasts wake (v0.27.7) | the event | later |
| EVT-10 | Peak season event | A long season of stronger wild life and pollution. | missing | - | see WLD-13 | later |

<!-- /rules:EVT -->

- **Testing baseline:**
  - **Event kinds:**
    - paired events that turn out well or badly depending on whether the base has a certain facility;
    - short yield swings;
    - resources found or lost;
    - storms that spoil one kind of work;
    - a volcano;
    - a communications blackout.
  - **When:** none early (earlier on harder levels), none at small bases or a side's only base. Good
    events skip the leaders and bad ones skip the trailers.
- **Our current value:** two events of our own, one turn in ten (v0.25.4; the third, a food loss, went
  when backlash came in v0.27.6).
- **Now:** partial.
- **Left:** facility-gated pairs, yield swings, resources found or lost, storms, a volcano, a blackout,
  the timing and leader/trailer rules.
- **Tuning after test:** (v0.27.6) the food-loss event was removed so only pollution brings backlash.

## 22. Computer sides (AI) and Auto

<!-- rules:AIB -->

**Rules (AIB):** 14 ids: 5 done, 3 partial, 6 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| AIB-01 | One brain for every machine choice | Machine sides, Auto and the base governor choose with one set of rules: every option gets a fitness, the best wins. | done | `Brain`, `Best_Build`, `Best_Research`, `Job_Score` (v0.29.1) | the systems still to come | must |
| AIB-02 | Governor modes | A base governor can be told to explore, discover, build or conquer, which steers its picks. | missing | one governor style | the four modes | must |
| AIB-03 | Fair information | A machine side decides from what it knows; on the hardest levels it may know more. | partial | `Sees_Beast` gate (v0.29.1) | raids and moves behind the gate | must |
| AIB-04 | Expansion | Machine sides found bases early and keep founding while they can hold them. | done | pods, sprawl brake (v0.27.4, v0.29.2) | - | must |
| AIB-05 | Guarding and threat | Machine sides guard bases and answer threats. | done | `Threat`, `Armed_Home` (v0.29.2) | - | must |
| AIB-06 | Worker use | Machine sides keep enough workers and give them jobs. | done | `Workers_Wanted`, `Workers_Target` (one per full four bases), `Workers_Keep`, `Pick_Job` on the walk (v0.28.4, v0.29.2, v0.29.4) | - | must |
| AIB-07 | Calming | Machine sides calm riots with mood, specialists and facilities. | done | `Plan_Budget`, `Governor_Spec` (v0.28.3) | order units | must |
| AIB-08 | Conflict by mood | Machine sides start or end conflict by mood and strength. | missing | conflict after the truce (v0.25.3) | mood-driven wars | must |
| AIB-09 | Trading | Machine sides trade advances, energy and maps. | missing | - | trading | later |
| AIB-10 | Faction personality | Each machine faction leans to explore, discover, build or conquer. | missing | - | leanings | must |
| AIB-11 | Machine build cost by level | The machine sides' build cost changes with the level. | missing | - | see DIF-03 | must |
| AIB-12 | Haulers, covert teams, sea and air | Machine sides use every unit kind the player can. | missing | - | with each system | must |
| AIB-13 | Auto plays the player's side | Auto plays the player's side with the same brain, one turn at a time or until stopped. | done | `Act_Auto_Side` | - | must |
| AIB-14 | Automated units | Units can be put on automatic orders (explore, work, convoy). | partial | Auto moves all units | per-unit automation for the player | must |

<!-- /rules:AIB -->

- **Testing baseline:** computer sides expand early, guard their bases, work tiles, research, trade,
  and enter conflict by mood. On the easiest level they wait for the player before starting a
  project. Auto plays the player's side with the same logic.
- **Now:** partial (v0.24.4–v0.27.8). Every new system comes with its AI and Auto use in the same
  build. v0.27.8: a settler pod that has roamed three turns founds at the best legal site within
  eight steps, else clears blight within eight, else (from six turns) joins the nearest own base
  with room, else stands down at nine; a side with two or more bases and no scout, with land
  unseen near its bases, builds one at once; pods keep two tiles off creatures and out of growth
  near them unless an armed unit stands with them, and armed units go to a threatened pod; a scout
  with nothing unseen about it heads for the nearest unseen ground within twelve steps.
- **Machine brain (v0.29.1; Robert's go 2026-12-06, from his F9 report at turn 208: 78 bases, about one worker for four bases, 1,400 riot turns, no study notice):**
  - **As in the original:** the machine factions and the player's governor decide with one set of rules. Each option (a build, an advance,
    a unit job) has a want, the highest want is taken, and a faction decides from what it knows: its own bases and units, ground it has
    explored, and rivals or creatures it can see now.
  - **Implemented:** one Ada module (`Brain`, the separate unit `ac-game-brain.adb`) picks the next build of a base (`Best_Build`),
    the next advance of a side (`Best_Research`) and the tile job of a worker (`Job_Score`). Auto, the machine sides, a base's
    "choose for me" and the player's Pick for me all call it, so no second chooser exists. Each option gets a fitness, an integer: a rule
    weight (the old priority order, kept as weights so a rule is a number that can be tuned) plus terms; the best fitness wins and a tie
    goes to the lower option. Information is gated: a creature counts only on a tile one of the side's own units or bases sees now
    (`Sees_Beast`) for the guard build, the Bulwark, the guard that stays at home and the escort. The AI buys a build only while it keeps
    50 energy or one turn's upkeep bill (a reserve under the bill sells a facility at random). The choosers keep the old rules as weights,
    so with the gate and the reserve off the picks are the old ones to the byte; the terms of the next step (workers, founding, mood,
    calming, defence, growth) came in v0.29.2.
  - **Implemented (v0.29.2):** the terms, each a rule weight or a gate: workers wanted = bases / 2, capped by the bases with land to improve (`Land_To_Improve`); new bases wait when a
    side is in unrest (one base in five rioting) or past its sprawl limit; Ring and Terraces wait in a base near a riot (`Near_Riot`); a base with no armed unit at home and a
    raid or a rival armed unit within two steps builds one (`Threat`); the AI mood budget reaches 70 and keeps its coin while the income is under the bill. `ac_check calm`
    pins riot turns under a cap and workers over floors on three long 7-side games.
  - **Tuning after test:** the numbers are the testing baseline (private, in the wiki pass); the table before and after goes in each release report.
- **Left:** trading, conflict by mood, waiting for the player on the easiest level, hunting creatures
  out, using the systems still to come. Raids and base takings still read a rival base's size and raid record from the state
  (the player sees a base's size only when it is seen); the pods' walk-off from creatures, a raid target's strength and the unit moves still read the state directly (they are
  not yet behind the gate).
- **Tuning after test:** v0.27.8 (pods out at turn 200 and 300 on three seeds: 9 to 20 before, 0 to 3
  after; pods a dozen turns old: 8 to 18 before, none after; creature cap by turn 51: 9 before, now
  at most 6).

## 23. Difficulty levels

<!-- rules:DIF -->

**Rules (DIF):** 12 ids: 5 done, 2 partial, 5 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| DIF-01 | Six levels | Six levels from easiest to hardest. | done | level 0..5 (`Difficulty`) | - | must |
| DIF-02 | Content citizens by level | Fewer content citizens per base on harder levels. | done | `Content_Citizens` | - | must |
| DIF-03 | Machine build cost | The machine builds dearer on easy levels and cheaper on hard ones. | missing | - | cost factor | must |
| DIF-04 | Event timing | Events start later on easier levels. | missing | - | see EVT-01 | must |
| DIF-05 | Research delay | On the two easiest levels no research in the first turns. | missing | - | see RES-13 | later |
| DIF-06 | Easy-level protections | On easy levels: no first-of-a-kind extra, no forced facility sale, no size loss from attacks, a pod at size 1 waits. | partial | a pod at size 1 waits (all levels) | the others | must |
| DIF-07 | Command post upkeep by level | The command post's upkeep rises with level and later advances. | missing | - | with FAC-27 | later |
| DIF-08 | More pollution on hard levels | Pollution counts more on the two hardest levels. | partial | the level is a term of `Pollution_Pct` | a stronger step on the two hardest levels | must |
| DIF-09 | Research cost by level | Advances cost more on harder levels. | done | `Adv_Cost` level term (v0.28.5) | - | must |
| DIF-10 | Sprawl limit by level | The sprawl limit shrinks on harder levels. | done | `Sprawl_Limit_For` | - | must |
| DIF-11 | Term by level | The term is shorter on the three hardest levels. | done | `Retire_Year` | - | must |
| DIF-12 | Score by level | Score is scaled by level. | missing | - | decide | later |

<!-- /rules:DIF -->

- **Testing baseline:** six levels. They change:
  - content citizens;
  - the computer's build cost;
  - when events start;
  - a short research delay;
  - the sprawl limit;
  - small easy-level protections.
- **Now:** partial. The level sets the content citizens and the sprawl limit (v0.27.4) and the end of
  term (v0.28.1).
- **Left:** the computer's build cost, event timing, a research delay, easy-level protections.
- **Unclear:** the setup's default level differs from the core's own default; a started game passes its
  level through.
- **Tuning after test:** (v0.27.5) up to 10 % of facilities sold is accepted at the hardest level as its
  cost.

## 24. Victory, score and end of term

<!-- rules:WIN -->

**Rules (WIN):** 11 ids: 3 done, 1 partial, 7 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| WIN-01 | Unification | A side wins when every other side is gone or has joined it by capture or submission, if that win switch is on (with no win switch on it counts as the default). | done | `Victory_Check`, `AC.Setup.Conquest_Active` (v0.28.1, v0.29.9) | submission and shared wins | must |
| WIN-02 | Shared win with partners | Pact partners can win together. | missing | - | shared win | later |
| WIN-03 | Mandate win | Winning the council's supreme mandate wins the game. | missing | - | see CNC-05 | later |
| WIN-04 | Buy-out win | A side that can pay to buy every rival base wins after a set wait. | missing | - | see ECO-13 | later |
| WIN-05 | Final project win | Finishing the final great project wins the game. | missing | - | see PRJ-33 | later |
| WIN-06 | Offworld win | An offworld side wins by building a beacon from several generators in large bases. | missing | - | with OFW | later |
| WIN-07 | Retirement year ends the game | At the retirement year the game ends and the score is counted; no side wins by that alone. | done | `End_Term`, winner -1 (v0.29.9) | - | must |
| WIN-08 | Score | Score counts citizens, advances, projects and commerce, plus a win bonus for the side that wins by unification, bigger for an early win. | partial | our own score (v0.28.1), bonus for unification only (v0.29.9) | the bonus by time for the other wins | must |
| WIN-09 | Defeat | A side with no bases and no settler pods is out. | done | `Eliminated` | - | must |
| WIN-10 | Scenario goals | Scenarios can set their own goals. | missing | - | scenarios | later |
| WIN-11 | Hall of fame | Finished games are listed with their score. | missing | - | list | later |

<!-- /rules:WIN -->

- **Testing baseline:**
  - **Ways to win:**
    - **Unification:** every rival base joined to you, by capture or alliance;
    - the council-wide mandate (system 18);
    - a **buy-out win:** a reserve big enough to buy every rival base;
    - the final great project.
  - **Score** counts citizens, advances, projects and commerce, plus a win bonus that is bigger for an
    early win.
- **Now:** partial. Done in v0.28.1: the term ends at the retire year (turn 2 x year) and the best score wins (tie: citizens, then slot); a
  side that holds every base while the rest hold none wins by unification (the setup's `win_conquest` flag); a side with no bases and no pods
  is eliminated; a win window and a loss window with the final standings; Auto stops on it; save and load carry the end. Score is citizens +
  2 per advance + 3 per project + commerce (energy / 20) + a win bonus (25 at term end; 50 + half the turns left for unification).
- **v0.29.9 (CX-61):** only a win switch that is on can crown a winner. The retirement year ends the term, counts the scores and shows the
  final standings with "no colony won"; it no longer crowns the best score (a report with Conquest the only switch on, retire year 240,
  had shown the best-scoring side as the winner with all seven sides alive). Conquest is the only win the core plays: it is active when
  its switch is on, or when none of the four win switches (Ascent, Conquest, Diplomatic, Economic) is on (`AC.Setup.Conquest_Active`).
  The win bonus now goes to the conquest winner only. Win switches that still do nothing: Ascent, Diplomatic, Economic, and Allies
  share a victory (WIN-02); the setup has no switch for a win by score, and none is needed, as the original's retirement counts the
  score only.
- **Left:** council mandate, buy-out win, the final great project; Unification has not yet happened in
  a 300-turn Auto game.
- **Tuning after test:** all three M1 seeds ended by score, none by unification (the sides rarely capture every base), so the unification
  bonus and rule stay as the baseline until the war systems (37) change that; the bonus numbers are still TESTING BASELINE.

## 25. Save and load

<!-- rules:SAV -->

**Rules (SAV):** 7 ids: 2 done, 2 partial, 3 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| SAV-01 | Save and load | The whole game saves and loads at any time. | done | `AC.Save` (v0.28.0) | - | must |
| SAV-02 | Autosave | The game saves itself every turn. | done | page autosave (v0.28.0) | - | must |
| SAV-03 | Three seeds | Map, start places and machine behaviour each come from their own seed, random by default and shown on setup. | done | map seed (`AC.Map`), start seed (`Start_Seed_Of`, landing only), behaviour seed (`Seed_Of`); three fields and a dice button on the landing screen, links `?mapseed=`, `?startseed=`, `?seed=`; F9 `seeds` and the SUMMARY line; saves hold the state, and a v0.29.3 save still loads (v0.29.4) | - | must |
| SAV-04 | Replay a report | A report can be replayed from its seeds and setup. | done | Game menu "Replay a Report..." (ours) and `replayReport`: the report's setup and seeds, its action log, the state hash compared (v0.29.4) | - | must |
| SAV-05 | Multiplayer | Several people play one game: same screen, by mail or over a network. | missing | format draft (`docs/MP-FORMAT.md`) | multiplayer | later |
| SAV-06 | Map and scenario editor | A map and scenario editor. | missing | menu entries greyed (v0.29.3) | editors | later |
| SAV-07 | Custom rules | Game rules can be changed by editing the rule file. | partial | rule tables and zip-mode reading (`AC.Rules`) | a rules editor | later |

<!-- /rules:SAV -->

- **Testing baseline (ours):** a save is the seed, the setup and the action log. Load replays it and
  checks the state hash. There is one browser slot and a file download.
- **Now:** done in v0.28.0, by a state dump rather than a replay: the blob holds the whole game (state, map, rules, faction file, start
  flow, lineup) behind a versioned, checksummed header, and a load gives the same state hash and the same play (3 seeds x 2 levels at turns
  1, 51, 150 and 300; native = wasm). The browser keeps an autosave after every turn and a manual slot in localStorage, and downloads or
  uploads a file. The replay still exists as the old check. v0.29.4 (SAV-03, SAV-04): three seeds, map, start (the landing sites) and
  behaviour (everything after), random by default and shown with a dice button on the landing screen; F9 carries them; Game menu
  "Replay a Report..." (ours) starts a report's setup with its seeds, plays its action log and compares the state hash. The state grew
  only at its end, so a v0.29.3 save still loads (its two new fields take their defaults; fixture and native = wasm check).
- **Left:** nothing for this system.
- **Tuning after test:** (v0.28.0) the Load button waits for the engine only where needed; the save
  tests set a longer term after v0.28.1 so they can play past the usual end.

## 26. Sea, air and covert units

<!-- rules:SEA -->

**Rules (SEA):** 8 ids: 1 done, 1 partial, 6 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| SEA-01 | Sea bodies | Ships use light or heavy hulls; they move on sea tiles and enter coastal bases. | partial | the sea pod (unit kind 15) moves 2 a turn on open sea and into its side's bases (v0.29.6); the sea scout (unit kind 16, the sea people's start unit) moves 2 a turn on open sea, explores and fights there (v0.30.2) | ships of other kinds, heavy hulls | later |
| SEA-02 | Sea bases | A settler pod on a sea body founds a base on the sea after a sea advance. | done | Float Craft (advance 12) lets coastal bases build sea pods, which found sea bases; every side's AI researches it and expands onto sea sites; a faction whose rules start it with the sea hull's advance knows it from the start (v0.29.6); a faction with the aquatic rule starts on the water with sea pods and a sea scout and founds its first base at sea (v0.30.2) | - | later |
| SEA-03 | Sea works | Sea farms, platforms and tide harnesses improve sea tiles. | missing | - | sea works | later |
| SEA-04 | Transports | A transport carries land units; capacity by power plant. | missing | - | transports | later |
| SEA-05 | Ships bombard | Ships bombard coasts; ground guns hit back harder. | missing | - | naval fire | later |
| SEA-06 | Ships in port are weak | Ships caught in a base are easier to beat. | missing | - | modifier | later |
| SEA-07 | Sea level and floods | Rising seas flood low coastal tiles and bases without a sea dome. | missing | - | flooding | later |
| SEA-08 | Deep and shallow sea | Shelf and deep sea differ in what can be built. | missing | - | depth rule | later |

<!-- /rules:SEA -->

<!-- rules:AIR -->

**Rules (AIR):** 7 ids: 0 done, 0 partial, 7 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| AIR-01 | Air bodies | Jets, rotors and lift bodies fly over any tile. | missing | - | air units | later |
| AIR-02 | Range and refuelling | Jets and rotors must return to a base, landing pad or carrier within their range or crash; lift bodies need not. | missing | - | range | later |
| AIR-03 | Rotors strike repeatedly | A rotor can attack more than once a turn but wears down out of a base. | missing | - | rotor rule | later |
| AIR-04 | Air drops | Drop troops land on a tile within range from a base or pad; farther with an orbital advance. | missing | - | drops | later |
| AIR-05 | Missiles | A one-shot missile strikes from range. | missing | - | missiles | later |
| AIR-06 | Orbital facilities | Orbital builds give every base a bonus, up to the number of bases. | missing | - | see FAC-41..44 | later |
| AIR-07 | Air cannot take bases | Refuelling air units cannot take a base; lift bodies can. | missing | - | see CAP-03 | later |

<!-- /rules:AIR -->

<!-- rules:COV -->

**Rules (COV):** 11 ids: 0 done, 0 partial, 10 missing, 1 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| COV-01 | Covert team unit | An unarmed fast unit that acts on rival bases and units. | missing | - | covert team | later |
| COV-02 | Copy an advance | A team copies an advance from a rival base. | missing | - | action | later |
| COV-03 | Learn about a side | A team reveals a rival's map, bases and data. | missing | - | action | later |
| COV-04 | Take energy | A team takes part of a rival's reserve. | missing | - | action | later |
| COV-05 | Win a base over | A team persuades a base to join, for energy by its size and distance; covert ratings change the price and the odds. | missing | - | action | later |
| COV-06 | Win a unit over | A team persuades a rival unit to join for energy. | missing | - | action | later |
| COV-07 | Disrupt a build or facility | A team destroys a facility or sets back a build. | missing | - | action | later |
| COV-08 | Stir unrest | A team stirs a rival base into a riot. | missing | - | action | later |
| COV-09 | Actions against people | Plague, poison or harm to people. | excluded | - | (values: no plague, poison, harm to people) | - |
| COV-10 | Covert defence | Teams at home, covert ratings, an ability, a facility and a project defend against rival teams. | missing | - | defence | later |
| COV-11 | Team morale and failure | A team's morale sets its odds; a failed team may be lost; a caught team breaks treaties. | missing | - | odds | later |

<!-- /rules:COV -->

- **Testing baseline:**
  - Sea bases, transports and sea growth.
  - Air units with range limits.
  - **Covert teams** that copy an advance, disrupt a build, or win a base over by persuasion. There is
    no plague, no poison and no action against people.
- **Now:** missing (sea creatures exist, v0.27.7).
- **Left:** everything in this system.
- **Tuning after test:** nothing yet: not built.

## 27. Menus

<!-- rules:MNU -->

**Rules (MNU):** 3 ids: 1 done, 0 partial, 2 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| MNU-01 | Nine menu headings | The console's menu opens nine headings with every command and its shortcut. | done | `MENU_HEADS`, `MENU_ROWS` (v0.29.3) | - | must |
| MNU-02 | Simple and detailed menus | A switch trims the long menus to the common entries. | missing | greyed (v0.29.3) | the switch | later |
| MNU-03 | Entries a unit cannot use are hidden | Orders a unit cannot carry out now are hidden. | missing | - | hiding | later |

<!-- /rules:MNU -->

- **Testing baseline:**
  - A **Menu** button on the console opens a vertical strip of nine headings: Game, HQ, Network, Map, Action, Terraform,
    Scenario, Edit Map, Help. Each heading opens a dropdown with every command of that area and its keyboard shortcut.
  - Game holds the preferences, save, load, resign, new game and quit; HQ the overview windows (society, research, workshop,
    library, energy, bases, projects, military, score, comms); Network the multiplayer commands; Map the view (zoom steps, grids,
    names, landmarks, find a base, center); Action the unit orders; Terraform the worker jobs and their automation; Scenario and
    Edit Map the editors; Help the topic library, the tours, about and version.
  - A simple/detailed toggle trims the Map, Action and Terraform dropdowns.
- **Now (v0.29.3):** all nine headings and every entry (197, plus 6 of ours: Rules, Yields, Clean Blight, Stop Work, Save Report,
  Scan). The 39 entries backed by a feature are enabled; the other 164 are greyed with "Not in yet" (Robert, 2026-12-07: "Even if they
  are just implemented greyed out for now"). Shortcuts are shown as in the baseline; only those that clash with neither our keys
  (B, C, H, Y, F9) nor the browser's (Ctrl+W, Ctrl+Q, Ctrl+Shift+Q, Ctrl+F4, F12) are bound. The start screen opens Resume Game
  (the load window) and Credits; Scenarios and Multiplayer say "Not in yet". F9 has `custom.menus` with the last 50 menu clicks.
- **Overnight (v0.30.1), help:** Help > Basic Ideas is enabled: one page in our own words (aim, go-to, sentry, units waiting, F4, orders not saved). The console has a Standing line: rank among the sides and years left in the term.
- **Overnight (v0.30.1):** HQ > Base Overview (F4) is enabled: one table of your bases (size, building, turns left, food, mood), sortable, a click shows the base on the map.
- **Left:** the 164 greyed entries arrive with their systems; the simple/detailed toggle; hiding entries a unit cannot do now.
- **Tuning after test:** the dropdown look (Robert's side-by-side with the target, `docs/ui-target/README.md`).

## 28. Planet and map

<!-- rules:MAP -->

**Rules (MAP):** 11 ids: 5 done, 5 partial, 1 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| MAP-01 | World sizes | Five world sizes from tiny to huge. | partial | map size from setup | the five presets | must |
| MAP-02 | Land, ocean and tides | The setup picks how much land, how rough the land is and how much the seas rise. | partial | land share from the map file / generator | the three setup choices | must |
| MAP-03 | Native life setting | The setup picks how much native growth and wild life there is. | missing | - | setup choice | must |
| MAP-04 | Rain belts and heights | Rain follows belts and mountains; height and rain are generated together. | partial | generator yields | belts | later |
| MAP-05 | Rivers | Rivers run from high ground to the sea and give energy and fast moves. | partial | river tiles | rivers along edges | must |
| MAP-06 | Elder stones on the map | Elder stones are spread over the map. | done | stones (v0.27.0) | - | must |
| MAP-07 | Bonus marks on the map | Bonus marks for food, minerals and energy are spread over the map. | done | bonus tiles (v0.25.0) | - | must |
| MAP-08 | Landmark regions | A set of named regions with yield bonuses. | partial | zip mode; generated landmarks sit on ground of their kind (`Fits`, `Score` in `AC.Map.Generate`, v0.29.5) | our own regions | later |
| MAP-09 | Wrap and poles | The map wraps east to west and has poles. | done | `Wrap_X` | - | must |
| MAP-10 | Premade map | A fixed map of the world can be played instead of a random one. | done | map files (`AC.Map.File`) | - | must |
| MAP-11 | Fog of war | Each side sees only what its units and bases see now or saw before. | done | ABI 12 fog | - | must |

<!-- /rules:MAP -->

- **As in the original:** a random planet from a few setup choices (size, land share, roughness, native life), rain belts behind
  mountains, rivers from high ground, Elder stones, bonus marks and named regions spread over it, wrapping east to west; or a
  premade map.
- **Implemented:** a generated or premade map (`AC.Map`, `AC.Map.File`), bonus tiles and stones, wrap, fog of war (ABI 12).
- **Missing:** the setup choices for native life and land, our own landmark regions in clean mode, the five size presets.
- **Tuning after test:** nothing yet for this system.

## 29. Base capture and loss

<!-- rules:CAP -->

**Rules (CAP):** 10 ids: 2 done, 3 partial, 4 missing, 1 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| CAP-01 | Last defender lost | When a base's last defender falls, the base loses one size (none with a defence wall) and lies open. | done | `Raid`, Bulwark exception (v0.26.1, v0.28.6) | - | must |
| CAP-02 | Taking a base | An armed land unit that enters an open base takes it; the base loses one size and some facilities; projects stay. | partial | `Take` for small bases (v0.26.1) | any size, facility loss, repair | must |
| CAP-03 | Who can take a base | Land units take land bases; sea units or boarders take sea bases; refuelling air units cannot. | partial | land units only | sea and air rules | later |
| CAP-04 | Offworld capture relocates | When an offworld side takes a human base or the reverse, the base drops to size 1 and refugees leave as settler pods for half of the rest. | done | `Relocate` in `Change_Hands`: size 1, ceil((size-1)/2) settler pods next to the base, `Ev_Fled` (v0.29.4); no effect in play until offworld sides exist (OFW-01) | - | must |
| CAP-05 | A base at size 0 is gone | A base brought to size 0 is removed with its projects. | partial | bases below 1 are not reduced | removal | must |
| CAP-06 | Destroying a base on purpose | Razing a taken base. | excluded | - | (values: no base destruction) | - |
| CAP-07 | Units rehomed on capture | Units homed in a taken base are lost or rehomed. | done | `Rehome` (v0.26.1) | - | must |
| CAP-08 | Win a base over | A covert team can win a base over for energy. | missing | - | with COV-05 | later |
| CAP-09 | Riot revolt | A base in a long riot can leave its side for a rival with a better hold on its citizens. | missing | - | with UNR-04 | later |
| CAP-10 | Captured base's citizens upset | A taken base has extra restless citizens for a while. | missing | - | with UNR-12 | must |

<!-- /rules:CAP -->

- **As in the original:** a base whose last defender falls loses a size and lies open; an armed unit that enters takes it, with
  some facilities lost; a base at size 0 is gone. Between an offworld side and a human side a taken base drops to size 1 and the
  rest of its people leave as refugees in settler pods.
- **Implemented:** `Raid`, `Take` and `Rehome` (v0.26.1): small bases change hands; the Bulwark keeps the size (v0.28.6). The offworld
  relocation rule (v0.29.4, `Relocate`): size 1 and ceil((size - 1) / 2) settler pods for the loser on the free land next to the base,
  each supported by the loser's nearest base; dormant until offworld sides exist.
- **Missing:** taking bases of any size, the facility loss, capture unrest.
- **Tuning after test:** (v0.25.6) raids only by rovers on size 3+ bases, with a cool-down.

## 30. Hauler and convoys

<!-- rules:HAU -->

**Rules (HAU):** 9 ids: 0 done, 0 partial, 9 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| HAU-01 | Hauler unit | A slow unarmed unit with a hauling module, available after an early industry advance. | missing | - | the Hauler (own build) | must |
| HAU-02 | Haul one tile's yield | A hauler on a tile not worked by a base sends one kind of that tile yield (food, minerals or energy) to its home base every turn; the home base facilities count on it, and the early cap per tile does not apply. | missing | - | convoy order | must |
| HAU-03 | Haul cap | A base cannot ship away more than it has to spare; excess convoy stops. | missing | - | cap | must |
| HAU-04 | Melt into a build | A hauler disbanded in a friendly base adds its full cost to the current build, a great project included. | missing | - | melt order | must |
| HAU-05 | Haulers block a tile | A hauler's tile is not worked by bases; a rival can kill or take it. | missing | - | the tile rule | must |
| HAU-06 | Convoy with a sea module | A sea hauler can convoy sea tiles. | missing | - | sea hauler | later |
| HAU-07 | Machine use of haulers | The machine builds haulers to feed growth spots and to rush great projects. | missing | - | brain terms | must |
| HAU-08 | Base-to-base shipping | A hauler parked in another friendly base ships its home base's spare yield of one kind to that base each turn. | missing | - | the base-to-base order | later |
| HAU-09 | Haulers need no support | A unit with a hauling module costs its base no support; the module fits every body but the missile. | missing | - | with HAU-01 | must |

<!-- /rules:HAU -->

- **As in the original:** a slow unarmed hauler stands on a tile and ships one kind of its yield home every turn, or melts down
  in a base to add its cost to a build, a great project included.
- **Implemented:** nothing yet.
- **Missing:** the Hauler unit (our name), the convoy order, the melt order, the caps, and the brain terms that use them (own
  build, after the research cost build).
- **Tuning after test:** nothing yet: not built.

## 31. Offworld sides

<!-- rules:OFW -->

**Rules (OFW):** 7 ids: 0 done, 0 partial, 7 missing, 0 excluded.

| Id | Rule | As in the original | Status | Implemented | Missing | Priority |
|---|---|---|---|---|---|---|
| OFW-01 | Two offworld sides | Two offworld factions with their own goals for the planet can join a game. | missing | - | offworld sides | later |
| OFW-02 | Offworld rules for unrest and growth | Offworld sides have their own citizen and growth rules and no council seat. | missing | - | their rules | later |
| OFW-03 | Capture between offworld and human sides | A base taken between an offworld and a human side drops to size 1 and sends out refugee pods. | done | see CAP-04 (v0.29.4); `ac_set_offworld` marks a side | - | must |
| OFW-04 | Offworld heavy machines | They field fixed heavy machines. | missing | - | see UDS-46 | later |
| OFW-05 | Beacon win | They win by building a beacon from generators in large bases. | missing | - | see WIN-06 | later |
| OFW-06 | Energy grid | Their bases share an energy grid on special tiles. | missing | - | see ECO-14 | later |
| OFW-07 | Offworld landing later | Offworld sides may arrive later in the game. | missing | - | decide | later |

<!-- /rules:OFW -->

- **As in the original:** the expansion adds two offworld factions with their own citizen rules, fixed heavy machines, an energy
  grid and a win of their own by a beacon of generators in large bases.
- **Implemented:** the capture rule between them and human sides (CAP-04, OFW-03, v0.29.4) in the core, with a side flag the host
  sets (`ac_set_offworld`); no side carries it yet, so it has no effect in play.
- **Missing:** the offworld sides themselves and the rest of this system.
- **Tuning after test:** nothing yet: not built.

## Implementation path

Step numbers are fixed IDs. Milestones set the order. Every step is one small build that changes
something you can see in play. Each step brings:
- its native check;
- a 300-turn Auto run on three seeds in Chromium, Firefox and WebKit (one after another);
- native = wasm hashes.

Step 14 is the help for weak starts (system 2, Start and founding; done v0.28.7). It is not the system
"14. Great projects", which is built by steps 32, 38 and 39.

No hour estimates have been made for these steps yet. Each step is sized when it is picked up.

**Rules pass (2026-12-08):** the order in which the open **must** rules are built is the rules build order, R1 to R24, in
[`ROADMAP.md`](ROADMAP.md) section 0; the `rules` gate checks that each of them is named there once. New step ids for the new
systems: **45** base capture and loss (system 29; its offworld rule, CAP-04, came with R1, v0.29.4), **46** the Hauler (system 30, R3),
**47** offworld sides (system 31, M3). The steps below stay as the milestone view; where a step and an R build cover the same
rules, the R build is the plan.

### M1: feels like the original, single player, Auto plays to a win

**Done when** 300-turn Auto games reach a win screen on 3 seeds and save/load round-trips with the
state hash.

State on 2026-12-06 (v0.28.8): the done-when check passes (`m1_test`: 3 seeds end on the result window,
and a save and load of the end gives the same hash; at v0.28.7 seeds 7919 and 4242 were won and seed 1 lost).
Every game so far ended by score, none by Unification. Every M1 step is done; step 44, the calendar, was decided by Robert (one year per turn) and built in v0.28.8.

| Order | Step | Build | Visible in play |
|---|---|---|---|
| 1 | 1 | v0.26.8 F9 keeps Auto running (done) | Auto goes on behind the report dialog |
| 2 | 2 | Size limits with Dwelling Ring and High Terraces (done v0.26.9, v0.27.2) | bases stop at the limit; "needs a Dwelling Ring" note |
| 3 | 3 | Native growth bites: slow entry, defence in growth, works clear growth (done v0.27.1) | units bog down in growth; a "stuck" note |
| 4 | 11 | Idle settler pods rejoin a base or disband (done v0.27.8) | fewer wandering pods |
| 5 | 12 | Auto sends a new scout when it has none (done v0.27.8) | Auto keeps exploring |
| 6 | 13 | Turn notes and Auto events in the lower-right panel (done v0.27.9) | the empty panel fills |
| 7 | 16 | Save and load (done v0.28.0) | Save and Load buttons, autosave, a save file |
| 8 | 15 | Growth store, food use and starving (done v0.27.3) | hungry bases shrink |
| 9 | 7 | Unrest, sprawl, riots, Lantern Hall (done v0.27.4; order from units and a riot marker left) | production stops in a riot |
| 10 | 8 | Upkeep and the energy budget (done v0.27.5, v0.28.3) | energy income and upkeep shown; a Budget window |
| 11 | 9 | Unit support from the home base (done v0.27.5) | disbanded units |
| 12 | 17 | Terrain movement and zones of control (done v0.28.2) | slow rough ground; no slipping past rivals |
| 13 | 18 | Workers and Dirt Roads (done v0.28.4) | worker unit; roads; Timber Belt and Beacon Mast |
| 14 | 5 | Basic wild life: creatures wake in growth, contests, pressure on bases, glow seeds (done v0.27.7; art is a placeholder) | creatures on the map |
| 15 | 10 | Pollution and planet backlash (done v0.27.6) | blight near dirty bases; growth spreads |
| 16 | 20 | Research cost and a study panel (done v0.28.5) | cost and turns shown |
| 17 | 22 | Facilities, first wave (done v0.28.6) | new builds |
| 18 | 14 (weak starts) | Help for weak starts (done v0.28.7: a poor start site lands with extra settler pods; Auto and the AI see the same ages) | fewer stalled sides |
| 19 | 37a | Score win at the end of term, and Unification by capture (done v0.28.1) | a win screen |
| 20 | 44 | Calendar: one year per turn (Robert's choice, done v0.28.8) | year = turn |

### M2: depth (does not start without Robert's go)

- Step 4: growth advances.
- Step 6: spires and peak season.
- Step 19: Seed Growth by workers (Timber Belt, Beacon Mast and Burn Back came in v0.28.4).
- Step 21: research tree, first wave.
- Step 23: specialists, Flourishing (the mood budget came in v0.28.3).
- Step 24: social settings.
- Step 25: taming and breeding.
- Step 26: morale levels.
- Step 27: rounds, wear and repair.
- Step 28: unit design.
- Step 29: ranged support and the spitter.
- Step 30: diplomacy, trust record, territory.
- Step 31: trade and commerce.
- Step 32: great projects, first wave.
- The rest of step 37: council mandate and buy-out win.

### M3: breadth (does not start without Robert's go)

- Step 33: planet events, full set.
- Step 34: supply pods and Elder stone visits.
- Step 35: landmark regions in clean mode.
- Step 36: council and votes.
- Step 38: full tree, facilities and projects.
- Step 39: the final project win.
- Step 40: difficulty in full.
- Step 41: sea.
- Step 42: air.
- Step 43: covert teams.

## Open for Robert

Each item has a default that holds until Robert decides:
- **Numbers:** baseline numbers in the public doc, or kept in a private baseline? (Default: private.)
- **M1 scope:** the scope and order above. (Default: as listed.)
- **Calendar:** one year per turn (Robert, 2026-12-06; done v0.28.8).
- **Growth and sight:** does growth hide units? (Default: no.)
- **Small bases:** can wild life empty a size-1 base? (Default: no.)

Rules the sources do not settle (rules pass, 2026-12-08). Each has a default that holds until a black-box run of the original
or Robert decides:
- **Landing party (STA-01):** how many settler pods, scouts and workers each side lands with. (Default: what we have, a pod and a
  scout, plus the weak-start help; a black-box run at two levels.)
- **Offworld capture (CAP-04):** whether half of the rest flee and half are lost, and how an odd number rounds. (Default: size 1
  and ceil((size - 1) / 2) settler pods for the side that lost the base.) Until offworld sides exist the rule has no effect in play.
- **Starving at size 1 (GRW-03):** whether a starving size-1 base is lost. (Default: no, it stays at size 1.)
- **Short move into rough ground (MOV-05):** whether a unit with less than a full move always enters or gets a chance. (Default:
  ours, it always enters a tile that is not growth.)
- **Food support of settler pods and workers (UPK-07):** whether they cost food as well as production. (Default: production only.)
- **Bred beasts' support (WLD-15):** whether they need no support only on growth. (Default: only on growth.)
- **Blight tiles (ECL-06):** whether pollution leaves a lasting tile mark or only blooms growth. (Default: ours, a blight mark
  that workers and bases clear.)
- **Cheaper advances known to others (RES-09):** the sources disagree; the cost steps we have do not include it. (Default: no.)
- **Points carried over (RES-12):** whether study points carry to a new target. (Default: yes.)
- **Score by level (DIF-12):** whether the level scales the score. (Default: no.)
- **Offworld arrival (OFW-07):** whether offworld sides land at the start or later. (Default: at the start, when chosen.)
- **Units of a taken base (CAP-07):** whether they are lost or rehomed. (Default: ours, rehomed.)
