--  The start flow (item 4): the menu screens in Alien Crossfire's order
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
   Scr_Planetfall : constant := 10;  --  briefing before the first turn
   Scr_Game       : constant := 11;  --  the flow is done; the game runs
   subtype Screen is Integer range Scr_Title .. Scr_Game;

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
   Rules_Custom   : constant := 2;   --  not yet
   subtype Rules_Kind is Integer range Rules_Standard .. Rules_Current;

   Size_Custom  : constant := 5;      --  Custom Size: not yet
   Faction_Slots : constant := 14;    --  7 SMAC + 7 Crossfire

   subtype Size_Kind is Integer range 0 .. 4;
   subtype Setting is Integer range 0 .. 2;
   subtype Difficulty_Level is Integer range 0 .. 5;  --  easiest .. hardest
   subtype Faction_Id is Integer range 0 .. Faction_Slots - 1;

   --  What the host has: bit 0 the standard planet map, bit 1 the huge
   --  one, bit 2 the player's own rules file (SMAC mode).
   Cap_Planet : constant := 1;
   Cap_Huge   : constant := 2;
   Cap_Rules  : constant := 4;
   subtype Caps is Integer range 0 .. 7;

   Max_Items : constant := 7;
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
      Faction    : Faction_Id := 0;         --  the first faction (Gaians)
   end record;

   --  Quick Start before any game: an average world with every default,
   --  the first faction, the easiest level, a random map.
   --  Written out in full (static data in the wasm build: no elaboration
   --  code runs there).
   First_Quick_Start : constant Game_Setup :=
     (Map => Map_Random, Size => 2, Ocean => 1, Erosion => 1, Life => 1,
      Clouds => 1, Difficulty => 0, Rules => Rules_Standard, Faction => 0);

   type Flow is record
      Scr   : Screen := Scr_Title;
      Quick : Boolean := False;   --  reached Planetfall through Quick Start
      Setup : Game_Setup;
   end record;

   --  Setup fields for the host (get and set by number).
   F_Map : constant := 0;  F_Size : constant := 1;  F_Ocean : constant := 2;
   F_Erosion : constant := 3;  F_Life : constant := 4;  F_Clouds : constant := 5;
   F_Difficulty : constant := 6;  F_Rules : constant := 7;  F_Faction : constant := 8;
   subtype Field is Integer range F_Map .. F_Faction;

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
   with Post => F.Scr = Scr_Title and then not F.Quick and then F.Setup = Last;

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

   --  FNV-1a over the fields in Field order.
   function Hash (S : Game_Setup) return U32;

   --  Mission years: turn 1 is M.Y. 2100 (Planetfall). Mandatory
   --  retirement is M.Y. 2500 on the three easy levels and 2400 on the
   --  three hard ones.
   Start_Year : constant := 2100;
   function Year (T : Turn_Number) return Integer is (Start_Year - 1 + T);
   function Retire_Year (D : Difficulty_Level) return Integer is
     (if D <= 2 then 2500 else 2400);

end AC.Setup;
