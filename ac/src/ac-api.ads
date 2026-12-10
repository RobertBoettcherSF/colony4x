--  Integer-only host interface (D-004). The only package with exports.
--  build.sh collects every External_Name below into the wasm-ld export
--  list. Strings never cross; the host maps codes to words.

with AC.Faction_File;
with AC.Game;
with AC.Intro;
with AC.Map;
with AC.Map.File;
with AC.Rules;
with AC.Save;
with AC.Setup;

package AC.API is

   The_Game  : AC.Game.State;
   The_Rules : AC.Rules.Rule_Set;
   The_Map   : AC.Map.Map_State;
   The_Flow  : AC.Setup.Flow;
   The_Faction : AC.Faction_File.File_Info;
   The_Intro_State : AC.Intro.Lorenz := AC.Intro.Start;
   The_Intro_Steps : Natural := 0;

   --  The host writes a file's bytes here, then calls ac_rules_parse.
   --  Exported under a name build.sh does not list, so the compiler keeps
   --  every read of it.
   Text : AC.Rules.Byte_Array (0 .. AC.Rules.Max_Text - 1)
   with Export, Convention => Ada, External_Name => "colony_ac_text";

   --  v0.28.0 save and load (ABI 12, additive). ac_save writes the whole game (state, map, rules, faction file, start flow, lineup;
   --  see AC.Save) into the buffer at ac_save_buffer and returns its length in bytes; the host copies the bytes out. To load, the host
   --  copies a blob into the buffer and calls ac_save_check (a result code, nothing changed) or ac_load (the same code; 0 means the
   --  game is now the saved one; any other code left the game as it was). Codes: 20 too short, 21 not a save, 22 another format
   --  version, 23 another layout, 24 changed bytes, 25 not a valid game. Exported under a name build.sh does not list.
   Save_Blob : AC.Rules.Byte_Array (0 .. AC.Save.Capacity - 1)
   with Export, Convention => Ada, External_Name => "colony_ac_save";

   function Ready return Integer
   with Export, Convention => C, External_Name => "ac_ready";
   function ABI return Integer
   with Export, Convention => C, External_Name => "ac_abi_version";

   function New_Game (Seed : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_new";
   --  A new game with its game rule options (item 5); ac_new uses the
   --  standard options. Err_Bad_Argument if the bits are out of range.
   function Start_Game (Seed, Rules : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_start";
   function Game_Rules return Integer
   with Export, Convention => C, External_Name => "ac_game_rules";
   function Act (Code, A, B, C : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_act";

   function Turn return Integer
   with Export, Convention => C, External_Name => "ac_turn";
   function Seed return Integer
   with Export, Convention => C, External_Name => "ac_seed";
   function Rng_State return U32
   with Export, Convention => C, External_Name => "ac_rng_state";
   function Hash return U32
   with Export, Convention => C, External_Name => "ac_hash";

   function Log_Count return Integer
   with Export, Convention => C, External_Name => "ac_log_count";
   function Log (I, Field : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_log";

   function Event_Count return Integer
   with Export, Convention => C, External_Name => "ac_event_count";
   function Event (I, Field : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_event";
   function Events_Dropped return Integer
   with Export, Convention => C, External_Name => "ac_events_dropped";
   procedure Events_Clear
   with Export, Convention => C, External_Name => "ac_events_clear";

   --  Self-checks against the game.js oracle. They use their own local
   --  generator and never touch The_Game.
   Check_Capacity : constant := 10_000;
   function Check_Rng_Fill (Seed, Count, N : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_check_rng_fill";
   function Check_Value (I : Integer) return U32
   with Export, Convention => C, External_Name => "ac_check_value";
   function Check_Colony_Hash (Rs : Integer) return U32
   with Export, Convention => C, External_Name => "ac_check_colony_hash";

   --  Rule tables (item 2). Sections are numbered from 1 (see
   --  AC.Rules.Section_Id); rows, columns and warnings from 0. Bad
   --  arguments return 0.
   function Text_Buffer return U32
   with Export, Convention => C, External_Name => "ac_text_buffer";
   function Text_Capacity return Integer
   with Export, Convention => C, External_Name => "ac_text_capacity";
   --  Parse the first Len bytes of Text. Returns the warning count, or
   --  -1 if Len is negative.
   function Rules_Parse (Len : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_rules_parse";
   function Rules_Builtin return Integer
   with Export, Convention => C, External_Name => "ac_rules_builtin";
   function Rules_Source return Integer
   with Export, Convention => C, External_Name => "ac_rules_source";
   function Rules_Hash return U32
   with Export, Convention => C, External_Name => "ac_rules_hash";
   function Rules_Sections return Integer
   with Export, Convention => C, External_Name => "ac_rules_sections";
   function Rules_Section_Hash (Sec : Integer) return U32
   with Export, Convention => C, External_Name => "ac_rules_section_hash";
   function Rules_Rows (Sec : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_rules_rows";
   function Rules_Cols (Sec : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_rules_cols";
   function Rules_Declared (Sec : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_rules_declared";
   function Rules_Value (Sec, Row, Col : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_rules_value";
   function Rules_Line (Sec, Row : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_rules_line";
   function Rules_Name_Off (Sec, Row : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_rules_name_off";
   function Rules_Name_Len (Sec, Row : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_rules_name_len";
   --  Column metadata: kind (AC.Rules.Col_Kind'Pos) and range.
   function Rules_Col_Kind (Sec, Col : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_rules_col_kind";
   function Rules_Col_Lo (Sec, Col : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_rules_col_lo";
   function Rules_Col_Hi (Sec, Col : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_rules_col_hi";
   function Rules_Warn_Count return Integer
   with Export, Convention => C, External_Name => "ac_rules_warn_count";
   --  Field 0 line, 1 code, 2 section, 3 field.
   function Rules_Warn (I, Field : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_rules_warn";
   function Rules_Warn_Dropped return Integer
   with Export, Convention => C, External_Name => "ac_rules_warn_dropped";

   --  The map (item 3). ac_map_new generates from the loaded rules (the
   --  built-in numbers if none are loaded). Tiles are numbered from 0.
   function Map_New (Seed, Size, Ocean, Erosion, Life, Clouds : Integer)
     return Integer
   with Export, Convention => C, External_Name => "ac_map_new";
   function Map_Width return Integer
   with Export, Convention => C, External_Name => "ac_map_width";
   function Map_Rows return Integer
   with Export, Convention => C, External_Name => "ac_map_rows";
   function Map_Tiles return Integer
   with Export, Convention => C, External_Name => "ac_map_tiles";
   function Map_Seed return Integer
   with Export, Convention => C, External_Name => "ac_map_seed";
   function Map_Size return Integer
   with Export, Convention => C, External_Name => "ac_map_size";
   function Map_Hash return U32
   with Export, Convention => C, External_Name => "ac_map_hash";
   --  Field 0 x, 1 y, 2 elevation (m), 3 level, 4 rain, 5 rock,
   --  6 features, 7 improvements, 8 under, 9 owner, 10 landmarks,
   --  11 region.
   function Map_Tile (I, Field : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_map_tile";
   function Map_Index (X, Y : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_map_index";
   function Map_Yield (I, K : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_map_yield";
   function Map_Count (Class : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_map_count";
   function Map_Classes return Integer
   with Export, Convention => C, External_Name => "ac_map_classes";

   --  Map files (item 3b). The host copies a .MP file into the map file
   --  buffer and calls ac_map_load with its length.
   Map_File : AC.Rules.Byte_Array (0 .. AC.Map.File.Max_File - 1)
   with Export, Convention => Ada, External_Name => "colony_ac_map_file";
   function Map_File_Buffer return U32
   with Export, Convention => C, External_Name => "ac_map_file_buffer";
   function Map_File_Capacity return Integer
   with Export, Convention => C, External_Name => "ac_map_file_capacity";
   function Map_Load (Len : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_map_load";
   function Map_Source return Integer
   with Export, Convention => C, External_Name => "ac_map_source";
   --  Named places: field 0 x, 1 y, 2 kind, 3 name offset, 4 name length.
   function Map_Labels return Integer
   with Export, Convention => C, External_Name => "ac_map_labels";
   function Map_Label (I, Field : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_map_label";
   --  Warnings: field 0 code, 1 position, 2 value.
   function Map_Warn_Count return Integer
   with Export, Convention => C, External_Name => "ac_map_warn_count";
   function Map_Warn (I, Field : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_map_warn";
   function Map_Warn_Dropped return Integer
   with Export, Convention => C, External_Name => "ac_map_warn_dropped";

   --  The start flow (item 4): screens, open items, the setup they fill
   --  in, and the colony year. Caps is AC.Setup.Caps (planet maps and
   --  rules file the host has). Bad arguments return -1 (or R_Bad).
   function Flow_Reset (Keep : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_flow_reset";
   function Flow_Screen return Integer
   with Export, Convention => C, External_Name => "ac_flow_screen";
   function Flow_Items return Integer
   with Export, Convention => C, External_Name => "ac_flow_items";
   function Flow_Open (Caps, I : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_flow_open";
   function Flow_Default (Caps : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_flow_default";
   function Flow_Choose (Caps, I : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_flow_choose";
   function Flow_Back return Integer
   with Export, Convention => C, External_Name => "ac_flow_back";
   function Flow_Quick return Integer
   with Export, Convention => C, External_Name => "ac_flow_quick";
   function Setup_Get (Fld : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_setup_get";
   function Setup_Set (Fld, V : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_setup_set";
   function Setup_Valid (Caps : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_setup_valid";
   function Setup_Hash return U32
   with Export, Convention => C, External_Name => "ac_setup_hash";
   function Year return Integer
   with Export, Convention => C, External_Name => "ac_year";
   function Retire_Year return Integer
   with Export, Convention => C, External_Name => "ac_retire_year";

   --  v0.28.1 victory and end of term (ABI 12, additive). ac_term_set (year, 1 .. 1000) sets the game's retire year (the page passes the
   --  setup's); ac_over is 1 once the term has ended. ac_end (field): 0 why (1 conquest, 2 term, 3 no side left), 1 winning slot (-1 none),
   --  2 the turn it ended, 3 the game's retire year, 4 whether the Conquest rule option is on. ac_score (slot, field): 0 total, 1 citizens,
   --  2 advances, 3 projects, 4 commerce, 5 win bonus, 6 bases, 7 still in play (see AC.Game.Score); -1 for a slot that is not a side.
   --  After the end ac_act refuses everything with result 16. v0.28.8: a colony year is one turn (ac_year = turn), the retire years are 300 and
   --  240, and a term of N years ends on turn N.
   function Term_Set (Years : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_term_set";
   function Term_Year return Integer
   with Export, Convention => C, External_Name => "ac_term_year";
   function Is_Over return Integer
   with Export, Convention => C, External_Name => "ac_over";
   function End_Info (Field : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_end";
   function Score_Of (Slot, Field : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_score";

   --  v0.28.2 terrain movement and zones of control (ABI 12, additive). ac_terrain (x, y): the land tile's bits (1 rocky land or forest, 2 river,
   --  4 road: laid by workers since v0.28.4), -1 for anything that is not land. ac_step_cost (unit id, x, y): the cost in steps of the unit's step
   --  onto that neighbouring tile (3 flat, 6 rough, 1 along a river or road, 9 native growth), -1 when it is no plain step, -2 when a zone of
   --  control holds the unit (ac_act then answers 17). ac_in_zone (unit id): 1 when a rival unit or land beast is on or next to the unit's tile.
   --  ac_zone_stops: steps the AI tried that a zone refused (stays 0).
   function Terrain_Bits (X, Y : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_terrain";
   function Step_Cost_Of (Id, X, Y : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_step_cost";
   function In_Zone_Of (Id : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_in_zone";
   function Zone_Stop_Count return Integer
   with Export, Convention => C, External_Name => "ac_zone_stops";

   --  v0.30.1 go-to (ABI 12, additive). ac_goto (unit id, x, y, field): the safe walk of that unit to the land tile (x, y) (see AC.Game.Goto_Plan;
   --  it changes nothing, the page then sends ordinary ac_act moves). Field 0: the walk's steps (0 on the tile, -1 none), 1: the first step's x,
   --  2: its y (the unit's own tile when there is nothing to step; -1 for none).
   function Goto_Of (Id, X, Y, Field : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_goto";

   --  v0.28.4 workers (ABI 12, additive). Unit kind 10 is the worker (built after Soil Lore). ac_act 11 (unit id, job, 0) sets its tile job
   --  where it stands (1 road, 2 field, 3 mine, 4 clear growth, 5 timber belt, 6 beacon mast; 0 stops it; answers 19 when it cannot do that
   --  job there). ac_work_ok (unit id, job): 1 when it could start that job now. ac_work_turns (job): the turns the job takes alone (a group
   --  of workers on one tile and job add one turn each). Terrain bits 8 (timber belt) and 16 (beacon mast) join 1, 2 and 4 (road).
   function Work_Ok_Of (Id, Job : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_work_ok";
   function Work_Turns_Of (Job : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_work_turns";

   --  First turn (item 10): Land places a Settler Pod and a Scout on land
   --  for each faction already written with Land_Set. Player is the slot
   --  that may move and found; Count is the number of factions (2 .. 8).
   function Land_Set (Slot, Kind : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_land_set";
   function Land (Player, Count : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_land";
   function Landed return Integer
   with Export, Convention => C, External_Name => "ac_landed";
   function Faction_Count return Integer
   with Export, Convention => C, External_Name => "ac_faction_count";
   function Player_Slot return Integer
   with Export, Convention => C, External_Name => "ac_player_slot";
   function Faction_Kind (Slot : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_faction_kind";
   --  v0.27.2 size-limit trait: the citizens a slot's bases hold less than the usual limit (0 .. 6). Landing sets it
   --  from the built-in table; in zip mode the host sets it from the faction file's base-size rule (0 when it has none).
   function Size_Cut (Slot : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_size_cut";
   function Size_Cut_Set (Slot, Value : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_size_cut_set";
   --  v0.27.4 unrest: the level (0 easiest .. 5 hardest; 2 when never set) sets the content citizens of a base (6 - level, at
   --  least 1); the host passes the game setup's level. The sprawl limit is how many bases a side runs before every base gets
   --  restless citizens. A slot's unrest traits (which: 0 one more restless per N citizens, 1 one more inspired per N, 2 restless
   --  ones calmed in every base) are set from the faction's rules at landing; in zip mode the host sets them from the file.
   function Difficulty return Integer
   with Export, Convention => C, External_Name => "ac_difficulty";
   function Difficulty_Set (Level : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_difficulty_set";
   function Content_Citizens return Integer
   with Export, Convention => C, External_Name => "ac_content_citizens";
   function Sprawl_Limit return Integer
   with Export, Convention => C, External_Name => "ac_sprawl_limit";
   function Sprawl_Excess (Slot : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_sprawl_excess";
   function Unrest_Trait (Slot, Which : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_unrest_trait";
   function Unrest_Trait_Set (Slot, Which, Value : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_unrest_trait_set";
   --  v0.27.5 unit support: a slot's support rating (-4 .. 3): how many units each of its bases supports for free, and what the rest
   --  cost. Landing sets it from the built-in table; the host sets it from a faction file's social rules. Stock field 4 is the
   --  upkeep of the side's facilities, base fields 27 .. 30 the units it supports, its free count, their cost and its upkeep, unit
   --  field 11 the base that supports it, war fields 17 and 18 the facilities sold and the units disbanded.
   function Support (Slot : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_support";
   function Support_Set (Slot, Value : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_support_set";
   function Stock (Slot, Fld : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_stock";
   --  v0.29.1 machine brain (ABI 12, additive): ac_brain (what, a, b) reads the shared chooser: 0 the base a's best build, 1 the side a's best
   --  advance (-1 none), 2 the fitness of build kind b at base a, 3 the fitness of advance b for side a (the lowest integer: not allowed);
   --  anything else, or a number out of range, gives -1.
   function Brain (What, A, B : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_brain";
   --  v0.28.3 energy budget (ABI 12, additive). Act code 10 (A coin %, B mood %, study the rest) sets the player's split; result 18 refuses a
   --  split that is not in steps of 10, has a share above the cap or sums past 100. Stock fields 5 .. 8 are the coin, mood and study
   --  shares in per cent and the cap on any one; base fields 33 .. 38 the base's pool, coin, mood and study energy and the citizens its
   --  mood energy calmed and inspired. ac_budget_cap_set (slot, cap) sets a side's cap (40 .. 100, rounded down to 10; the host reads it
   --  from a faction's economy setting) and fits the split to it.
   --  v0.28.6 the first wave of facilities (ABI 12, additive): build kinds 11 Trade Exchange (needs Signal Craft), 12 Forge (Foundry Work),
   --  13 Bulwark (Light Frames), 14 Drill Yard (Grid Logic); facility bits 64, 128, 256, 512 in base field 16; base field 39 the energy a turn
   --  the Exchange adds, 40 the production a turn the Forge adds; event 38 (a = base id, b = 0 raid, 1 beast) a Bulwark kept a base's size.
   --  v0.28.7 help for a weak start (ABI 12, additive): landing rates each side's start site (stock field 13: the best 8 tile values within 2 steps
   --  plus the free land within 6); a site under two thirds of the best one lands with 1 extra settler pod, under 55 per cent with 2 (stock field 14 is
   --  0, 1 or 2); event 39 (a = side, b = 1 or 2) tells it; Land now makes 2 .. 4 x Count units. Auto and the AI see the same unit ages.
   function Budget_Cap_Set (Slot, Value : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_budget_cap_set";
   --  v0.27.6 pollution: a slot's planet rating (-3 .. 3, from the faction's social rules; the higher the less pollution), 1 if the
   --  map tile is blighted (-1 off the map), the planet's anger (backlashes of all sides) and the wild life it owes (it wakes beasts, see Wild). Base fields 31 and 32 are the base's pollution chance in per cent and the blighted tiles around it, war fields 19 ..
   --  22 the pollution hits, backlashes, tiles cleansed and growth tiles spread.
   function Planet (Slot : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_planet";
   function Planet_Set (Slot, Value : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_planet_set";
   function Blight (Tile : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_blight";
   --  1 if native growth is on the tile now (the map's, or spread by a backlash, minus what field works cleared), -1 off the map
   function Growth (Tile : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_growth";
   function Anger return Integer
   with Export, Convention => C, External_Name => "ac_anger";
   function Beasts_Due return Integer
   with Export, Convention => C, External_Name => "ac_beasts_due";
   --  v0.27.7 wild life: the beasts' slots in use (a slot may hold a dead beast), beast I (1-based) field as AC.Game.BF_* (0 id, 1 x,
   --  2 y, 3 brood level, 4 alive, 5 at sea; 0 when out of range), the wild life's totals (0 beasts alive now, 1 woken so far, 2 the cap,
   --  3 the map's life setting, 4 the wake chance in per cent; -1 before landing) and a unit's chance in per cent against a beast
   --  (unit id, beast slot, 1 when the unit strikes). War fields 23 .. 26: beasts driven off, units lost to them, bases they hurt, glow
   --  seeds paid. Events 30 .. 33, result 15.
   function Beast_Count return Integer
   with Export, Convention => C, External_Name => "ac_beast_count";
   function Beast (I, Fld : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_beast";
   function Wild (Fld : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_wild";
   function Beast_Odds (Unit_Id, Slot, Attacks : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_beast_odds";
   function Unit_Count return Integer
   with Export, Convention => C, External_Name => "ac_unit_count";
   function Unit (I, Fld : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_unit";
   function Base_Count return Integer
   with Export, Convention => C, External_Name => "ac_base_count";
   --  Base fields as AC.Game.B_*: 0-8 as before; v0.25.0 adds 9 food a turn,
   --  10 production a turn, 11 food for the next size, 12 cost of the unit
   --  being built, 13 worked tiles (bit 0 its own, bit D+1 direction D),
   --  14 study a turn.
   function Base (I, Fld : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_base";
   --  Research (v0.24.9): per side 0 known bits, 1 current advance (-1 none),
   --  2 points stored, 3 cost of the next advance, 4 advances known; -2 when out
   --  of range. Advance: 0 and 1 its prerequisites (-1 none), 2 open for the
   --  player (1/0); -2 when out of range.
   --  v0.28.5 (ABI 12, additive): field 5 turns left for the study at the points a turn it gets now (-1: none chosen, no points, all known),
   --  6 the cost scale in per cent (level, map size, faction; 100 = plain), 7 the slot's study rating (-4 .. 4); the cost (field 3) grows
   --  with the advances known and carries that scale. ac_study_set (slot, value) sets the rating (-4 .. 4) from the faction's social rules
   --  (the host reads them as for ac_planet_set); 0 or Err_Bad_Argument.
   function Research (Slot, Fld : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_research";
   function Study_Set (Slot, Value : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_study_set";
   --  v0.29.6 sea expansion (ABI 12, additive): ac_sea_lore (slot) gives the side advance 12, Float Craft, which lets its coastal
   --  bases build sea pods (unit kind 15, build 15; moves 2 on open sea, founds a base on a sea tile); the host calls it before the
   --  first turn for a faction whose rules start it with the sea hull's advance or make it a sea people. 0 or Err_Bad_Argument.
   --  Base fields 41 the turn the base was founded, 42 1 when it stands on a sea tile, 43 1 when it may build a sea pod.
   --  v0.30.0 (additive): ac_pace_set (percent) sets the rules' technology discovery rate, 10 .. 400 per cent of standard (100 plain; a
   --  higher rate makes every advance cheaper); 0 or Err_Bad_Argument.
   function Pace_Set (Percent : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_pace_set";
   function Sea_Lore (Slot : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_sea_lore";
   --  v0.30.2 sea start (ABI 12, additive): ac_sea_start (slot) moves the side's start units from its landing to open sea: its settler pods
   --  become sea pods (unit kind 15), its scout a sea scout (unit kind 16, 2 moves, open sea only, not buildable yet), all on one sea site
   --  off the polar rows with land near and room round it, far from the other sides; the host calls it once, right after the landing and
   --  before the first turn, for a faction whose rules make it a sea people (the aquatic rule). 0, Err_Bad_Argument (a bad slot, or the side
   --  has a base) or Err_Not_Land (no start unit, or no sea site on the map: the land start stays).
   function Sea_Start (Slot : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_sea_start";
   --  v0.25.3 conflict, per side (AC.Game.W_*): 0 fights won, 1 lost, 2 raids,
   --  3 sides met (bits), 4 + K truce turns left with side K (0 = may
   --  fight, -1 = not met); 12 planet events at its bases (v0.25.4);
   --  -2 when out of range.
   --  v0.25.8: 1 when field works improved this map tile (+1 nutrients), else 0;
   --  -1 when out of range or before landing
   function Farmed (Tile : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_farmed";
   --  v0.26.0: 1 if mine works raised the tile's minerals, 0 if not, -1 off the map or before landing
   function Mined (Tile : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_mined";
   --  v0.26.6: 1 if the tile holds unsearched ruins, 0 if not, -1 off the map or before landing
   function Ruin (Tile : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_ruin";
   function War (Slot, Fld : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_war";
   function Advance_Count return Integer
   with Export, Convention => C, External_Name => "ac_advance_count";
   function Advance (K, Fld : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_advance";
   --  Fog of war (v0.21 / ABI 12): 0 unexplored, 1 explored, 2 visible;
   --  -1 if the slot or tile is out of range. Fog_Count is the number of
   --  explored tiles for that slot.
   function Fog (Slot, Tile : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_fog";
   function Fog_Count (Slot : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_fog_count";


   --  Game rule options (item 5): the options the set-up game starts
   --  with, whether its rule numbers come from the player's file, the
   --  standard options, the number of options, and Pods Only At Landing Sites on
   --  the current map (returns the pods removed; map files keep theirs).
   function Setup_Effective_Rules return Integer
   with Export, Convention => C, External_Name => "ac_setup_effective_rules";
   function Setup_Numbers_From_File (Caps : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_setup_numbers_from_file";
   function Rules_Standard_Bits return Integer
   with Export, Convention => C, External_Name => "ac_rules_standard_bits";
   function Rules_Option_Count return Integer
   with Export, Convention => C, External_Name => "ac_rules_option_count";
   function Map_Drop_Pods return Integer
   with Export, Convention => C, External_Name => "ac_map_drop_pods";

   --  Choose Your Factions (item 6). Swap puts a faction into a slot of
   --  the seven (two slots swap if it is already in the game); Flag 0 is
   --  Play Random Faction, 1 the open profile; Seed is the seed Play
   --  Random Faction uses. Setup fields 10 .. 16 are the seven, 17 the
   --  renamed factions (bits).
   function Flow_Swap (Slot, Faction : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_flow_swap";
   function Flow_Flag (K : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_flow_flag";
   function Flow_Seed (Seed : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_flow_seed";

   --  Sounds (item 8): the sound event (AC.Setup.Sound_Event) of a step
   --  on screen Scr with item I (-2 for Esc) and its result; -1 for a
   --  screen that does not exist.
   function Flow_Sound (Scr, I, R : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_flow_sound";

   --  Faction files (item 6). The host copies a faction file into the
   --  text buffer and calls ac_faction_parse with its length (returns the
   --  warning count, or -1); ac_faction_builtin loads the numbers of
   --  faction 0 .. 13 for original-name mode (no text). Parts: 0 the
   --  faction section, 1 #BLURB, 2 #DATALINKS1, 3 #DATALINKS2. Lines,
   --  fields and rules are numbered from 0; What 0 is the offset, 1 the
   --  length. Rule fields: 0 keyword code, 1 number, 2 social effect,
   --  3 plus/minus count, 4 tech row (built-in table), 5 offset, 6 length
   --  of the parameter. Warnings: field 0 code, 1 line, 2 field.
   function Faction_Parse (Len : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_faction_parse";
   function Faction_Builtin (Id : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_faction_builtin";
   function Faction_Hash return U32
   with Export, Convention => C, External_Name => "ac_faction_hash";
   function Faction_Found (Part : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_faction_found";
   function Faction_Lines (Part : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_faction_lines";
   function Faction_Line (Part, I, What : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_faction_line";
   function Faction_Fields (Line : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_faction_fields";
   function Faction_Field (Line, K, What : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_faction_field";
   function Faction_Value (V : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_faction_value";
   function Faction_Rules return Integer
   with Export, Convention => C, External_Name => "ac_faction_rules";
   function Faction_Rule (I, What : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_faction_rule";
   function Faction_Warn_Count return Integer
   with Export, Convention => C, External_Name => "ac_faction_warn_count";
   function Faction_Warn (I, Field : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_faction_warn";
   function Faction_Warn_Dropped return Integer
   with Export, Convention => C, External_Name => "ac_faction_warn_dropped";

   function Save_Buffer return U32
   with Export, Convention => C, External_Name => "ac_save_buffer";
   function Save_Capacity return Integer
   with Export, Convention => C, External_Name => "ac_save_capacity";
   function Save_Format return Integer
   with Export, Convention => C, External_Name => "ac_save_version";
   function Save_Game return Integer
   with Export, Convention => C, External_Name => "ac_save";
   function Save_Check (Len : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_save_check";
   function Load_Game (Len : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_load";

   --  v0.29.4 seeds and offworld sides (ABI 12, additive). ac_set_start_seed (seed) sets the seed that picks the landing sites (before the
   --  sides land: 0, else -1; the default is the game seed); ac_start_seed reads it. ac_set_offworld (slot, 1/0) marks a side as from
   --  off the world (a base taken between an offworld side and a native one drops to size 1 and its people flee in pods; 0, else -1);
   --  ac_offworld (slot) reads it (1/0, -1 for no such side).
   function Set_Start_Seed (Seed : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_set_start_seed";
   function Start_Seed return Integer
   with Export, Convention => C, External_Name => "ac_start_seed";
   function Set_Offworld (Slot, On : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_set_offworld";
   function Offworld (Slot : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_offworld";

   --  The intro splash (item 9): the Lorenz attractor and the timeline,
   --  see AC.Intro. Reset starts over; Target is the step count the music's
   --  clock calls for at T_Ms; Done the steps taken so far; Step takes one
   --  more; Pos reads an axis (0 .. 2) in thousandths of a unit; Alpha is
   --  the brightness (0 .. 1000) of a cue (AC.Intro.Cue_*) at T_Ms; Spin
   --  the picture's turn in 1/1000 turn; Intro_Hash folds the state.
   function Intro_Reset return Integer
   with Export, Convention => C, External_Name => "ac_intro_reset";
   function Intro_Target (T_Ms : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_intro_target";
   function Intro_Done return Integer
   with Export, Convention => C, External_Name => "ac_intro_done";
   function Intro_Step return Integer
   with Export, Convention => C, External_Name => "ac_intro_step";
   function Intro_Pos (Axis : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_intro_pos";
   function Intro_Alpha (C, T_Ms : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_intro_alpha";
   function Intro_Spin (T_Ms : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_intro_spin";
   function Intro_Hash return U32
   with Export, Convention => C, External_Name => "ac_intro_hash";
   --  A moment of the timeline in ms: 0 the end of the music, 1 where the
   --  menu loop takes over, 2 and 3 the two pulses; -1 for any other K.
   function Intro_Time (K : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_intro_time";

end AC.API;
