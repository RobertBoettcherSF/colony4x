--  The game state and its one command entry point, Act. Player, AI and
--  Autoplay all change the game only through Act. Every call is logged
--  (refusals too), so a seed plus the action log replays to the same hash.
--
--  Item 10 adds the first units and bases: Land places a Settler Pod and a
--  Scout on land for each faction; Act_Move and Act_Found are the player's
--  orders; End_Turn runs a simple AI for the other factions and advances
--  the year. The map itself stays in AC.Map; Land copies the land/sea mask.
--
--  v0.24.4 (Auto): bases have a size, a food store and a build store. Each
--  end of turn every base gathers food (it grows by one when the store is
--  full) and production, and finishes its unit when the build store is full
--  (a settler pod takes one size). The AI moves pods to free ground and
--  founds there, and sends scouts towards unexplored tiles. Act_Auto_Side
--  lets that same AI play the player's side; sides that see each other meet.
--
--  Item 11 / v0.21 adds fog of war: each faction explores tiles within
--  sight of its units and bases. Since v0.24.3 sight is 2 for both (the
--  tile and everything within two steps; it was 1), so a new game does not
--  start in a black screen. Explored tiles stay revealed; the bitmaps are
--  part of the state hash.

with AC.Map;
with AC.Random;
with AC.Rules;
with AC.Setup;

package AC.Game is

   Log_Capacity   : constant := 8192;
   Event_Capacity : constant := 256;
   Max_Units      : constant := 256;
   Max_Bases      : constant := 128;
   Max_Factions   : constant := 8;

   subtype Log_Count is Natural range 0 .. Log_Capacity;
   subtype Log_Index is Positive range 1 .. Log_Capacity;
   subtype Event_Count is Natural range 0 .. Event_Capacity;
   subtype Event_Index is Positive range 1 .. Event_Capacity;
   subtype Unit_Count is Natural range 0 .. Max_Units;
   subtype Unit_Index is Positive range 1 .. Max_Units;
   subtype Base_Count is Natural range 0 .. Max_Bases;
   subtype Base_Index is Positive range 1 .. Max_Bases;
   subtype Faction_Count is Natural range 0 .. Max_Factions;
   subtype Faction_Index is Natural range 0 .. Max_Factions - 1;
   subtype Faction_Id is Natural range 0 .. 13;

   --  Fields of a log entry and of an event, as the host asks for them.
   Field_Turn   : constant := 0;
   Field_Code   : constant := 1;
   Field_A      : constant := 2;
   Field_B      : constant := 3;
   Field_C      : constant := 4;
   Field_Result : constant := 5;
   subtype Log_Field is Integer range Field_Turn .. Field_Result;
   subtype Event_Field is Integer range 0 .. 3;  --  turn, kind, a, b

   --  Unit fields for the host: id, faction slot, kind, x, y, moves left,
   --  moves per turn, alive (1/0).
   U_Id      : constant := 0;
   U_Faction : constant := 1;
   U_Kind    : constant := 2;
   U_X       : constant := 3;
   U_Y       : constant := 4;
   U_Moves   : constant := 5;
   U_Max     : constant := 6;
   U_Alive   : constant := 7;
   U_Vet     : constant := 8;   --  v0.26.4: 1 once the unit has won a fight (veteran: +1 strength)
   --  v0.27.1: moves are kept in thirds ("steps"): U_Moves is the whole moves left (rounded up),
   --  U_Max the whole moves a turn, U_Steps and U_Steps_Max the same in steps
   U_Steps   : constant := 9;
   U_Steps_Max : constant := 10;
   U_Home    : constant := 11;  --  v0.27.5: the id of the base that supports it (0 = none, free)
   U_Age     : constant := 12;  --  v0.27.8: turns since the unit was built
   U_Task    : constant := 13;  --  v0.28.4: a worker's job now (T_*, 0 none)
   U_Left    : constant := 14;  --  v0.28.4: its job's turns still to go
   U_Rest    : constant := 15;  --  v0.28.4: turns a worker has gone with no job
   subtype Unit_Field is Integer range U_Id .. U_Rest;

   --  Base fields: id, faction slot, x, y, name index (1 + slot's found count);
   --  since v0.24.4 also size, food store, build store and the unit kind being built.
   B_Id      : constant := 0;
   B_Faction : constant := 1;
   B_X       : constant := 2;
   B_Y       : constant := 3;
   B_Name    : constant := 4;
   B_Size    : constant := 5;
   B_Food    : constant := 6;
   B_Prod    : constant := 7;
   B_Build   : constant := 8;
   --  v0.25.0 yields: what the base gathers a turn from its worked tiles,
   --  the food a growth needs, the cost of the unit it builds, and which
   --  tiles it works (bit 0 its own tile, bit D+1 the neighbour in
   --  direction D as for moves).
   B_Food_Rate : constant := 9;
   B_Prod_Rate : constant := 10;
   B_Grow_At   : constant := 11;
   B_Cost      : constant := 12;
   B_Worked    : constant := 13;
   B_Labs_Rate : constant := 14;
   B_Chosen    : constant := 15;  --  v0.25.1: 1 when the player chose the build
   B_Facs      : constant := 16;  --  v0.25.2: facilities built (bit 0 Greenhouse Ring, bit 1 Study Hall)
   B_Hits      : constant := 17;  --  v0.25.5: raids this base has suffered
   B_Works     : constant := 18;  --  v0.25.8: the tile field works would improve now (-1 none or not known)
   B_Buy       : constant := 19;  --  v0.26.5: energy to finish the current build now (-1: a pod, or nothing missing)
   B_Limit     : constant := 20;  --  v0.26.9: the size this base cannot grow past now
   B_Restless  : constant := 21;  --  v0.27.4: restless citizens now (after what calms them and the specialists)
   B_Inspired  : constant := 22;  --  v0.27.4: inspired citizens (a faction trait; they outweigh as many restless)
   B_Riot      : constant := 23;  --  v0.27.4: 1 while the base is rioting (it adds no production)
   B_Spec      : constant := 24;  --  v0.27.4: citizens taken off the tiles (never restless, they eat but work nothing)
   B_Calm      : constant := 25;  --  v0.27.4: restless citizens its Lantern Hall, a unit at home and its side's trait calm
   B_Riot_Run  : constant := 26;  --  v0.27.4: turns it has rioted in a row
   B_Supports  : constant := 27;  --  v0.27.5: units it supports
   B_Free      : constant := 28;  --  v0.27.5: units it supports for free (its side's support rating, or its size)
   B_Support_Cost : constant := 29;  --  v0.27.5: minerals a turn its supported units cost (before its production)
   B_Upkeep    : constant := 30;  --  v0.27.5: energy a turn its facilities cost
   B_Pollution : constant := 31;  --  v0.27.6: its chance in % a turn to pollute
   B_Blight    : constant := 32;  --  v0.27.6: blighted tiles around it
   B_Pool      : constant := 33;  --  v0.28.3: energy it gathers a turn (its citizens plus its tiles) before the budget splits it
   B_Coin_E    : constant := 34;  --  v0.28.3: its share for the reserve
   B_Mood_E    : constant := 35;  --  v0.28.3: its share for mood
   B_Study_E   : constant := 36;  --  v0.28.3: its share for study (a Study Hall adds more, see B_Labs_Rate)
   B_Mood_Calm : constant := 37;  --  v0.28.3: restless citizens its mood energy made content
   B_Mood_Insp : constant := 38;  --  v0.28.3: content citizens its mood energy made inspired
   B_Trade     : constant := 39;  --  v0.28.6: the energy a turn its Trade Exchange adds to the reserve (0 without one or without a coin share)
   B_Forge     : constant := 40;  --  v0.28.6: the minerals a turn its Forge adds (0 without one)
   B_Founded   : constant := 41;  --  v0.29.6: the turn it was founded
   B_Sea       : constant := 42;  --  v0.29.6: 1 when it stands on a sea tile
   B_Sea_Pod   : constant := 43;  --  v0.29.6: 1 when it may build a sea pod (its side knows Float Craft, open sea beside it)
   subtype Base_Field is Integer range B_Id .. B_Sea_Pod;

   --  Stock fields: energy, econ, psych, labs.
   S_Energy : constant := 0;
   S_Econ   : constant := 1;
   S_Psych  : constant := 2;
   S_Labs   : constant := 3;
   S_Upkeep : constant := 4;      --  v0.27.5: energy a turn the side's facilities cost (its income is S_Econ)
   S_Coin_Pct  : constant := 5;      --  v0.28.3: the budget: per cent of base energy for the reserve, for mood, for study; the cap on any one
   S_Mood_Pct  : constant := 6;
   S_Study_Pct : constant := 7;
   S_Cap       : constant := 8;
   S_Workers   : constant := 9;      --  v0.28.4: the side's workers alive, workers built so far, jobs done and road tiles laid
   S_Wk_Built  : constant := 10;
   S_Tasks     : constant := 11;
   S_Roads     : constant := 12;
   S_Start_Rate : constant := 13;    --  v0.28.7: how good the side's start site was (Site_Rating at landing)
   S_Start_Help : constant := 14;    --  v0.28.7: the help a weak start got: 0 none, 1 or 2 extra settler pods
   subtype Stock_Field is Integer range S_Energy .. S_Start_Help;

   type Faction_Id_Array is array (Faction_Index) of Faction_Id;

   --  Research (v0.24.9, our own list and numbers): ten advances, each needing
   --  up to two others first. Every base adds its size to its side's labs each
   --  turn; an advance costs 10 + 8 x (advances known) (v0.28.5: see Adv_Cost in the body: it grows by the square, and level, map size and
   --  the faction's study rating scale it). AI sides (and the
   --  player's side under Auto or with -1) pick the first open advance in list
   --  order. Effects: 4 lets bases build rovers, 5 adds one food and 7 one
   --  production per base per turn.
   Advance_Count : constant := 13;   --  v0.26.9: 10 Stacked Housing, 11 Terrace Craft; v0.29.6: 12 Float Craft
   subtype Advance is Integer range 0 .. Advance_Count - 1;
   type Advance_Prereqs is array (Advance, 1 .. 2) of Integer;
   Prereq : constant Advance_Prereqs :=
     [0 => [-1, -1], 1 => [-1, -1], 2 => [0, -1], 3 => [1, -1], 4 => [0, 1],
      5 => [2, -1], 6 => [3, -1], 7 => [4, -1], 8 => [6, -1], 9 => [5, 7],
      10 => [4, 6], 11 => [10, 8], 12 => [2, 4]];
   Adv_Rover : constant := 4;
   Adv_Food  : constant := 5;
   Adv_Prod  : constant := 7;
   Adv_Greenhouse : constant := 2;   --  v0.25.2: Tide Reading
   Adv_Study_Hall : constant := 3;   --  v0.25.2: Field Optics
   Adv_Works      : constant := 0;   --  v0.25.8: Soil Lore
   Adv_Mine       : constant := 8;   --  v0.26.0: Deep Survey (mine works)
   Adv_Ring      : constant := 10;  --  v0.26.9: Stacked Housing (Dwelling Ring)
   Adv_Hall      : constant := 9;   --  v0.27.4: Commons Charter (Lantern Hall)
   Adv_Terraces        : constant := 11;  --  v0.26.9: Terrace Craft (High Terraces)
   Adv_Hull            : constant := 12;  --  v0.29.6: Float Craft (sea pods and sea bases)
   --  v0.28.6 the first wave of facilities: Signal Craft (Trade Exchange), Foundry Work (Forge), Light Frames (Bulwark), Grid Logic (Drill Yard)
   Adv_Exchange : constant := 1;
   Adv_Forge    : constant := 7;
   Adv_Bulwark  : constant := 4;
   Adv_Drill    : constant := 6;
   --  Research fields: known bits, current advance (-1 none), points stored,
   --  cost of the next advance, advances known.
   R_Known    : constant := 0;
   R_Current  : constant := 1;
   R_Progress : constant := 2;
   R_Cost     : constant := 3;
   R_Count    : constant := 4;
   --  v0.28.5: turns left until the study is learned at the study points a turn it gets now (-1: nothing chosen, no points, or all known),
   --  the cost scale in per cent (level, map size and the faction's study rating; 100 = the plain cost), and the study rating itself
   R_Turns    : constant := 5;
   R_Scale    : constant := 6;
   R_Study_Rating : constant := 7;
   subtype Research_Field is Integer range R_Known .. R_Study_Rating;
   --  v0.25.3 conflict, per side: 0 fights won, 1 fights lost, 2 raids made,
   --  3 sides met (bits), 4 + K the turns left of the truce with side K
   --  (0 = they may fight, -1 = not met).
   --  v0.25.4 planet events, our own: about one turn in ten something
   --  happens at one base picked by the dice
   Pl_Seam  : constant := 0;   --  an ore seam: +8 stored production
   Pl_Bloom : constant := 1;   --  a spore bloom: half the stored food is lost
   Pl_Glow  : constant := 2;   --  a sky glow: +5 study for the base's side
   Planet_Chance : constant := 10;   --  one turn in ten
   W_Won   : constant := 0;
   W_Lost  : constant := 1;
   W_Raids : constant := 2;
   W_Met   : constant := 3;
   W_Truce : constant := 4;
   W_Planet : constant := W_Truce + Max_Factions;   --  v0.25.4: planet events at this side's bases
   W_Taken : constant := W_Planet + 1;   --  v0.26.1: rival bases this side has taken
   W_Bought : constant := W_Taken + 1;   --  v0.26.5: builds this side bought with energy
   W_Ruins : constant := W_Bought + 1;   --  v0.26.6: ruins this side has searched
   W_Riots : constant := W_Ruins + 1;   --  v0.27.4: base-turns this side's bases spent rioting
   W_Sold : constant := W_Riots + 1;      --  v0.27.5: facilities sold to pay upkeep
   W_Disband : constant := W_Sold + 1;    --  v0.27.5: units disbanded for lack of support
   W_Pollute : constant := W_Disband + 1;     --  v0.27.6: pollution hits (blight laid) by this side's bases
   W_Backlash : constant := W_Pollute + 1;    --  v0.27.6: backlashes this side has had (its blooms)
   W_Cleansed : constant := W_Backlash + 1;   --  v0.27.6: blighted tiles this side cleared
   W_Spread : constant := W_Cleansed + 1;     --  v0.27.6: tiles turned to native growth by this side's backlashes
   W_Driven : constant := W_Spread + 1;       --  v0.27.7: wild beasts this side's units drove off
   W_Beast_Lost : constant := W_Driven + 1;   --  v0.27.7: units this side lost to wild beasts
   W_Hurt : constant := W_Beast_Lost + 1;     --  v0.27.7: times wild beasts hurt this side's bases
   W_Glow : constant := W_Hurt + 1;           --  v0.27.7: glow seeds (energy) paid for beasts driven off
   W_Joined : constant := W_Glow + 1;         --  v0.27.8: settler pods that joined a base
   W_Stood : constant := W_Joined + 1;        --  v0.27.8: settler pods that stood down (no site, no room to join)
   W_Escort : constant := W_Stood + 1;        --  v0.27.8: steps an armed unit took to cover a settler pod near wild beasts
   subtype War_Field is Integer range W_Won .. W_Escort;
   --  v0.26.6 ruins (our own): what a unit finds there
   Ruin_Energy : constant := 0;   --  +25 energy
   Ruin_Lore   : constant := 1;   --  +15 study on the current advance
   Ruin_Scout  : constant := 2;   --  a scout joins
   Truce_Turns : constant := 10;

   type State is limited private;

   --  A new game: the seed and the game rule options it was set up with
   --  (item 5). Both are part of the replay key. Units are placed later
   --  with Land, once the map exists.
   procedure Start (G : out State; Seed : Integer;
                    Rules : AC.Setup.Rule_Bits := AC.Setup.Standard_Rules)
   with Post => Turn (G) = 1 and then Actions (G) = 0
                and then Seed_Of (G) = Seed and then Events (G) = 1
                and then Rules_Of (G) = Rules
                and then not Landed (G) and then Units (G) = 0
                and then Bases (G) = 0;

   --  Place one Settler Pod and one Scout on land for each faction. Player
   --  is the slot that Act_Move and Act_Found will accept (0 .. Count-1).
   --  Uses the game RNG, so a seed, map, and lineup always land the same way.
   procedure Land
     (G      : in out State;
      M      : AC.Map.Map_State;
      R      : AC.Rules.Rule_Set;
      Player : Faction_Index;
      Ids    : Faction_Id_Array;
      Count  : Faction_Count;
      Result : out Result_Code)
   with Pre  => AC.Map.Valid (M) and then AC.Rules.Well_Formed (R) and then not Landed (G)
                and then Turn (G) = 1 and then Actions (G) = 0,
        Post => (if Result = OK then Landed (G)
                   and then Factions (G) = Count
                   and then Units (G) in 2 * Count .. 4 * Count   --  v0.28.7: a weak start site lands with up to 2 extra pods
                   and then Bases (G) = 0
                   and then Player_Of (G) = Player
                 else not Landed (G) and then Units (G) = 0);

   --  v0.28.1 victory and end of term (our own rules). The term ends when the turn a side ends is the last of the term year
   --  (v0.28.8: a colony year is one turn, so that is turn Term_Year). Before that, Conquest wins when one side holds every base
   --  left and each other side has lost all its bases (it had some) or is eliminated, if AC.Setup.Conquest_Active holds for the rule
   --  options; if every side is eliminated nobody wins. v0.29.9: reaching the retire year ends the term with the scores counted and
   --  no winner (only a win switch that is on can crown one, and the others are not played yet). When the game is over the turn stays
   --  the last one played, no action is accepted (Err_Game_Over) and the end is part of the state hash.
   End_Conquest : constant := 1;
   End_Term     : constant := 2;
   End_Extinct  : constant := 3;
   Default_Term_Year : constant := 300;   --  v0.28.8: was 150 (years of two turns); the term is still 300 turns
   function Over (G : State) return Boolean;
   function End_Reason (G : State) return Natural;
   function Winner (G : State) return Integer;   --  the winning slot, -1 for none (not over, the retire year, or no side left)
   function Term_Year (G : State) return Positive;
   procedure Set_Term_Year (G : in out State; Year : Integer);   --  1 .. 1000; the page passes the setup's retire year
   function Eliminated (G : State; Slot : Faction_Index) return Boolean;   --  no bases and no settler pods
   --  Score fields: 0 total, 1 citizens, 2 advances, 3 projects (facilities), 4 commerce (energy / 20), 5 win bonus, 6 bases, 7 still in play
   --  total = citizens + 2 per advance + 3 per project + commerce + bonus; the bonus is 50 + the turns left in the term / 2 for the
   --  conquest winner, 0 for the rest, at the retire year and while the game runs.
   subtype Score_Field is Integer range 0 .. 7;
   function Score (G : State; Slot : Faction_Index; F : Score_Field) return Natural
   with Pre => Slot < Factions (G);

   --  v0.28.2 terrain movement and zones of control (our own rules; the constants are TESTING BASELINE, retune before release).
   --  A step costs Steps_Per_Move (3) on flat land, Rough_Steps on rocky land or forest, River_Steps between two river tiles and
   --  Road_Steps between two road tiles (a river or road step overrides growth and rough ground); native growth keeps its 9. A unit
   --  with a step left always enters a tile that is not growth (it spends what it has). Zones: every land unit of another side and
   --  every land beast holds its own tile and the ones next to it; a pod or rover in a zone may not step to another tile in one,
   --  unless that tile is its own base or holds a unit of its side; scouts ignore zones; an attack is not a step. Pacts of
   --  alliance do not exist yet (Allied is the hook: always False). Roads are a hook too: nothing builds them yet, Terr_Road is
   --  never set outside tests.
   --  TESTING BASELINE, retune before release
   Rough_Steps : constant := 6;
   River_Steps : constant := 1;
   Road_Steps  : constant := 1;
   Terr_Rough  : constant := 1;   --  rocky land or forest (the map's F_Forest)
   Terr_River  : constant := 2;
   Terr_Road   : constant := 4;
   --  v0.28.4 workers (our own rules; TESTING BASELINE, retune before release). A worker (Kind_Worker, built after Soil Lore for Worker_Cost
   --  minerals, one move, unarmed, supported by its home base like any unit) does a job where it stands; it works one turn at the end of each
   --  turn and a job takes Work_Turns of them (several workers on a tile each add a turn). Moving or order 0 stops the job. Jobs: a Dirt Road
   --  (the tile gets Terr_Road: road to road costs Road_Steps, a base counts as a road tile), a Tilled Plot (+1 nutrients, Soil Lore, the
   --  base field works' first stage), Stone Cut (+1 minerals on a plot, Deep Survey), Burn Back (clears native growth, the only job that
   --  works on growth), a Timber Belt (forest: Terr_Timber and Terr_Rough, yields at least 1 nutrients and 1 minerals; each belt around a
   --  base takes one point off what it gives past its allowance), and a Beacon Mast (Terr_Mast: reveals Mast_Sight around it once when
   --  done; no beast wakes within Mast_Reach of it, nor on growth next to a road). No job on a base, a standing stone, blight or sea.
   Terr_Timber : constant := 8;
   Terr_Mast   : constant := 16;
   T_None      : constant := 0;
   T_Road      : constant := 1;
   T_Field     : constant := 2;
   T_Mine      : constant := 3;
   T_Clear     : constant := 4;
   T_Timber    : constant := 5;
   T_Mast      : constant := 6;
   subtype Work_Task is Integer range T_None .. T_Mast;
   Worker_Cost : constant := 24;
   Mast_Reach  : constant := 3;
   Mast_Sight  : constant := 4;
   Worker_Hold : constant := 15;        --  a side builds no new worker for this many turns after one stood down
   Worker_Rest_Turns : constant := 3;   --  the AI's worker with no job stands down after this many turns
   function Work_Turns (Job : Integer) return Natural;
   --  can the worker (unit id) start this job where it stands, now
   function Work_Ok (G : State; Id : Natural; Job : Integer) return Boolean;
   --  workers with at least this many turns without a job
   function Idle_Workers (G : State; Min_Rest : Natural) return Natural;
   --  a tile's yield (0 nutrients, 1 minerals, 2 energy) as the bases work it now (growth and blight not counted)
   function Yield_Value (G : State; Tile, K : Integer) return Integer;
   --  v0.28.7: how good a start site is (the sum of its best 8 tile values within 2 steps)
   function Site_Rating (G : State; X, Y : Integer) return Natural;
   function Site_Room (G : State; X, Y, R : Integer) return Natural;
   --  the terrain bits of a land tile, -1 for anything else
   function Terrain_At (G : State; X, Y : Integer) return Integer;
   --  the cost in steps of the unit's step onto the neighbouring tile: -1 when it is not a plain step (no such unit, not a
   --  neighbour, not land, a rival base, a creature or a rival at war in the way: those are attacks), -2 when a zone of control holds the unit
   function Step_Cost (G : State; Id : Natural; X, Y : Integer) return Integer;
   function In_Zone (G : State; Id : Natural) return Boolean;
   --  steps the AI tried that a zone refused (the AI looks first, so this stays 0)
   function Zone_Stops (G : State) return Natural;
   --  v0.30.1 go-to: the safe walk of the unit with that id to the land tile (X, Y) over its own land mass, as far as Worker_Reach
   --  steps (the walk of the workers, but round native growth: no standing stone, no foreign base, no creature nearby, and no armed rival at war within 2 tiles
   --  of a tile it would enter). Steps: the walk's length (0 on the tile itself), -1 when there is none (no such unit or a sea unit, the
   --  target is not land, is off the map, is another land mass or out of reach, or a rival blocks every way). (NX, NY): the first
   --  step, or the unit's own tile when there is nothing to step; -1, -1 when Steps is -1. It changes nothing: the move is an ordinary Act_Move.
   procedure Goto_Plan (G : State; Id : Natural; X, Y : Integer; Steps, NX, NY : out Integer);

   procedure Act
     (G : in out State; Code, A, B, C : Integer; Result : out Result_Code)
   with Pre  => Actions (G) <= Log_Capacity,
        Post => Actions (G) - Actions (G)'Old
                  = (if Actions (G)'Old < Log_Capacity then 1 else 0)
                and (Actions (G)'Old < Log_Capacity or Result = Err_Log_Full)
                and (Result = OK or Turn (G) = Turn (G)'Old);

   function Turn (G : State) return Turn_Number;
   function Seed_Of (G : State) return Integer;
   --  v0.29.4 three seeds (SAV-03): the map has its own seed (AC.Map), the landing the start seed, everything after it the game seed.
   --  Start sets the start seed to the game seed; the host may set another one before Land.
   function Start_Seed_Of (G : State) return Integer;
   procedure Set_Start_Seed (G : in out State; Seed : Integer)
   with Pre => not Landed (G), Post => Start_Seed_Of (G) = Seed and then not Landed (G);
   --  v0.29.4 offworld sides (OFW-03): no side is one unless the host says so, after Land. A base that changes hands between an offworld
   --  side and a human side (either way) drops to size 1, and ceil((size - 1) / 2) settler pods of the side that lost it stand on free land
   --  next to it (as many as there is room for; Ev_Fled). Between like sides nothing changes (CAP-04).
   function Offworld (G : State; Slot : Faction_Index) return Boolean;
   procedure Set_Offworld (G : in out State; Slot : Faction_Index; On : Boolean)
   with Pre => Slot < Factions (G), Post => Offworld (G, Slot) = On;

   --  v0.29.4: the bytes the two last fields take; a save written by v0.29.3 holds a state this much shorter
   Legacy_Tail_Bytes : constant := 8;
   --  the two last fields of a state read from such a save: the start seed is the game seed, no side is offworld
   procedure Set_Legacy_Tail (G : in out State);
   --  steps between two tiles (the map wraps east to west)
   function Steps_Between (G : State; X1, Y1, X2, Y2 : Integer) return Natural;
   function Rules_Of (G : State) return AC.Setup.Rule_Bits;
   function Rng_State (G : State) return U32;
   function Actions (G : State) return Log_Count;
   function Log_Value (G : State; I : Log_Index; F : Log_Field) return Integer
   with Pre => I <= Actions (G);

   function Events (G : State) return Event_Count;
   function Events_Dropped (G : State) return Natural;
   function Event_Value (G : State; I : Event_Index; F : Event_Field) return Integer
   with Pre => I <= Events (G);
   procedure Clear_Events (G : in out State)
   with Post => Events (G) = 0 and Turn (G) = Turn (G)'Old;

   function Landed (G : State) return Boolean;
   function Factions (G : State) return Faction_Count;
   function Player_Of (G : State) return Faction_Index;
   function Faction_Kind (G : State; Slot : Faction_Index) return Faction_Id
   with Pre => Slot < Factions (G);
   --  v0.27.2: the size limit of a side's bases is lower by its Size_Cut (a faction trait: the built-in table gives it
   --  by faction at landing; a faction file's value is set by the host with Set_Size_Cut, -Max_Cut .. Max_Cut; below 0 is a bonus: bases hold that many more)
   function Size_Cut (G : State; Slot : Faction_Index) return Integer
   with Pre => Slot < Factions (G);
   procedure Set_Size_Cut (G : in out State; Slot : Faction_Index; Value : Integer)
   with Pre => Slot < Factions (G);
   --  v0.27.4 unrest. The level (0 easiest .. 5 hardest) sets how many citizens of a base are content; the host sets it from the
   --  game setup (2 when it does not). The sprawl limit is how many bases a side runs without extra restlessness.
   function Difficulty (G : State) return Natural;
   procedure Set_Difficulty (G : in out State; Level : Integer);
   function Content_Citizens (G : State) return Positive;
   function Sprawl_Limit_For (Level, Width, Rows : Natural) return Positive;   --  pure: the formula on a map size
   function Sprawl_Limit (G : State) return Positive;
   function Sprawl_Excess (G : State; Slot : Faction_Index) return Natural;
   --  a side's trait: 0 one more restless per N citizens, 1 one more inspired per N (rounded up), 2 restless fewer in every base
   function Unrest_Trait (G : State; Slot : Faction_Index; Which : Natural) return Natural
   with Pre => Slot < Factions (G) and then Which <= 2;
   procedure Set_Unrest_Trait (G : in out State; Slot : Faction_Index; Which : Natural; Value : Integer)
   with Pre => Slot < Factions (G) and then Which <= 2;
   --  v0.27.5 upkeep and unit support. A facility costs energy a turn (Fac_Upkeep), paid from the reserve after income; when the
   --  reserve cannot pay, a facility of the side is sold at random (half its cost comes back) until it can. Every unit has a
   --  home base; a base supports Free_Units of them for free, each further unit costs Unit_Price minerals a turn from its
   --  production; when the base cannot pay, a unit is disbanded. The rating (-4 .. 3) is a faction trait.
   function Fac_Upkeep (Kind : Integer) return Natural;
   function Free_Units (Rating, Size : Integer) return Natural;
   function Unit_Price (Rating : Integer) return Positive;
   --  v0.28.3 energy budget (see the table in the body): a side splits the energy of its bases into coin, mood and study in steps of 10 %,
   --  no share above its cap (40 .. 100 in steps of 10, 60 at the start; a faction's social setting moves it). Act_Budget sets it for the player.
   procedure Set_Budget_Cap (G : in out State; Slot : Faction_Index; Cap : Integer)
   with Pre => Slot < Factions (G);
   function Support_Rating (G : State; Slot : Faction_Index) return Integer
   with Pre => Slot < Factions (G);
   procedure Set_Support_Rating (G : in out State; Slot : Faction_Index; Value : Integer)
   with Pre => Slot < Factions (G);
   function Upkeep_Bill (G : State; Slot : Faction_Index) return Natural
   with Pre => Slot < Factions (G);
   --  v0.27.6 pollution and planet backlash. A base's chance a turn (in %) is Pollution_Pct (what it gives past its side's clean
   --  allowance, advances known, level, planet rating). A hit lays blight on a tile around the base (its yields are halved) until
   --  field works or a pod clear it; a hit on a base with Blight_Limit blighted tiles is a backlash: growth spreads over tiles
   --  near it, the side's allowance grows by 1 and the planet owes wild life (a hook, nothing spawns). A Filter Marsh cuts it.
   function Pollution_Pct (Over, Known, Level, Planet : Integer) return Natural;
   function Clean_Cap (G : State; Slot : Faction_Index) return Natural
   with Pre => Slot < Factions (G);
   function Study_Rating (G : State; Slot : Faction_Index) return Integer
   with Pre => Slot < Factions (G);
   procedure Set_Study_Rating (G : in out State; Slot : Faction_Index; Value : Integer)
   with Pre => Slot < Factions (G);
   function Planet_Rating (G : State; Slot : Faction_Index) return Integer
   with Pre => Slot < Factions (G);
   procedure Set_Planet_Rating (G : in out State; Slot : Faction_Index; Value : Integer)
   with Pre => Slot < Factions (G);
   function Blight_At (G : State; Tile : Integer) return Boolean;
   function Beasts_Due (G : State) return Natural;
   function Anger (G : State) return Natural;   --  the backlashes of all sides
   procedure Set_Blight_For_Test (G : in out State; Tile : Integer; On : Boolean);
   procedure Set_Improved_For_Test (G : in out State; Tile : Integer; Farmed, Mined : Boolean);
   procedure Pollute_For_Test (G : in out State; Bi : Base_Index);   --  one pollution hit at the base, as if the roll hit
   function Roll_For_Test (G : in out State; Bi : Base_Index) return Boolean;   --  the base's roll for one turn
   --  v0.27.7 wild life (our own rules). Beasts wake in native growth (land and sea) and roam on it. A unit that steps onto
   --  empty land growth at least 2 tiles from every base wakes one with Spawn_Pct (the map's life setting, plus the planet's
   --  anger), the unit stays and keeps its steps; the planet also sends the wild life its backlashes owe it (Beasts_Due) and a
   --  sea beast now and then. Beasts hit adjacent units and bases (a base loses a size, or all its stores at size 1, never
   --  more than once in 10 turns); a unit strikes one by moving onto it. Strength (in eighths, as a unit's strike module Mk
   --  tier times 8): attacker x3, defender x2; a beast is 8 + its brood level, doubled in growth, halved early (turn < 15 on
   --  its own, < 50 against a base). A beast driven off pays 10 x (level + 1) glow seeds (energy).
   Max_Beasts : constant := 16;
   subtype Beast_Index is Positive range 1 .. Max_Beasts;
   subtype Beast_Count is Natural range 0 .. Max_Beasts;
   BF_Id : constant := 0;
   BF_X : constant := 1;
   BF_Y : constant := 2;
   BF_Level : constant := 3;
   BF_Alive : constant := 4;
   BF_Sea : constant := 5;
   subtype Beast_Field is Integer range BF_Id .. BF_Sea;
   --  v0.27.8: settler pods of any side that are alive and at least Min_Age turns old (idle pods: they should found, join a base or go)
   function Idle_Pods (G : State; Min_Age : Natural) return Natural;
   function Beasts (G : State) return Beast_Count;   --  slots in use (a slot may hold a dead beast)
   function Beast_Value (G : State; I : Beast_Index; F : Beast_Field) return Integer
   with Pre => I <= Beasts (G);
   function Beasts_Alive (G : State) return Natural;
   function Wild_Spawned (G : State) return Natural;
   function Wild_Cap (G : State) return Natural;
   function Life_Of (G : State) return Natural;
   function Spawn_Pct (G : State) return Natural;   --  the chance in % that a step onto empty land growth wakes a beast
   function Fight_Pct (G : State; Unit_Id : Natural; Slot : Natural; Unit_Attacks : Boolean) return Natural;   --  the unit's chance in %
   procedure Set_Life_For_Test (G : in out State; Life : Natural);
   procedure Set_Turn_For_Test (G : in out State; Turn : Turn_Number);
   procedure Set_Entry_Spawn_For_Test (G : in out State; On : Boolean);
   procedure Set_Sites_For_Test (G : in out State; On : Boolean);   --  v0.27.8: off = the settler pods of the AI find no founding site
   procedure Set_Unit_Age_For_Test (G : in out State; Id : Natural; Age : Natural);
   procedure Kill_Unit_For_Test (G : in out State; Id : Natural);
   function Pod_Patience return Natural;   --  v0.27.8: turns a settler pod roams before it must found, clean up or join a base
   procedure Place_Beast_For_Test (G : in out State; X, Y : Natural; Level : Natural; Slot : out Natural);
   procedure Kill_Beast_For_Test (G : in out State; Slot : Beast_Index);
   function Roll_Beast_Fight_For_Test (G : in out State; Unit_Id : Natural; Slot : Natural; Unit_Attacks : Boolean) return Boolean;   --  one roll: the unit wins
   function Stock (G : State; Slot : Faction_Index; F : Stock_Field) return Natural
   with Pre => Slot < Factions (G);
   --  Research (v0.24.9). Open: not known yet and its prerequisites are known.
   function Research (G : State; Slot : Faction_Index; F : Research_Field) return Integer
   with Pre => Slot < Factions (G);
   function War (G : State; Slot : Faction_Index; F : War_Field) return Integer
   with Pre => Slot < Factions (G);
   function Knows (G : State; Slot : Faction_Index; A : Advance) return Boolean
   with Pre => Slot < Factions (G);
   function Open (G : State; Slot : Faction_Index; A : Advance) return Boolean
   with Pre => Slot < Factions (G);

   function Units (G : State) return Unit_Count;
   function Unit_Value (G : State; I : Unit_Index; F : Unit_Field) return Integer
   with Pre => I <= Units (G);

   function Bases (G : State) return Base_Count;
   --  v0.25.8: whether field works improved this tile
   function Farmed (G : State; Tile : Integer) return Boolean;
   --  v0.27.0: a standing stone on this tile (a base cannot be founded there)
   function Stone_At (G : State; X, Y : Integer) return Boolean;
   --  tests only (not in the ABI): put a settler pod of a side on a tile
   procedure Place_For_Test (G : in out State; Slot : Faction_Index; X, Y : Natural; Placed : out Boolean;
                             Kind : Unit_Kind := Kind_Pod; Home : Natural := 0);
   procedure Set_Energy_For_Test (G : in out State; Slot : Faction_Index; Energy : Natural)
   with Pre => Slot < Factions (G);
   --  a base changes hands as by capture (its old side's units it supported go to the nearest base of their side)
   procedure Set_Owner_For_Test (G : in out State; Bi : Base_Index; Slot : Faction_Index)
   with Pre => Slot < Factions (G);
   --  v0.29.4, tests only: the base is taken by the side as by a capture in play (Take without the unit that walks in): new name, fresh
   --  build, the offworld rule
   procedure Capture_For_Test (G : in out State; Bi : Base_Index; Slot : Faction_Index)
   with Pre => Slot < Factions (G) and then Bi <= Bases (G);
   --  v0.27.1: native growth on a tile (by position, by tile index); tests only: put a unit back with some steps,
   --  and a one-off fight (scouts of sides 0 and 1; both are gone afterwards)
   function Growth_At (G : State; X, Y : Integer) return Boolean;
   function Growth_Tile (G : State; Tile : Integer) return Boolean;
   procedure Set_Unit_For_Test (G : in out State; Id : Natural; X, Y : Natural; Steps : Natural);
   --  v0.28.2, tests only: a land tile's terrain bits (Terr_*) and whether it carries native growth
   procedure Set_Terrain_For_Test (G : in out State; X, Y : Integer; Bits : Natural);
   procedure Set_Growth_For_Test (G : in out State; X, Y : Integer; On : Boolean);
   --  v0.27.3, tests only: a base's size and food store; a tile's yield (growth and field works ignored)
   procedure Set_Base_For_Test (G : in out State; Bi : Base_Index; Size : Positive; Food : Natural);
   procedure Set_Yield_For_Test (G : in out State; Tile : Integer; N, M, E : Natural);
   --  v0.27.4, tests only: a base's facility bits
   procedure Set_Facs_For_Test (G : in out State; Bi : Base_Index; Facs : Natural)
   with Pre => Facs <= 1023;
   --  v0.28.6, tests only: a raid on the base as if a rival rover made it, and a beast's strike on it
   procedure Raid_For_Test (G : in out State; Bi : Base_Index);
   procedure Hurt_For_Test (G : in out State; Bi : Base_Index);
   --  v0.29.1 the machine brain (our own rules; the weights are TESTING BASELINE, retune before release). One chooser serves Auto, every
   --  machine side, a base's own pick and the player's Pick for me. An option's fitness is a rule weight plus terms; Integer'First means
   --  the option is not allowed now; the best fitness wins and a tie goes to the lower option. Information as the side sees it: a creature
   --  counts only on a tile the side sees now (Sees_Beast).
   function Build_Score (G : State; Bi : Base_Index; K : Build_Kind) return Integer
   with Pre => Bi <= Bases (G);
   function Best_Build (G : State; Bi : Base_Index) return Build_Kind
   with Pre => Bi <= Bases (G);
   function Research_Score (G : State; Slot : Faction_Index; A : Advance) return Integer
   with Pre => Slot < Factions (G);
   function Best_Research (G : State; Slot : Faction_Index) return Integer   --  -1: nothing left to study
   with Pre => Slot < Factions (G);
   function Workers_Wanted (G : State; Slot : Faction_Index) return Natural   --  v0.29.2: workers the side wants now (0 before Soil Lore)
   with Pre => Slot < Factions (G);
   --  v0.29.4: the workers a side keeps even when they have no job (the ones it wants, and one for each four bases or part of four); more stand down
   function Workers_Keep (G : State; Slot : Faction_Index) return Natural
   with Pre => Slot < Factions (G);
   --  v0.29.4: the workers the AI builds up to (the ones it wants, and one for each full four bases)
   function Workers_Target (G : State; Slot : Faction_Index) return Natural
   with Pre => Slot < Factions (G);
   function Sees_Beast (G : State; Slot : Faction_Index; X, Y : Integer; R : Natural) return Boolean
   with Pre => Slot < Factions (G);   --  a creature within R of (X, Y) on a tile the side sees now

   --  v0.30.2 sea start (our own rule; the sea people start on the water): Slot's start units, still unmoved on its landing, go to open
   --  sea instead: every settler pod becomes a sea pod and the scout a sea scout, all on one sea site that is off the polar rows,
   --  has open sea round it and land within three steps, and is as far from the other sides as the map allows; the side sees only
   --  what is round the new site. OK, or Err_Not_Land when the side has no start unit or the map has no such site (the land start
   --  stays), or Err_Bad_Argument when the side already has a base. No random draw: no other side changes.
   procedure Sea_Start (G : in out State; Slot : Faction_Index; Result : out Result_Code)
   with Pre => Landed (G) and then Slot < Factions (G);

   --  v0.29.6: the side knows advance A from now on (a faction that starts with it); its study moves on if it was on A
   --  v0.30.0: the pure cost of the next advance (RES-02): Known the side's own finds, Most the leader's, Turn, difficulty Level, Player
   --  (else a machine side), map Tiles, the study rating and the discovery rate in per cent
   function Adv_Cost_For (Known, Most, Turn, Level : Natural; Player : Boolean; Tiles : Natural; Study : Integer; Rate : Natural) return Natural;
   procedure Set_Rate (G : in out State; Rate : Integer)
   with Pre => Rate in 10 .. 400;
   procedure Grant_Advance (G : in out State; Slot : Faction_Index; A : Advance)
   with Pre => Slot < Factions (G);
   procedure Set_Known_For_Test (G : in out State; Slot : Faction_Index; Known : Natural)
   with Pre => Slot < Factions (G) and then Known < 2 ** Advance_Count;
   procedure Duel_For_Test (G : in out State; AX, AY, DX, DY : Natural; Att_Won : out Boolean);
   function Mined (G : State; Tile : Integer) return Boolean;   --  v0.26.0
   function Ruin (G : State; Tile : Integer) return Boolean;    --  v0.26.6: unsearched ruins on the tile
   function Base_Value (G : State; I : Base_Index; F : Base_Field) return Integer
   with Pre => I <= Bases (G);

   --  Fog of war (v0.21). Explored tiles stay revealed. Visible is the
   --  current sight of that faction's living units and bases (radius 2).
   --  Fog returns 0 unexplored, 1 explored, 2 visible.
   function Fog (G : State; Slot : Faction_Index; Tile : Integer) return Integer
     with Pre => Slot < Factions (G) and then Landed (G);
   function Fog_Count (G : State; Slot : Faction_Index) return Natural
     with Pre => Slot < Factions (G) and then Landed (G);
   function Visible (G : State; Slot : Faction_Index; Tile : Integer) return Boolean
     with Pre => Slot < Factions (G) and then Landed (G);

   --  AC state hash, canonical text v4: FNV-1a of
   --  "[rs,turn,actions,rules,nf,nu,nb," then each faction (with its met
   --  bits since v0.24.4 and known, current, progress since v0.24.9), live unit and base (with size, food, build store
   --  and kind since v0.24.4), then when landed ",f," and each faction's
   --  explored tile indices, then "]". Games that never landed hash as in v2.
   function Hash (G : State) return U32;

private

   type Log_Entry is record
      Turn   : Turn_Number := 1;
      Code   : Integer := 0;
      A, B, C : Integer := 0;
      Result : Result_Code := OK;
   end record;
   type Log_Array is array (Log_Index) of Log_Entry;

   type Event_Entry is record
      Turn : Turn_Number := 1;
      Kind : Event_Kind := Ev_Game_Started;
      A, B : Integer := 0;
   end record;
   type Event_Array is array (Event_Index) of Event_Entry;

   type Unit_Rec is record
      Id      : Natural := 0;
      Faction : Faction_Index := 0;
      Kind    : Unit_Kind := Kind_Pod;
      X, Y    : Natural := 0;
      Moves   : Natural := 0;
      Max     : Natural := 1;
      Alive   : Boolean := False;
      Wins    : Natural := 0;   --  v0.26.4: fights won
      Home    : Natural := 0;   --  v0.27.5: the base that supports it (0 = none)
      Age     : Natural := 0;   --  v0.27.8: turns since it was built (every end of turn adds one)
      Job     : Natural range 0 .. 6 := 0;   --  v0.28.4: a worker's job (T_*)
      Left    : Natural := 0;            --  v0.28.4: turns its job still takes
      Rest    : Natural := 0;            --  v0.28.4: turns it has gone with no job
   end record;
   type Unit_Array is array (Unit_Index) of Unit_Rec;

   type Base_Rec is record
      Id      : Natural := 0;
      Faction : Faction_Index := 0;
      X, Y    : Natural := 0;
      Name    : Natural := 0;
      Size    : Positive := 1;
      Food    : Natural := 0;
      Prod    : Natural := 0;
      Build   : Build_Kind := Kind_Pod;
      Chosen  : Boolean := False;   --  v0.25.1: the player's choice, kept after each unit
      Facs    : Natural range 0 .. 1023 := 0;   --  v0.25.2; bit 2 Dwelling Ring, bit 3 High Terraces (v0.26.9), bit 4 Lantern Hall (v0.27.4)
      Cap_Seen : Natural := 0;  --  v0.26.9: the size limit its full notice was sent for
      Wild_At : Natural := 0;   --  v0.27.7: the turn a beast last hurt it (0 = never); at most one hurt in Wild_Gap turns
      Raided  : Natural := 0;   --  v0.25.3: the turn of the last raid (0 = never)
      Hits    : Natural := 0;   --  v0.25.5: raids it has suffered (each one lengthens its watch)
      Spec    : Natural := 0;   --  v0.27.4: citizens taken off the tiles
      Rioting : Boolean := False;   --  v0.27.4: it rioted at the last turn
      Riot_Run : Natural := 0;  --  v0.27.4: turns it has rioted in a row
      Founded  : Natural := 0;  --  v0.29.6: the turn it was founded
   end record;
   type Base_Array is array (Base_Index) of Base_Rec;

   type Beast_Rec is record
      Id    : Natural := 0;
      Alive : Boolean := False;
      Sea   : Boolean := False;
      X, Y  : Natural := 0;
      Level : Natural range 0 .. 6 := 0;
   end record;
   type Beast_Array is array (Beast_Index) of Beast_Rec;

   type Met_Turns is array (Faction_Index) of Natural;
   type Faction_Rec is record
      Kind   : Faction_Id := 0;
      Energy : Natural := 0;
      Econ   : Natural := 0;
      Psych  : Natural := 0;
      Labs   : Natural := 0;
      Found  : Natural := 0;
      Met    : Natural range 0 .. 2 ** Max_Factions - 1 := 0;
      Met_At : Met_Turns := [others => 0];   --  v0.25.3: the turn each side was met
      Won, Lost, Raids : Natural := 0;      --  v0.25.3: fights won and lost, raids made
      Planets : Natural := 0;               --  v0.25.4: planet events at its bases
      Last_Raid : Natural := 0;             --  v0.25.6: the turn of its last raid (0 = never)
      Taken : Natural := 0;                 --  v0.26.1: rival bases taken
      Bought : Natural := 0;                --  v0.26.5: builds bought with energy
      Ruins : Natural := 0;                 --  v0.26.6: ruins searched
      Known  : Natural range 0 .. 2 ** Advance_Count - 1 := 0;
      Current : Integer range -1 .. Advance_Count - 1 := -1;
      Progress : Natural := 0;
      Cut    : Integer range -6 .. 6 := 0;                 --  v0.27.2: citizens taken off the size limit of its bases (a faction trait)
      Drone_Per  : Natural range 0 .. 99 := 0;   --  v0.27.4: one more restless citizen per this many citizens of a base (0 = none)
      Talent_Per : Natural range 0 .. 99 := 0;   --  v0.27.4: one more inspired citizen per this many, rounded up (0 = none)
      Calm_Trait : Natural range 0 .. 9 := 0;    --  v0.27.4: restless citizens fewer in every base of the side
      Riots  : Natural := 0;                       --  v0.27.4: base-turns its bases spent rioting
      Coin_Pct : Natural range 0 .. 100 := 50;     --  v0.28.3: the budget: per cent of its base energy for the reserve
      Mood_Pct : Natural range 0 .. 100 := 0;      --  v0.28.3: ... for mood (study is the rest)
      Cap_Pct  : Natural range 40 .. 100 := 60;    --  v0.28.3: no share may be above this
      Free   : Natural range 0 .. Advance_Count := 0;   --  v0.30.0: advances it started with (they do not count for its advance cost)
      Study  : Integer range -4 .. 4 := 0;         --  v0.28.5: study rating (a faction trait): each point takes 5 per cent off its advance cost
      Planet : Integer range -3 .. 3 := 0;         --  v0.27.6: planet rating (a faction trait): the harmony factor of the pollution chance
      Blooms : Natural := 0;                       --  v0.27.6: backlashes it has had (each raises its clean allowance)
      Clean_Extra : Natural := 0;                  --  v0.27.6: Filter Marshes it built after its first backlash (each raises the allowance)
      Polluted : Natural := 0;                     --  v0.27.6: pollution hits
      Cleansed : Natural := 0;                     --  v0.27.6: blight tiles cleared
      Spread : Natural := 0;                       --  v0.27.6: tiles its backlashes turned to growth
      Last_Backlash : Natural := 0;                --  v0.27.6: the turn of its last backlash (at most one a turn)
      Support : Integer range -4 .. 3 := 0;        --  v0.27.5: support rating (a faction trait): units free per base and the price of the rest
      Sold   : Natural := 0;                       --  v0.27.5: facilities sold for upkeep
      Disbanded : Natural := 0;                    --  v0.27.5: units disbanded for lack of support
      Driven : Natural := 0;                       --  v0.27.7: beasts its units drove off
      Beast_Lost : Natural := 0;                   --  v0.27.7: units lost to beasts
      Hurt : Natural := 0;                         --  v0.27.7: times beasts hurt its bases
      Glow : Natural := 0;                         --  v0.27.7: glow seeds paid
      Joined : Natural := 0;                       --  v0.27.8: settler pods that joined a base
      Stood : Natural := 0;                        --  v0.27.8: settler pods that stood down
      Escorts : Natural := 0;                      --  v0.27.8: escort steps
      Gave_Up : Natural := 0;                      --  v0.27.8: the turn a settler pod last joined a base or stood down (no site to found)
      Start_Rate : Natural := 0;                   --  v0.28.7: how good its start site was (Site_Rating at landing)
      Help : Natural range 0 .. 2 := 0;            --  v0.28.7: the help a weak start got at landing (extra settler pods)
      Wk_Built : Natural := 0;                     --  v0.28.4: workers built
      Jobs    : Natural := 0;                      --  v0.28.4: tile jobs its workers finished
      Roads   : Natural := 0;                      --  v0.28.4: road tiles its workers laid
      Idled    : Natural := 0;            --  v0.28.4: the turn a worker of the side last stood down (no new worker for Worker_Hold turns)
   end record;
   type Faction_Array is array (Faction_Index) of Faction_Rec;

   type Land_Array is array (AC.Map.Tile_Index) of Boolean;
   type Terr_Array is array (AC.Map.Tile_Index) of Natural range 0 .. 31;
   --  v0.25.6: each land tile's land mass, named by its lowest tile index
   --  (-1 for water); worked out from the map at landing
   type Mass_Array is array (AC.Map.Tile_Index) of Integer range -1 .. AC.Map.Max_Tiles - 1;
   --  v0.25.0: each tile's yields (nutrients, minerals, energy), kept from
   --  the map at landing
   type Yield_Rec is record
      N, M, E : Natural range 0 .. 9 := 0;
   end record;
   type Yield_Table is array (AC.Map.Tile_Index) of Yield_Rec;
   type Occ_Array is array (AC.Map.Tile_Index) of Natural range 0 .. Max_Bases;

   --  Packed explored bits, one word array per faction.
   Fog_Words : constant := AC.Map.Max_Tiles / 32;
   subtype Fog_Word is Natural range 0 .. Fog_Words - 1;
   type Fog_Bits is array (Fog_Word) of U32;
   type Fog_Sides is array (Faction_Index) of Fog_Bits;

   type State is limited record
      Seed      : Integer := 0;
      Rules     : AC.Setup.Rule_Bits := AC.Setup.Standard_Rules;
      Rng       : AC.Random.Generator;
      Turn      : Turn_Number := 1;
      Log       : Log_Array;
      Log_Used  : Log_Count := 0;
      Ev        : Event_Array;
      Ev_Used   : Event_Count := 0;
      Ev_Dropped : Natural := 0;
      Ready     : Boolean := False;
      Width     : Natural range 0 .. AC.Map.Max_Width := 0;
      Rows      : Natural range 0 .. AC.Map.Max_Rows := 0;
      Tiles     : AC.Map.Tile_Count := 0;
      Is_Land   : Land_Array := [others => False];
      Mass      : Mass_Array := [others => -1];
      Farmed    : Land_Array := [others => False];   --  v0.25.8: tiles improved by field works
      Mined     : Land_Array := [others => False];   --  v0.26.0: farmed tiles also mined
      Ruin      : Land_Array := [others => False];   --  v0.26.6: unsearched ruins
      Fungus    : Land_Array := [others => False];   --  v0.27.1: native growth on the tile (costs steps to enter, +50% defence)
      Under     : Yield_Table := [others => (0, 0, 0)];   --  v0.27.1: the tile's yield once its growth is cleared
      Stone     : Land_Array := [others => False];   --  v0.27.0: standing stones (no base can be founded there)
      Blight    : Land_Array := [others => False];   --  v0.27.6: blighted tiles (their yields are halved until cleared)
      Beast     : Beast_Array := [others => <>];   --  v0.27.7: wild beasts
      Beast_N   : Beast_Count := 0;
      Next_Beast : Positive := 1;
      Spawned   : Natural := 0;                      --  v0.27.7: beasts woken so far
      Life      : Natural range 0 .. 2 := 1;         --  v0.27.7: the map's native-life setting
      Sites_Open : Boolean := True;                  --  v0.27.8: whether pods may see founding sites (tests close them to make a full land)
      Entry_Spawn : Boolean := True;                 --  v0.27.7: whether stepping onto growth can wake a beast (tests switch it off)
      Due_X, Due_Y : Natural := 0;                   --  v0.27.7: where the last backlash was (the wild life it owes wakes near)
      Beasts_Due : Natural := 0;                      --  v0.27.6: wild life the backlashes owe the planet (a hook: nothing spawns yet)
      Yld       : Yield_Table := [others => (0, 0, 0)];
      Fog       : Fog_Sides := [others => [others => 0]];
      Base_At   : Occ_Array := [others => 0];
      Side      : Faction_Array := [others => <>];
      Level     : Natural range 0 .. 5 := 2;   --  v0.27.4: difficulty level (content citizens per base = 6 - level, at least 1)
      Rate      : Natural range 10 .. 400 := 100;   --  v0.30.0: the rules' technology discovery rate, per cent of standard (RES-02)
      Side_N    : Faction_Count := 0;
      Player    : Faction_Index := 0;
      U         : Unit_Array := [others => <>];
      U_N       : Unit_Count := 0;
      Next_Id   : Positive := 1;
      B         : Base_Array := [others => <>];
      B_N       : Base_Count := 0;
      Term_Year : Positive range 1 .. 1000 := Default_Term_Year;   --  v0.28.1: the colony's retire year
      Over      : Boolean := False;                    --  v0.28.1: the term has ended
      Why       : Natural range 0 .. 3 := 0;           --  v0.28.1: End_Conquest, End_Term or End_Extinct
      Won_By    : Integer range -1 .. Max_Factions - 1 := -1;   --  v0.28.1: the winning slot
      Terr      : Terr_Array := [others => 0];       --  v0.28.2: Terr_Rough, Terr_River, Terr_Road bits of each tile
      Zone_Stops : Natural := 0;                      --  v0.28.2: AI steps a zone of control refused
      Masts     : Natural := 0;                      --  v0.28.4: Beacon Masts standing (0 lets the wake check skip its scan)
      --  v0.29.4: new fields go at the END, so that the bytes of a v0.29.3 state are the first Legacy_Bytes of this one (AC.Save reads
      --  such a save and sets the two fields below with Set_Legacy_Tail)
      Start_Seed : Integer := 0;           --  the seed of the landing (SAV-03); the game seed unless the host sets it
      Offworld_Mask : Natural := 0;        --  bit S set: side S is an offworld side (the host says so; CAP-04 between it and a human side)
   end record;

end AC.Game;
