--  Colony4X: root package.
--  Plain Ada, web-safe subset (D-001): no tasking, no heap, no access
--  types, no exception handlers, fixed-size data, integers only.

with Interfaces;

package AC with Pure is

   subtype U8 is Interfaces.Unsigned_8;
   subtype U32 is Interfaces.Unsigned_32;
   subtype U64 is Interfaces.Unsigned_64;

   --  Engine and host interface versions. Bump ABI_Version when an
   --  export changes meaning.
   ABI_Version : constant := 12;  --  2: rules (item 2), 3: map (item 3), 4: map files and places (3b), 5: start flow (4), 6: game rule options (5), 7: factions (6), 8: Enter Your Name (7), 9: sound events (8), 10: intro splash (9), 11: first turn, units, bases (10), 12: fog of war (item 11 / v0.21)
   --  v0.24.4 adds action 4, events 7-9 and base fields 5-8; v0.24.9 adds action 5,
   --  event 10, unit kind 2 and the research exports; no existing export changes
   --  meaning, so the ABI stays 12.
   --  v0.28.4 adds result 19 (a job the worker cannot do there), Act code 11 (a worker's job), unit kind 10, event kinds 36 and 37, unit fields 13 .. 15, stock fields 9 .. 12 and the exports ac_work_ok, ac_work_turns: additive, ABI 12.
   --  v0.28.3 adds result 18 (a budget split the rules refuse), Act code 10 and ac_budget_cap_set, stock fields 5 .. 8 and base fields 33 .. 38: additive, ABI 12.
   --  v0.28.2 adds result 17 (a zone of control holds the unit) and the exports ac_terrain, ac_step_cost, ac_in_zone, ac_zone_stops: additive, ABI 12.
   --  v0.28.1 adds result 16, event 35 and the victory exports (ac_over, ac_end, ac_score, ac_term_set, ac_term_year): additive, ABI 12.
   --  v0.28.0 adds the save exports (ac_save, ac_save_check, ac_load, ac_save_buffer, ac_save_capacity, ac_save_version): additive, ABI 12.

   Max_Turn : constant := 100_000;
   subtype Turn_Number is Integer range 1 .. Max_Turn;

   --  Result codes returned by Act. Zero is success; every refusal has
   --  its own number so a report can name it.
   OK                : constant := 0;
   Err_Unknown_Code  : constant := 1;
   Err_Bad_Argument  : constant := 2;
   Err_Log_Full      : constant := 3;
   Err_Turn_Limit    : constant := 4;
   Err_No_Unit       : constant := 5;
   Err_No_Moves      : constant := 6;
   Err_Not_Reachable : constant := 7;
   Err_Not_Land      : constant := 8;
   Err_Not_Pod       : constant := 9;
   Err_Tile_Taken    : constant := 10;
   Err_Not_Ready     : constant := 11;
   Err_Too_Close     : constant := 12;   --  v0.26.7: a new base needs one empty tile around it
   Err_Stone         : constant := 13;   --  v0.27.0: a base cannot stand on a standing stone
   Err_Bogged        : constant := 14;   --  v0.27.1: the unit tried to enter native growth and stuck (it stays, no steps left)
   Err_Beast         : constant := 15;   --  v0.27.7: a wild beast stands there; a settler pod cannot strike it
   Err_Game_Over     : constant := 16;   --  v0.28.1: the term has ended (a winner stands); no action is accepted
   Err_Budget        : constant := 18;   --  v0.28.3: a budget split that is not in steps of 10, has a share above the side's cap, or sums past 100
   Err_Zone          : constant := 17;   --  v0.28.2: a zone of control holds the unit: no step from a tile next to a rival unit to another one
   Err_Task          : constant := 19;   --  v0.28.4: a worker cannot do that job on that tile (or the unit is not a worker)
   subtype Result_Code is Integer range OK .. Err_Task;

   --  Action codes. One entry point (AC.Game.Act) takes all of them.
   Act_End_Turn : constant := 1;
   Act_Move     : constant := 2;  --  A = unit id, B = dest X, C = dest Y
   Act_Found    : constant := 3;  --  A = colony-pod unit id
   Act_Auto_Side : constant := 4;  --  v0.24.4: the AI plays the player's own side once (no arguments)
   Act_Research  : constant := 5;  --  v0.24.9: A = advance to study (0 .. 9), or -1 to let the AI pick
   Act_Buy       : constant := 7;  --  v0.26.5: A = base id: spend energy to finish its current build (not a pod)
   Act_Specialists : constant := 8;  --  v0.27.4: A = base id, B = citizens taken off the tiles (0 .. its size); the Auto side sets them itself
   Act_Cleanse   : constant := 9;  --  v0.27.6: A = pod unit id standing on blight: it clears the blight and uses all its moves
   Act_Budget    : constant := 10; --  v0.28.3: A = coin %, B = mood % (steps of 10; study is the rest), C = 0: the player's own side splits its energy
   Act_Work      : constant := 11; --  v0.28.4: A = worker unit id, B = job (AC.Game.T_Road .. T_Mast, 0 = stop), C = 0: the worker starts a tile job where it stands
   Act_Build     : constant := 6;  --  v0.25.1: A = base id, B = unit kind (0-2, kept) or facility (3-4), or -1 to let the AI choose
   subtype Action_Code is Integer;

   --  Event kinds (numeric, D-004). The host maps them to words.
   Ev_Game_Started   : constant := 1;
   Ev_Turn_Ended     : constant := 2;
   Ev_Action_Refused : constant := 3;
   Ev_Moved          : constant := 4;  --  A = unit id, B = dest tile index
   Ev_Founded        : constant := 5;  --  A = base id, B = tile index
   Ev_AI_Turn        : constant := 6;  --  A = faction slot, B = acts taken
   Ev_Built          : constant := 7;  --  A = base id, B = unit kind (v0.24.4)
   Ev_Grew           : constant := 8;  --  A = base id, B = new size (v0.24.4)
   Ev_Met            : constant := 9;  --  A, B = the two faction slots (v0.24.4)
   Ev_Learned        : constant := 10; --  A = faction slot, B = advance (v0.24.9)
   --  v0.25.3 conflict (our own rules): after a truce of 10 turns from their
   --  meeting, a scout or rover that moves onto a rival unit fights it, and
   --  onto an undefended rival base raids it.
   Ev_Fight          : constant := 11; --  A = attacking slot, B = defending slot
   Ev_Lost           : constant := 12; --  A = slot that lost a unit, B = its kind
   Ev_Raid           : constant := 13; --  A = raiding slot, B = base id
   Ev_Planet         : constant := 14; --  v0.25.4: A = planet event (AC.Game.Pl_*), B = base id
   Ev_Taken          : constant := 15; --  v0.26.1: A = the side that lost it, B = base id (now of the taker)
   Ev_Ruins          : constant := 16; --  v0.26.6: A = side, B = find (AC.Game.Ruin_*)
   Ev_Bogged         : constant := 17; --  v0.27.1: A = unit id, B = the growth tile it failed to enter
   Ev_Cleared        : constant := 18; --  v0.27.1: A = base id, B = the tile whose growth its field works cleared
   Ev_Capped         : constant := 21; --  v0.26.9: A = base id, B = the facility that lifts its size limit (AC.Fac_*)
   Ev_Starved        : constant := 22; --  v0.27.3: A = base id, B = its new size (its food store ran out and it shrank)
   Ev_Riot           : constant := 23;  --  v0.27.4: A = base id, B = restless citizens; the base riots from this turn on
   Ev_Calm           : constant := 24;  --  v0.27.4: A = base id, B = turns the riot lasted
   Ev_Disband        : constant := 25;  --  v0.27.5: A = home base id, B = unit kind; a unit its base could not support
   Ev_Sold           : constant := 26;  --  v0.27.5: A = base id, B = facility kind; sold to pay the side's upkeep
   Ev_Pollution      : constant := 27;  --  v0.27.6: A = base id, B = tile that took blight
   Ev_Backlash       : constant := 28;  --  v0.27.6: A = base id, B = the side's backlashes so far; growth spread around the base
   Ev_Cleansed       : constant := 29;  --  v0.27.6: A = side slot, B = tile whose blight was cleared (field works or a pod)
   Ev_Wild           : constant := 30;  --  v0.27.7: A = the beast's brood level, B = the tile where it woke (from growth)
   Ev_Beast_Lost     : constant := 31;  --  v0.27.7: A = side slot whose unit drove a beast off, B = glow seeds (energy) it was paid
   Ev_Beast_Won      : constant := 32;  --  v0.27.7: A = side slot whose unit fell to a beast, B = its unit kind
   Ev_Beast_Base     : constant := 33;  --  v0.27.7: A = base id a beast hurt, B = the base's size after
   Ev_Pod_Join       : constant := 34;  --  v0.27.8: A = base id, B = its size after a settler pod joined it (0: the pod stood down there, no site and no room)
   Ev_Game_Over      : constant := 35;  --  v0.28.1: A = the winning side's slot (-1 none), B = why (AC.Game.End_Conquest, End_Term, End_Extinct)
   Ev_Worked         : constant := 36;  --  v0.28.4: A = worker unit id, B = the job it finished (AC.Game.T_*); the tile is where the worker stands
   Ev_Stood          : constant := 37;  --  v0.28.4: A = home base id, B = unit kind; a worker with no job left stood down
   Ev_Walled         : constant := 38;  --  v0.28.6: A = base id a Bulwark spared, B = 0 a raid, 1 a beast's strike (no size lost)
   Ev_Helped         : constant := 39;  --  v0.28.7: A = the side, B = the help its weak start got (1 or 2 extra settler pods); pushed when the sides land
   Ev_Fled           : constant := 40;  --  v0.29.4: A = base id an offworld or human side took, B = the refugee pods of the side that lost it
   subtype Event_Kind is Integer range Ev_Game_Started .. Ev_Fled;

   --  Unit kinds for the first turn (item 10).
   Kind_Pod   : constant := 0;
   Kind_Scout : constant := 1;
   Kind_Rover : constant := 2;  --  v0.24.9: a fast scout (two moves), after advance 4
   Kind_Worker : constant := 10;  --  v0.28.4: does tile jobs (roads, plots, stone cut, clearing, Timber Belts, Beacon Masts); unarmed, 1 move
   --  v0.29.6: a settler pod on a sea hull: moves on sea, founds a base on a sea tile (after advance 12, Float Craft); a land
   --  pod founds on land only
   Kind_Sea_Pod : constant := 15;
   --  v0.30.1: a scout on a sea hull (the sea side's start unit): armed like a scout, 2 moves a turn, on open sea only, not built yet
   Kind_Sea_Scout : constant := 16;
   subtype Unit_Kind is Integer range Kind_Pod .. Kind_Sea_Scout;
   --  v0.25.2 facilities: built once per base like a unit, then kept
   Fac_Greenhouse : constant := 3;  --  +2 food in its base, after advance 2 (Tide Reading)
   Fac_Study_Hall : constant := 4;  --  +2 study in its base, after advance 3 (Field Optics)
   --  v0.25.8 field works: a project that improves one tile the base works
   --  (+1 nutrients, once a tile), after advance 0 (Soil Lore); repeatable
   Kind_Works : constant := 5;
   --  v0.26.9 size limit: a base stops growing at 7; a Dwelling Ring adds 7 (after
   --  advance 10), a High Terraces in a base with a ring lifts the limit (after advance 11)
   Fac_Ring : constant := 6;
   Fac_Terraces    : constant := 7;
   --  v0.27.4 unrest: a Lantern Hall calms two restless citizens in its base (after advance 9)
   Fac_Hall        : constant := 8;
   Fac_Marsh       : constant := 9;   --  v0.27.6: Filter Marsh, the clean-up facility (after Hydro Culture)
   --  v0.28.6 the first wave of facilities (our own rules, TESTING BASELINE): kinds 11 to 14, each once a base, bits 64, 128, 256, 512 of a base's facilities
   Fac_Exchange    : constant := 11;  --  Trade Exchange: the base's coin energy plus half of it and 1 (after advance 1, Signal Craft)
   Fac_Forge       : constant := 12;  --  Forge: the base's gross production plus a quarter and 1 (after advance 7, Foundry Work)
   Fac_Bulwark     : constant := 13;  --  Bulwark: defenders on the base twice as strong; a raid or a beast costs no size (after advance 4, Light Frames)
   Fac_Drill       : constant := 14;  --  Drill Yard: every armed unit the base builds starts as a veteran (after advance 6, Grid Logic)
   subtype Build_Kind is Integer range Kind_Pod .. Kind_Sea_Pod;

end AC;
