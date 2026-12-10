# Colony4X glossary

One word per idea (D-034). A new term goes here first; do not use a synonym for a listed term in code, data, UI text or docs.
All names are Colony4X's own. Columns: term, meaning, identifier in code (Ada `ac/src`), data (rules and faction files, F9 report) or UI (`ac/web/template.html`).

## Game terms

| Term | Meaning | Identifier |
| --- | --- | --- |
| side | one player on the map, human or machine; numbered by slot | `slot` (0 .. 6) in `AC.Game`; UI "side" |
| player's side | the side the human plays (slot 0) | `AC.API.Player_Slot` / UI |
| machine side | a side the computer plays, with the same brain as Auto | `AC.Game` AI turn, `Ev_AI_Turn` |
| turn | one round in which every side acts; one year on the calendar | `Turn_Number`, `Act_End_Turn` |
| term | the length of a game; it ends with a winner or at its last year | `Err_Game_Over`, `ac_term_set`, `End_Term` |
| base | a settlement a side founds and grows | base fields, `Act_Found`, `Ev_Founded` |
| base name | a name from the side's own list, given at founding | `#BASES` (`Part_Bases`), base field "name index" |
| size | a base's citizen count | base field size, `Ev_Grew`, `Ev_Starved` |
| size limit | the size a base stops growing at (7 without facilities) | `Ev_Capped` |
| citizen | one unit of a base's size; works a tile or is a specialist | base fields |
| specialist | a citizen taken off the tiles | `Act_Specialists` |
| restless citizen | an unhappy citizen; too many make a base riot | `Ev_Riot`, `B_Calm` |
| riot | a base with too many restless citizens; it produces little | `Ev_Riot`, `Ev_Calm` |
| unit | a piece on the map belonging to a side and a home base | unit fields, `Unit_Kind` |
| settler pod | the unit that founds a base or joins one | `Kind_Pod`, `Act_Found`, `Ev_Pod_Join` |
| sea pod | a settler pod on a sea hull: moves 2 a turn on open sea (sea tiles without native growth) and into its side's bases, founds a sea base; built by a coastal base of a side that knows Float Craft (v0.29.6) | `Kind_Sea_Pod` (15), `Sea_Pod_Turn`, `Sea_Plan`, `B_Sea_Pod` |
| sea base | a base on a sea tile; it builds no land units; its sea pods are priced by the side's sea bases only | `Sea_Base`, `B_Sea`, `Sea_Pod_Price` |
| Float Craft | advance 12 (needs Tide Reading and Light Frames): coastal bases build sea pods; a faction whose rules start it with the sea hull's advance, or make it a sea people, knows it from the start | `Adv_Hull`, `ac_sea_lore`, `Grant_Advance` |
| sea scout | a scout on a sea hull, the start unit of a sea people: armed like a scout, 2 moves a turn, on open sea and its side's bases only; not buildable yet (v0.30.2) | `Kind_Sea_Scout` (16), `Sea_Hull`, `Explore_Dir` |
| sea start | a sea people (the faction file's aquatic rule) starts on the water: its pods are sea pods and its scout a sea scout, all on one sea site off the polar rows with open sea round it, land within three steps and as far from the other sides as the map allows; its first base is a sea base (v0.30.2) | `Sea_Start`, `Sea_Site_Ok`, `Sea_Gap`, `ac_sea_start` |
| start room | a landing site off the polar rows (3 at either edge) with 12 land tiles within two steps on land of 36 tiles or more | `Roomy`, `Pole_Keep`, `Start_Near`, `Start_Mass` |
| scout | the first armed unit, one move | `Kind_Scout` |
| rover | a fast armed scout, two moves (after advance 4) | `Kind_Rover` |
| worker | an unarmed unit that does tile jobs | `Kind_Worker`, `Act_Work` |
| tile job | a worker's task on its tile: road, plot, stone cut, clearing, Timber Belt, Beacon Mast | `T_Road`, `T_Field`, `T_Mine`, `T_Clear`, `T_Timber`, `T_Mast` |
| stand down | a worker with no job left is disbanded | `Ev_Stood` |
| worker walk | the breadth-first path (up to 16 steps, round beasts and armed foes) a worker plans to a job | `Walk_From`, `Worker_Reach`, `Worker_Foe_Keep` |
| worker keep | the workers a side keeps without standing down: one per four bases, rounded up | `Workers_Keep`, `Worker_Keep_Per` |
| worker target | the workers a machine side builds towards: one per full four bases | `Workers_Target` |
| field works | a base project that improves one tile it works | `Kind_Works` |
| facility | a building a base builds once and keeps | `Fac_*`, `Build_Kind` |
| Greenhouse | +2 food in its base | `Fac_Greenhouse` |
| Study Hall | +2 study in its base | `Fac_Study_Hall` |
| Dwelling Ring | raises the size limit by 7 | `Fac_Ring` |
| High Terraces | lifts the size limit in a base with a Dwelling Ring | `Fac_Terraces` |
| Lantern Hall | calms two restless citizens in its base | `Fac_Hall` |
| Filter Marsh | the clean-up facility against blight | `Fac_Marsh` |
| Trade Exchange | more coin energy in its base | `Fac_Exchange` |
| Forge | more production in its base | `Fac_Forge` |
| Bulwark | stronger defenders; a raid or a beast costs no size | `Fac_Bulwark`, `Ev_Walled` |
| Drill Yard | armed units built there start as veterans | `Fac_Drill` |
| build | what a base produces next (unit, facility or field works) | `Act_Build`, `Ev_Built` |
| buy | spend energy to finish a base's current build | `Act_Buy` |
| upkeep | the energy bill a side pays each turn for its facilities and units | `Ev_Sold`, `Ev_Disband` |
| energy | the side's income, split into coin, mood and study | `Act_Budget` |
| budget | the split of energy into coin %, mood % and study (the rest), in steps of 10 | `Act_Budget`, `Err_Budget` |
| advance | a research step; unlocks units and facilities | `Act_Research`, `Ev_Learned`, `Adv_*` |
| research complete | the moment a side learns an advance | `Ev_Learned` |
| blight | pollution on a tile; lowers yields until cleared | `Ev_Pollution`, `Act_Cleanse`, `Ev_Cleansed` |
| backlash | native growth spreading around a base after much blight | `Ev_Backlash` |
| native growth | wild growth on tiles; units can bog down in it | `Err_Bogged`, `Ev_Bogged`, `Ev_Cleared` |
| beast | a wild creature that wakes from native growth | `Ev_Wild`, `Ev_Beast_*`, `Err_Beast` |
| glow seeds | the energy paid for driving a beast off | `Ev_Beast_Lost` |
| Elder stone | a tile with fixed yields that a base cannot stand on; a visit is planned to give morale and repair (POD-04) | `Err_Stone`, UI "Elder stone" |
| ruins | a tile with a one-time find | `Ev_Ruins`, `Ruin_*` |
| zone of control | no step from a tile next to a rival unit to another such tile | `Err_Zone`, `ac_in_zone` |
| truce | the first 10 turns after two sides meet, without fights | `Ev_Met` |
| fight / raid / taken | a unit attacks a unit / an undefended base / a base changes side | `Ev_Fight`, `Ev_Raid`, `Ev_Taken` |
| planet event | a random event at a base | `Ev_Planet`, `Pl_*` |
| fog of war | each side knows only what its units and bases see now or saw before | ABI 12 fog exports |
| weak-start help | extra settler pods for a side with a poor landing | `Ev_Helped` |

## Rules pass terms (2026-12-08)

Terms the rule tables of `docs/DESIGN-TARGET.md` use. "Planned" means not built yet; the identifier comes with the build.

| Term | Meaning | Identifier |
| --- | --- | --- |
| rule id | a fixed id of one rule, three letters of its area and two characters (e.g. `GRW-05`) | `docs/rules-ids.txt`, gate `rules` (`tools/check_rules.sh`) |
| rules build order | the order the open must rules are built in, R1 to R24 | `docs/ROADMAP.md` section 0, `<!-- build-order -->` |
| must / later / excluded | rule priority: needed to play like the original / breadth for later / left out by our values | DESIGN-TARGET Priority and Status columns |
| content citizen | a citizen who is neither restless nor inspired | `Content_Citizens` |
| inspired citizen | a citizen who offsets a restless one; Flourishing needs many | `Inspired_Of` |
| Flourishing | a base with no restless and many inspired citizens gets more economy and growth (planned, UNR-11) | planned |
| sprawl limit | how many bases a side runs before each further base adds restless citizens | `Sprawl_Limit` |
| mood spending | the mood share of energy calming and inspiring citizens | `Mood_Calm_Of` |
| order unit | an armed unit at home that keeps order (planned, UNR-06) | `Police_At` |
| social settings | a side's choices in four rows: Rule, Trade, Ethos, Horizon (planned, SOC) | planned |
| rating | one of the values the settings move: economy, efficiency, support, order, growth, Harmony, industry, research, morale, covert, spirit | `Set_Study_Rating`, `Set_Support_Rating`, `Set_Planet_Rating` |
| Harmony | the rating for living with the planet: pollution, beasts, taming | `Planet_Rating` |
| spirit rating | the rating that adds or removes content citizens (planned, UNR-13) | planned |
| brood level | a beast's level, 0 to 6; each makes it stronger | beast field level |
| spitter, growth spire, sea beast, flyer | the wild life kinds besides the land beast: ranged, fixed spawner, at sea, in the air (WLD) | planned except sea beasts |
| peak season | a recurring long season of stronger wild life and doubled pollution (planned, WLD-13) | planned |
| great project | a build that exists once in the world, with a side-wide effect (planned, PRJ) | planned |
| final project | the great project that wins the game (planned, PRJ-33) | planned |
| Unification | the win by holding every base | `Victory_Check` |
| mandate win / buy-out win | the council win / the win by buying every rival base (planned, WIN-03, WIN-04) | planned |
| council | the vote of all sides in contact (planned, CNC) | planned |
| treaty / pact | the diplomatic states after truce: no attacks and trade / shared bases, sight and zones (planned, DIP) | planned |
| trust record | how well a side keeps its word; colours all talks (planned, DIP-07) | planned |
| territory | the land nearer a side's bases than anyone else's, up to a distance (planned, DIP-10) | planned |
| Hauler | the slow unarmed unit that ships a tile's yield home or melts into a build (planned, HAU) | planned |
| convoy | the Hauler's order to ship one yield each turn | planned |
| covert team | the unarmed unit that acts on rival bases and units (planned, COV) | planned |
| offworld side | one of the two factions from off the planet (planned, OFW) | planned |
| landmark | a named natural feature of the map (crater, volcano, jungle, ...) on a few tiles, with its label on its first tile; a generated one sits on ground of its kind, at least 4 tiles from the next | `Mk_*`, `Tile.Landmarks`, `F_Landmark`, `Place` in `AC.Map`; UI map labels |
| refugee pods | settler pods that leave a base taken between an offworld and a human side: size 1 stays, ceil((size-1)/2) pods appear next to the base (CAP-04; dormant until offworld sides exist) | `Relocate` in `Change_Hands`, `Ev_Fled`, `ac_set_offworld`, `ac_offworld` |
| capital | the base with the headquarters; waste grows with distance from it (planned, FAC-01, ECO-02) | planned |
| Nursery | the facility that raises its base's growth rating (planned, FAC-02) | planned |
| map seed | the seed of the map's land (shapes, rivers, creature nests) | `AC.Map` seed, setup field "map seed", F9 `seeds` |
| start seed | the seed of the start places only; empty = same as the behaviour seed | `Start_Seed_Of`, `Set_Start_Seed`, `ac_set_start_seed`, `ac_start_seed`, F9 `seeds` |
| behaviour seed | the seed of the game's dice and the machines' choices (what `Seed_Of` returns) | `G.Seed`, `Seed_Of`, F9 `seeds` |
| Replay this report | the Game menu entry that loads an F9 report file and starts a game from its three seeds and setup | `replayReport` (page), menu id `game.replayrep` |
| legacy save | a save written by v0.29.3 (the state without the start seed and offworld mask); it still loads, the new fields take their defaults | `Legacy_Tail_Bytes`, `Set_Legacy_Tail`, `Is_Legacy` in `AC.Save` |

## Player tools and page

| Term | Meaning | Identifier |
| --- | --- | --- |
| Auto | the machine plays the player's side for one turn, with the same brain as a machine side | `Act_Auto_Side`, UI "Auto" |
| Pick for me | the brain chooses a base's build or the next advance | `Act_Build` / `Act_Research` with -1 |
| brain | the one chooser: every option gets a fitness, the best wins | `ac-game-brain.adb` |
| fitness | a number the brain gives each option | `ac-game-brain.adb` |
| End turn auto | the page ends the turn by itself when no unit has moves | UI `autoend_*` |
| F9 report | the debug report the page saves on F9 (`poncelet-report` v1) | `custom.col_feedback` |
| Debug button | opens the debug view of the page | UI `debug` |
| console | the message list on the map screen | `docs/AC-DESIGN.md` section 8 |
| Continue / Autosave | load the last save / the save the page writes each turn | `ac_save`, `ac_load` |
| player data zip | the player's own data files, loaded in the browser, never committed | `docs/AC-DESIGN.md` section 4 |
| UI target | a reference screen the UI should match; see `docs/ui-target/README.md` | `docs/ui-target/` |
| menu strip | the nine headings the console's Menu button opens | `#menuStrip`, `MENU_HEADS` |
| dropdown | one heading's list of entries, with their shortcuts | `#menuDrop`, `MENU_ROWS` |
| Not in yet | a menu entry shown but greyed: the feature is not built | `menu_soon`, `MENU_WORDS.soon`; F9 `custom.menus.not_in_yet` |

## Code modules (`ac/src`)

| Module | Role |
| --- | --- |
| `AC` (`ac.ads`) | shared constants: ABI version, result codes, action codes, event kinds, unit and facility kinds |
| `AC.API` | the wasm exports the page calls (`ac_*`) |
| `AC.Game` | game state and the one entry point `Act` |
| `AC.Game.Brain` (`ac-game-brain.adb`) | the machine brain (fitness per option) |
| `AC.Map`, `AC.Map.File` | the planet map and map files |
| `AC.Rules`, `AC.Rules.Builtin` | rule tables (numbers only) and the built-in rule set |
| `AC.Faction_File`, `AC.Faction_File.Builtin` | side definitions and their base name lists |
| `AC.Setup` | the start flow (rules options, sides, name) |
| `AC.Intro` | the intro splash |
| `AC.Save` | save and load |
| `AC.Random` | the seeded random generator |
| `AC.Hash` | hashes for native vs wasm checks |
| `ac/tests/ac_check.adb` | the check program (`ac_check <suite>`) run by `run-tests.sh` |
| go-to order | one unit's walk to a far land tile, a step each turn, ended by arrival, a near rival or no way (MOV-09) | `Goto_Plan`, `ac_goto`, page `orderGoto` |
| sentry | a unit that is not waited for and wakes when a rival comes next to it (MOV-11); the hold flag | page `unitHold`, `sentryTick` |
| units waiting | the count of your units with a move left, no sentry and no go-to order | page `waitingUnits` |
| base overview | the F4 window: your bases in one sortable table, a click shows a base on the map | page `openOverview`, `overviewRows` |
| standing line | the console line "Rank a of b · c years left", from the standings and the core term | page `rankReport` |
