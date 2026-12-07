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
| scout | the first armed unit, one move | `Kind_Scout` |
| rover | a fast armed scout, two moves (after advance 4) | `Kind_Rover` |
| worker | an unarmed unit that does tile jobs | `Kind_Worker`, `Act_Work` |
| tile job | a worker's task on its tile: road, plot, stone cut, clearing, Timber Belt, Beacon Mast | `T_Road`, `T_Field`, `T_Mine`, `T_Clear`, `T_Timber`, `T_Mast` |
| stand down | a worker with no job left is disbanded | `Ev_Stood` |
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
| standing stone | a tile a base cannot stand on | `Err_Stone` |
| ruins | a tile with a one-time find | `Ev_Ruins`, `Ruin_*` |
| zone of control | no step from a tile next to a rival unit to another such tile | `Err_Zone`, `ac_in_zone` |
| truce | the first 10 turns after two sides meet, without fights | `Ev_Met` |
| fight / raid / taken | a unit attacks a unit / an undefended base / a base changes side | `Ev_Fight`, `Ev_Raid`, `Ev_Taken` |
| planet event | a random event at a base | `Ev_Planet`, `Pl_*` |
| fog of war | each side knows only what its units and bases see now or saw before | ABI 12 fog exports |
| weak-start help | extra settler pods for a side with a poor landing | `Ev_Helped` |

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
