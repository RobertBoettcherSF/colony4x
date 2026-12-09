--  The start flow (item 4): the menu screens in their order
--  and the game setup they fill in. The host only draws the current
--  screen and passes the item the player (or Auto) picked; which items
--  are open, which screen comes next and what the setup becomes is
--  decided here. Words never cross: the host has its own label per
--  screen and item.

package AC.Setup with Pure is

   --  Screens, in the order a new game walks them.
   Scr_Title      : constant := 0;   --  main menu
   Scr_Map_Menu   : constant := 1;
   Scr_Size       : constant := 2;
   Scr_Ocean      : constant := 3;
   Scr_Erosion    : constant := 4;
   Scr_Life       : constant := 5;
   Scr_Clouds     : constant := 6;
   Scr_Difficulty : constant := 7;
   Scr_Rules      : constant := 8;
   Scr_Factions   : constant := 9;
   Scr_Landing    : constant := 10;  --  briefing before the first turn
   Scr_Game       : constant := 11;  --  the flow is done; the game runs
   Scr_Custom_Rules : constant := 12;  --  Customize Rules (item 5), after Game Rules
   Scr_Name       : constant := 13;  --  Enter Your Name (item 7), after Choose Your Factions
   subtype Screen is Integer range Scr_Title .. Scr_Name;

   --  Main menu items.
   Title_Start    : constant := 0;   Title_Quick   : constant := 1;
   Title_Scenario : constant := 2;   Title_Load    : constant := 3;
   Title_Multi    : constant := 4;   Title_Credits : constant := 5;
   Title_Exit     : constant := 6;

   --  Map menu items, also the map kind of a setup.
   Map_Random : constant := 0;   Map_Custom : constant := 1;
   Map_Planet : constant := 2;   Map_Huge   : constant := 3;
   Map_File   : constant := 4;
   subtype Map_Kind is Integer range Map_Random .. Map_Huge;

   --  Game rules items.
   Rules_Standard : constant := 0;   --  built-in AC numbers
   Rules_Current  : constant := 1;   --  the player's own alphax.txt
   Rules_Custom   : constant := 2;   --  the toggles of Customize Rules
   subtype Rules_Kind is Integer range Rules_Standard .. Rules_Custom;

   --  Game rule options (item 5), one bit each, in the order of AC's
   --  Customize Rules list. Live ones change the game today; the others
   --  are stored, reported and hashed until their systems arrive.
   Rule_Win_Ascent     : constant := 0;   --  victory by ascent
   Rule_Win_Conquest   : constant := 1;
   Rule_Win_Diplomatic : constant := 2;
   Rule_Win_Economic   : constant := 3;
   Rule_Win_Cooperative : constant := 4;  --  pact partners share a victory
   Rule_Do_Or_Die      : constant := 5;   --  eliminated factions stay out
   Rule_Look_First     : constant := 6;   --  choose where the first base goes
   Rule_Tech_Slow      : constant := 7;   --  slower research
   Rule_Spoils         : constant := 8;   --  steal a tech when taking a base
   Rule_Blind_Research : constant := 9;   --  research by priorities only
   Rule_Rivalry        : constant := 10;  --  more aggressive rivals
   Rule_No_Survey      : constant := 11;  --  world map not visible at start
   Rule_No_Scatter     : constant := 12;  --  pods only at landing sites (live)
   Rule_Bell_Curve     : constant := 13;  --  no random events
   Rule_Time_Warp      : constant := 14;  --  accelerated start
   Rule_Iron_Man       : constant := 15;  --  saving only on exit
   Rule_Random_Persona : constant := 16;  --  random leader personalities
   Rule_Random_Agenda  : constant := 17;  --  random social agendas
   Rule_Count : constant := 18;
   subtype Rule_Id is Integer range 0 .. Rule_Count - 1;
   subtype Rule_Bits is Integer range 0 .. 2 ** Rule_Count - 1;

   --  Standard rules: every victory type, cooperative victory and blind
   --  research on, the rest off (the game's own defaults).
   Standard_Rules : constant := 2#10_0001_1111#;

   function Has_Rule (B : Rule_Bits; R : Rule_Id) return Boolean is
     ((B / 2 ** R) mod 2 = 1);

   --  v0.29.9: whether a side may win by conquest under the rule options. Only a win switch that is on can crown a winner. Ascent,
   --  Conquest, Diplomatic and Economic (bits 0 .. 3) are the win conditions; Conquest is the only one the core plays so far, and it is
   --  the default: with none of the four on it still counts. Allies sharing a victory (bit 4) is not a condition of its own.
   Win_Condition_Bits : constant := 2 ** 4 - 1;
   function Conquest_Active (B : Rule_Bits) return Boolean is
     (Has_Rule (B, Rule_Win_Conquest) or else B mod (Win_Condition_Bits + 1) = 0);

   function Toggle (B : Rule_Bits; R : Rule_Id) return Rule_Bits is
     (if Has_Rule (B, R) then B - 2 ** R else B + 2 ** R)
   with Post => Has_Rule (Toggle'Result, R) = not Has_Rule (B, R);

   --  Customize Rules: one item per rule, then Standard Rules and OK.
   Rule_Item_Standard : constant := Rule_Count;
   Rule_Item_OK       : constant := Rule_Count + 1;

   Size_Custom  : constant := 5;      --  Custom Size: not yet
   Faction_Slots : constant := 14;    --  two sets of seven

   --  Choose Your Factions (item 6): the seven factions of this game
   --  (each slot can take any of the 14), which one the player leads,
   --  Play Selected or Play Random, Info, Change Name, OK and Cancel.
   Fac_OK       : constant := 0;
   Fac_Cancel   : constant := 1;   --  back to the main menu, as AC
   Fac_Selected : constant := 2;   --  play the selected faction
   Fac_Random   : constant := 3;   --  play one of the seven at random
   Fac_Info     : constant := 4;   --  show or hide the faction's profile
   Fac_Name     : constant := 5;   --  the host asks for the new names
   Fac_Slot_0   : constant := 6;   --  6 .. 12: select a slot
   Lineup_Size  : constant := 7;
   Fac_Items    : constant := Fac_Slot_0 + Lineup_Size;

   --  Enter Your Name (item 7): the host shows the name field; OK goes on
   --  to Landing, Cancel back to Choose Your Factions, Change Gender
   --  switches between the male and the female form.
   Name_OK     : constant := 0;
   Name_Cancel : constant := 1;
   Name_Gender : constant := 2;
   Name_Items  : constant := 3;
   Male   : constant := 0;
   Female : constant := 1;
   subtype Gender is Integer range Male .. Female;

   --  Sounds (item 8): the event a menu step makes. The host plays a
   --  sound for each event, found by name among the player's own sound
   --  files (or a soft tone); the words stay with the host.
   Snd_None   : constant := 0;   --  nothing happened (greyed or bad item)
   Snd_Click  : constant := 1;   --  an ordinary menu choice
   Snd_OK     : constant := 2;   --  OK, Play Selected Faction, Landing
   Snd_Cancel : constant := 3;   --  Cancel and Esc
   Snd_Toggle : constant := 4;   --  an option switched (rules, Info, gender)
   Snd_Select : constant := 5;   --  a faction picked (also Play Random)
   Snd_Open   : constant := 6;   --  a window opens (Customize, Change Name)
   Snd_Close  : constant := 7;   --  a host window closes
   subtype Sound_Event is Integer range Snd_None .. Snd_Close;
   Item_Back : constant := -2;   --  Esc, as the flow scripts write it

   subtype Size_Kind is Integer range 0 .. 4;
   subtype Setting is Integer range 0 .. 2;
   subtype Difficulty_Level is Integer range 0 .. 5;  --  easiest .. hardest
   subtype Faction_Id is Integer range 0 .. Faction_Slots - 1;
   subtype Slot is Integer range 0 .. Lineup_Size - 1;
   type Lineup is array (Slot) of Faction_Id;
   --  Which factions the player renamed (one bit per faction); the names
   --  themselves are words and stay with the host.
   subtype Name_Bits is Integer range 0 .. 2 ** Faction_Slots - 1;

   --  The seven of a first game: the original seven (AC's default).
   Default_Lineup : constant Lineup := [0, 1, 2, 3, 4, 5, 6];

   function Distinct (L : Lineup) return Boolean is
     (for all I in Slot => (for all J in Slot => I = J or else L (I) /= L (J)));
   function In_Lineup (L : Lineup; F : Faction_Id) return Boolean is
     (for some I in Slot => L (I) = F);

   --  What the host has: bit 0 the standard planet map, bit 1 the huge
   --  one, bit 2 the player's own rules file (zip mode).
   Cap_Planet : constant := 1;
   Cap_Huge   : constant := 2;
   Cap_Rules  : constant := 4;
   subtype Caps is Integer range 0 .. 7;

   Max_Items : constant := Rule_Count + 2;
   subtype Item is Integer range 0 .. Max_Items - 1;

   type Game_Setup is record
      Map        : Map_Kind := Map_Random;
      Size       : Size_Kind := 2;          --  Standard
      Ocean      : Setting := 1;
      Erosion    : Setting := 1;
      Life       : Setting := 1;
      Clouds     : Setting := 1;
      Difficulty : Difficulty_Level := 0;   --  easiest
      Rules      : Rules_Kind := Rules_Standard;
      Faction    : Faction_Id := 0;         --  the first faction
      Game_Rules : Rule_Bits := Standard_Rules;  --  the Customize Rules toggles
      Factions   : Lineup := Default_Lineup;     --  the seven in this game
      Renamed    : Name_Bits := 0;
      Leader_Gender : Gender := Male;   --  the player's gender (Enter Your Name)
      Own_Name   : Boolean := False;    --  the player typed a name (the words stay with the host)
   end record;

   --  Quick Start before any game: an average world with every default,
   --  the first faction, the easiest level, a random map.
   --  Written out in full (static data in the wasm build: no elaboration
   --  code runs there).
   First_Quick_Start : constant Game_Setup :=
     (Map => Map_Random, Size => 2, Ocean => 1, Erosion => 1, Life => 1,
      Clouds => 1, Difficulty => 0, Rules => Rules_Standard, Faction => 0,
      Game_Rules => Standard_Rules, Factions => [0, 1, 2, 3, 4, 5, 6], Renamed => 0,
      Leader_Gender => Female, Own_Name => False);   --  the first faction's leader is a woman

   subtype Pick_Seed is Integer range 0 .. Integer'Last;

   type Flow is record
      Scr    : Screen := Scr_Title;
      Quick  : Boolean := False;   --  reached Landing through Quick Start
      Setup  : Game_Setup;
      Random : Boolean := False;   --  Play Random Faction is chosen
      Info   : Boolean := False;   --  the faction profile is open
      Seed   : Pick_Seed := 0;     --  for Play Random Faction (host sets it)
   end record;

   --  Setup fields for the host (get and set by number).
   F_Map : constant := 0;  F_Size : constant := 1;  F_Ocean : constant := 2;
   F_Erosion : constant := 3;  F_Life : constant := 4;  F_Clouds : constant := 5;
   F_Difficulty : constant := 6;  F_Rules : constant := 7;  F_Faction : constant := 8;
   F_Game_Rules : constant := 9;
   F_Slot_0 : constant := 10;   --  10 .. 16: the seven factions of the game
   F_Renamed : constant := 17;
   F_Gender  : constant := 18;   --  0 male, 1 female
   F_Own_Name : constant := 19;  --  0 the leader's own name, 1 a name the player typed
   subtype Field is Integer range F_Map .. F_Own_Name;

   --  Results of Choose and Back.
   R_Next     : constant := 0;   --  moved to the next screen
   R_Closed   : constant := 1;   --  the item is greyed out: nothing changed
   R_Bad      : constant := 2;   --  no such item on this screen
   R_Exit     : constant := 3;   --  Exit Game: the host leaves the page
   subtype Choose_Result is Integer range R_Next .. R_Exit;

   function Items (S : Screen) return Natural
   with Post => Items'Result <= Max_Items;

   function Open (F : Flow; C : Caps; I : Integer) return Boolean
   with Post => (if Open'Result then I in 0 .. Items (F.Scr) - 1);

   --  The item Auto takes: the current choice, or the first open item.
   function Default_Item (F : Flow; C : Caps) return Item
   with Post => Default_Item'Result < Integer'Max (1, Items (F.Scr));

   procedure Reset (F : out Flow; Last : Game_Setup)
   with Post => F.Scr = Scr_Title and then not F.Quick and then F.Setup = Last
                and then not F.Random and then not F.Info;

   procedure Choose (F : in out Flow; C : Caps; I : Integer; R : out Choose_Result)
   with Post => (if R /= R_Next then F = F'Old);

   --  Esc: one level back (on the customize screens straight back to
   --  Select Size of Planet, as AC does). The main menu stays.
   procedure Back (F : in out Flow);

   function Get (S : Game_Setup; Fld : Integer) return Integer
   with Pre => Fld in Field;

   --  Set one field; False (and no change) if the value is out of range.
   procedure Set (S : in out Game_Setup; Fld : Integer; V : Integer; Ok : out Boolean)
   with Pre => Fld in Field, Post => (if not Ok then S = S'Old);

   function Valid_Setup (S : Game_Setup; C : Caps) return Boolean;

   --  Put faction F into a slot of the lineup. If F is already in another
   --  slot, the two swap places, so the seven stay distinct. When the
   --  player's faction leaves the lineup, the newcomer takes its place.
   procedure Swap (S : in out Game_Setup; At_Slot : Slot; F : Faction_Id)
   with Pre  => Distinct (S.Factions),
        Post => Distinct (S.Factions) and then S.Factions (At_Slot) = F
                and then (if In_Lineup (S'Old.Factions, S'Old.Faction)
                          then In_Lineup (S.Factions, S.Faction));

   --  The leader's gender of a faction (from the built-in faction numbers).
   function Leader_Gender_Of (F : Faction_Id) return Gender;

   --  The sound event of a step: screen S before the step, item I (or
   --  Item_Back for Esc) and the result of Choose or Back.
   function Sound_Of (S : Screen; I : Integer; R : Integer) return Sound_Event is
     (if I = Item_Back then (if R = R_Next then Snd_Cancel else Snd_None)
      elsif R /= R_Next then Snd_None
      else
        (case S is
            when Scr_Factions =>
              (case I is
                  when Fac_OK | Fac_Selected => Snd_OK,
                  when Fac_Cancel => Snd_Cancel,
                  when Fac_Info => Snd_Toggle,
                  when Fac_Name => Snd_Open,
                  when others => Snd_Select),
            when Scr_Name =>
              (case I is
                  when Name_OK => Snd_OK,
                  when Name_Cancel => Snd_Cancel,
                  when others => Snd_Toggle),
            when Scr_Custom_Rules =>
              (if I = Rule_Item_OK then Snd_OK else Snd_Toggle),
            when Scr_Rules =>
              (if I = Rules_Custom then Snd_Open else Snd_Click),
            when Scr_Landing => Snd_OK,
            when others => Snd_Click));

   --  The slot Play Random Faction takes for a seed.
   function Random_Slot (Seed : Pick_Seed) return Slot;

   --  The rule options a game starts with: Standard rules use the
   --  standard options; Current and Custom use the remembered toggles.
   function Effective_Rules (S : Game_Setup) return Rule_Bits is
     (if S.Rules = Rules_Standard then Standard_Rules else S.Game_Rules);

   --  Whether the rule numbers come from the player's own rules file.
   function Numbers_From_File (S : Game_Setup; C : Caps) return Boolean is
     (S.Rules /= Rules_Standard and then (C / Cap_Rules) mod 2 = 1);

   --  FNV-1a over the fields in Field order.
   function Hash (S : Game_Setup) return U32;

   --  Colony years (v0.28.8, as in the original game): every turn is one year and turn 1 is colony year 1. The colony's term ends in
   --  year 300 on the three easy levels and in year 240 on the three hard ones, the turn limits it has always had. (Until v0.28.7 two
   --  turns made a year and the terms were years 150 and 120.) AC.Game ends a term on the turn that equals the retire year, which is
   --  the year of that turn because Start_Year is 1.
   Start_Year : constant := 1;
   function Year (T : Turn_Number) return Integer is (Start_Year + T - 1);
   function Retire_Year (D : Difficulty_Level) return Integer is
     (if D <= 2 then 300 else 240);

end AC.Setup;
