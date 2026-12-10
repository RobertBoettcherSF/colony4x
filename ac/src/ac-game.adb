with AC.Faction_File.Builtin;
with AC.Hash;
with Interfaces;
use type Interfaces.Unsigned_32;

package body AC.Game is

   DX : constant array (0 .. 7) of Integer := [2, -2, 0, 0, 1, 1, -1, -1];
   DY : constant array (0 .. 7) of Integer := [0, 0, 2, -2, 1, -1, 1, -1];

   procedure Push_Event (G : in out State; Kind : Event_Kind; A, B : Integer) is
   begin
      if G.Ev_Used < Event_Capacity then
         G.Ev_Used := G.Ev_Used + 1;
         G.Ev (G.Ev_Used) := (Turn => G.Turn, Kind => Kind, A => A, B => B);
      elsif G.Ev_Dropped < Natural'Last then
         G.Ev_Dropped := G.Ev_Dropped + 1;
      end if;
   end Push_Event;

   function Wrap_X (G : State; X : Integer) return Natural is
      W : constant Integer := Integer'Max (1, G.Width);
   begin
      return Natural ((X mod W + W) mod W);
   end Wrap_X;

   function Tile (G : State; X, Y : Integer) return Integer is
      Xw : constant Natural := Wrap_X (G, X);
   begin
      if G.Width < 2 or else Y < 0 or else Y >= G.Rows then
         return -1;
      end if;
      if (Xw + Y) mod 2 /= 0 then
         return -1;
      end if;
      return Y * (G.Width / 2) + Xw / 2;
   end Tile;

   function On_Land (G : State; X, Y : Integer) return Boolean is
      I : constant Integer := Tile (G, X, Y);
   begin
      return I >= 0 and then G.Is_Land (I);
   end On_Land;

   --  v0.29.6 sea expansion: open sea is a sea tile without native growth; a sea base stands on a sea tile
   function Sea_Open (G : State; X, Y : Integer) return Boolean is
     (Tile (G, X, Y) >= 0 and then not G.Is_Land (Tile (G, X, Y)) and then not G.Fungus (Tile (G, X, Y)));
   --  v0.30.2: the units on a sea hull (a sea pod, a sea scout)
   function Sea_Hull (K : Integer) return Boolean is (K = Kind_Sea_Pod or else K = Kind_Sea_Scout);
   --  a tile a unit of this kind may stand on: a sea hull on open sea or a base, any other unit on land
   function Kind_Ground (G : State; K : Integer; X, Y : Integer) return Boolean is
     (if Sea_Hull (K) then Sea_Open (G, X, Y) or else (Tile (G, X, Y) >= 0 and then G.Base_At (Tile (G, X, Y)) /= 0)
      else On_Land (G, X, Y));
   --  open sea beside the tile
   function Coastal (G : State; X, Y : Integer) return Boolean is
     (for some D in 0 .. 7 => Sea_Open (G, X + DX (D), Y + DY (D)));

   function Dist (G : State; X1, Y1, X2, Y2 : Integer) return Natural is
      W  : constant Integer := Integer'Max (1, G.Width);
      AX : constant Integer := Wrap_X (G, X1);
      BX : constant Integer := Wrap_X (G, X2);
      DX0 : Integer := abs (AX - BX);
      DY0 : constant Integer := abs (Y1 - Y2);
   begin
      if DX0 > W - DX0 then
         DX0 := W - DX0;
      end if;
      return Natural ((DX0 + DY0) / 2);
   end Dist;

   function Adjacent (G : State; X1, Y1, X2, Y2 : Integer) return Boolean is
      D : constant Natural := Dist (G, X1, Y1, X2, Y2);
   begin
      return D = 1;
   end Adjacent;


   --  v0.27.7 wild life: where the beasts stand
   function Beast_At (G : State; X, Y : Integer) return Natural is
      XW : constant Natural := Wrap_X (G, X);
   begin
      for I in 1 .. G.Beast_N loop
         if G.Beast (I).Alive and then G.Beast (I).X = XW and then G.Beast (I).Y = Y then
            return I;
         end if;
      end loop;
      return 0;
   end Beast_At;

   --  TESTING BASELINE, retune before release
   Wild_Guard_Reach : constant := 4;    --  the AI guards a base with a beast this close
   Wild_Fight_Min   : constant := 50;   --  the AI strikes a beast at this chance (%) or better

   function Beast_Within (G : State; X, Y : Integer; R : Natural) return Boolean is
   begin
      for I in 1 .. G.Beast_N loop
         if G.Beast (I).Alive and then Dist (G, G.Beast (I).X, G.Beast (I).Y, X, Y) <= R then
            return True;
         end if;
      end loop;
      return False;
   end Beast_Within;

   --  v0.29.1 information as the side sees it: a creature within R of (X, Y) that stands on a tile the side sees now (a unit or base of
   --  its own within sight). The machine brain and the guard moves ask this, never Beast_Within.
   function Sees_Beast (G : State; Slot : Faction_Index; X, Y : Integer; R : Natural) return Boolean is
   begin
      for I in 1 .. G.Beast_N loop
         if G.Beast (I).Alive and then Dist (G, G.Beast (I).X, G.Beast (I).Y, X, Y) <= R
           and then Visible (G, Slot, Tile (G, G.Beast (I).X, G.Beast (I).Y))
         then
            return True;
         end if;
      end loop;
      return False;
   end Sees_Beast;

   function Base_Within (G : State; X, Y : Integer; R : Natural) return Boolean is
   begin
      for I in 1 .. G.B_N loop
         if Dist (G, G.B (I).X, G.B (I).Y, X, Y) <= R then
            return True;
         end if;
      end loop;
      return False;
   end Base_Within;

   function Unit_Ix (G : State; Id : Natural) return Natural is
   begin
      for I in 1 .. G.U_N loop
         if G.U (I).Alive and then G.U (I).Id = Id then
            return I;
         end if;
      end loop;
      return 0;
   end Unit_Ix;

   --  v0.28.4: a scout or rover is armed; settler pods and workers are not
   function Armed (K : Integer) return Boolean is (K = Kind_Scout or else K = Kind_Rover or else K = Kind_Sea_Scout);

   --  armed units (scouts and rovers) of the base's side standing on the base
   function Armed_Home (G : State; Bi : Base_Index) return Natural is
      N : Natural := 0;
   begin
      for I in 1 .. G.U_N loop
         if G.U (I).Alive and then Armed (G.U (I).Kind) and then G.U (I).Faction = G.B (Bi).Faction
           and then G.U (I).X = G.B (Bi).X and then G.U (I).Y = G.B (Bi).Y
         then
            N := N + 1;
         end if;
      end loop;
      return N;
   end Armed_Home;

   Sight_Unit : constant := 2;
   Sight_Base : constant := 2;

   --  v0.24.4 base growth and building (our own numbers, rough on purpose).
   Spacing     : constant := 3;   --  pods look for ground this far from any base
   Pod_Patience_Turns : constant := 3;   --  v0.27.8 TESTING BASELINE: a pod this many turns old settles: it founds, cleans up or joins a base
   Pod_Hold : constant := 15;   --  v0.27.8: turns without a new pod after one gave up
   Min_Found_Dist : constant := 2;   --  v0.26.7: a base is never founded closer than this to another
   Max_Size    : constant := 127;   --  v0.26.9: no size limit once a High Terraces stands; the size limit below stops a base
   --  v0.26.9 size limit and its facilities: one table of values
   --  TESTING BASELINE, retune before release
   Base_Limit    : constant := 7;     --  citizens a base holds without a facility
   Ring_Add      : constant := 7;     --  added in a base by a Dwelling Ring
   Ring_Cost     : constant := 60;    --  production of a Dwelling Ring
   Terraces_Cost : constant := 120;   --  production of High Terraces (they lift the limit)
   Max_Cut       : constant := 6;     --  v0.27.2: the most a faction trait can take off the limit (a base holds at least 1)
   --  v0.27.1 native growth: one table of values
   --  TESTING BASELINE, retune before release
   Steps_Per_Move : constant := 3;     --  a move is kept in thirds
   Growth_Moves   : constant := 3;     --  moves it costs to enter a growth tile (9 steps); fewer left: one chance try
   Growth_Def_Num : constant := 3;     --  a defender in growth: strength x 3 / 2 against another side
   Growth_Def_Den : constant := 2;
   --  v0.27.3 faithful growth: one table of values
   --  TESTING BASELINE, retune before release
   Food_Eat      : constant := 2;     --  nutrients each citizen eats a turn
   Grow_Per      : constant := 10;    --  a growth needs (size + 1) x this in store
   Food_Weight   : constant := 3;     --  how much a worked tile's nutrients weigh against 2 x minerals + energy
   Hungry_Weight : constant := 9;     --  the same when the base would not feed itself (the governor works food tiles)
   Food_Margin   : constant := 1;     --  a base is hungry while its nutrients less what it eats are below this
   --  v0.27.4 unrest: one table of values
   --  TESTING BASELINE, retune before release
   Content_Top   : constant := 6;     --  citizens of a base that are content at level 0; one fewer per level
   Min_Content   : constant := 1;     --  never fewer content than this
   Default_Level : constant := 2;     --  the level when the host sets none (4 content)
   Hall_Cost     : constant := 40;    --  production of a Lantern Hall
   Hall_Calm     : constant := 2;     --  restless citizens a Lantern Hall calms in its base
   Police_Calm   : constant := 1;     --  restless citizens an armed unit of the side at home calms (at most one counts)
   Sprawl_Level  : constant := 8;     --  sprawl limit = (this - level) x Sprawl_Mult x map root / Sprawl_Den, the root in tenths
   Sprawl_Mult   : constant := 4;
   Sprawl_Den    : constant := 20;
   Sprawl_Area   : constant := 3200;  --  the map size (width x rows) whose root is 1.0
   Sprawl_Brake  : constant := 2;     --  the AI sends no more settlers once its bases are this far past the sprawl limit
   --  v0.27.5 upkeep and support: one table of values
   --  TESTING BASELINE, retune before release
   Upkeep_Greenhouse : constant := 1;   --  energy a turn each facility costs
   Upkeep_Study_Hall : constant := 1;
   Upkeep_Hall       : constant := 1;   --  the Lantern Hall
   Upkeep_Ring       : constant := 2;
   Upkeep_Terraces   : constant := 4;
   Sale_Div          : constant := 2;
   Hall_Turns        : constant := 10;  --  turns of shortfall the reserve must carry for a Lantern Hall past the income   --  a sold facility brings back its cost / this
   --  v0.27.6 pollution: one table of values
   --  TESTING BASELINE, retune before release
   Upkeep_Marsh      : constant := 2;   --  Filter Marsh
   Marsh_Cost        : constant := 50;
   --  v0.28.6 the first wave of facilities: one table of values (our own rules)
   --  TESTING BASELINE, retune before release
   Exchange_Cost     : constant := 40;   --  production of a Trade Exchange: the base's coin energy plus half of it and 1 (none without a coin share)
   Forge_Cost        : constant := 60;   --  a Forge: the base's gross production plus a quarter and 1
   Bulwark_Cost      : constant := 40;   --  a Bulwark: defenders on the base twice as strong, a raid or a beast costs no size
   Drill_Cost        : constant := 50;   --  a Drill Yard: armed units built there start as veterans
   Upkeep_Exchange   : constant := 1;
   Upkeep_Forge      : constant := 2;
   Upkeep_Bulwark    : constant := 1;
   Upkeep_Drill      : constant := 1;
   Exchange_Size     : constant := 4;    --  the AI builds a Trade Exchange from this size when it would add 2 energy or more
   Forge_Size        : constant := 5;    --  a Forge from this size when the base makes 6 minerals or more and does not pollute
   Forge_Prod        : constant := 6;
   Drill_Size        : constant := 4;    --  a Drill Yard from this size once its side is at war (or the base was raided)
   Clean_Base        : constant := 8;   --  a side's clean allowance at the start (+1 per backlash, +1 per marsh after the first); tuned down from 16 after test
   Impr_Div          : constant := 8;   --  improved tiles around a base (worked ones twice) count 1 in this many
   Pollute_Scale     : constant := 300;
   Level_Factor_Easy : constant := 3;   --  levels 0 to 3
   Level_Factor_Hard : constant := 5;   --  levels 4 and 5
   Life_Setting      : constant := 1;   --  the native-life setting (no setup item yet): the chance is times (this + 1)
   Blight_Limit      : constant := 3;   --  blighted tiles around a base that turn its next hit into a backlash
   Spread_Tiles      : constant := 2;   --  tiles a backlash turns to growth: this + the life setting
   Pollute_Care      : constant := 5;   --  the AI prefers clean-up and food work from this chance (%)
   Pod_Cost    : constant := 32;
   Scout_Cost  : constant := 10;
   Rover_Cost  : constant := 14;  --  v0.24.9

   function Known_Count (Bits : Natural) return Natural is
      N : Natural := 0;
      V : Natural := Bits;
   begin
      while V > 0 loop
         N := N + V mod 2;
         V := V / 2;
      end loop;
      return N;
   end Known_Count;

   function Bit_Set (Bits : Natural; A : Advance) return Boolean is ((Bits / 2 ** A) mod 2 = 1);


   --  v0.30.0 research cost (RES-02), the original's steps in our own words and integers. E is the count of advances the side has found itself
   --  (not the ones it started with) scaled by Tree_Ratio, because our list is a seventh of the original's: 1. a base figure that is 8 + 4 x difficulty
   --  for a player (difficulty 1 .. 5) and 29 - 3 x difficulty for a machine side, at most 12 + E; 2. add E less one eighth of the turn (not below
   --  0, not above the base figure); 3. the sum is the figure; 4. take off a catch-up for lagging behind the leader: (leader's E - E) / 5 rounded
   --  up (a machine side divides by 8 .. 3 with the level), but at most 30 per cent of the figure plus 1 (a machine side 0 .. 50 per cent plus 1);
   --  5. multiply by E (at least 1); 6. scale by the map size (75 + 25 x tiles / 3200 per cent, at most 200), by 100 / the rules' discovery
   --  rate, by the faction's study rating (100 - 5 per point, per cent) and by Cost_Unit, the size of our lab points against the original's.
   Tree_Ratio  : constant := 7;
   Cost_Unit   : constant := 18;   --  per cent
   Size_Base   : constant := 75;
   Size_Step   : constant := 25;
   Size_Std    : constant := 3200;   --  tiles of a standard world
   Size_Top    : constant := 200;
   Study_Step  : constant := 5;
   Ease_Turns  : constant := 8;
   Catch_Step  : constant := 5;
   Diff_Of_Level : constant array (0 .. 5) of Positive := [1, 2, 3, 3, 4, 5];   --  the original's six levels share five difficulty steps
   Ai_Divisor    : constant array (1 .. 5) of Positive := [8, 7, 5, 4, 3];
   Ai_Catch_Pct  : constant array (1 .. 5) of Natural := [0, 12, 25, 37, 50];

   function Adv_Cost_For (Known, Most, Turn, Level : Natural; Player : Boolean; Tiles : Natural; Study : Integer; Rate : Natural) return Natural is
      D     : constant Positive := Diff_Of_Level (Integer'Min (5, Level));
      E     : constant Natural := Known * Tree_Ratio;
      M     : constant Natural := Natural'Max (Known, Most) * Tree_Ratio;
      Raw   : constant Natural := (if Player then 4 * D + 8 else 29 - 3 * D);
      S1    : constant Natural := Natural'Min (Raw, 12 + E);
      S2    : constant Natural := Natural'Min (S1, Natural'Max (0, E - Turn / Ease_Turns));
      S3    : constant Natural := S1 + S2;
      Lag   : constant Natural := (M - E + (if Player then Catch_Step else Ai_Divisor (D)) - 1) / (if Player then Catch_Step else Ai_Divisor (D));
      Cap   : constant Natural := (S3 * (if Player then 30 else Ai_Catch_Pct (D)) + 50) / 100 + 1;
      S4    : constant Natural := S3 - Natural'Min (Lag, Cap);
      S5    : constant Natural := Natural'Max (1, E) * S4;
      Size  : constant Natural := Natural'Min (Size_Top, Size_Base + Size_Step * Tiles / Size_Std);
   begin
      return Natural'Max (1, S5 * Size / 100 * 100 / Natural'Max (10, Rate) * (100 - Study_Step * Study) / 100 * Cost_Unit / 100);
   end Adv_Cost_For;

   --  step 6 alone, in per cent (map size, discovery rate, study rating, Cost_Unit)
   function Adv_Scale (G : State; Slot : Faction_Index) return Natural is
     (Natural'Min (Size_Top, Size_Base + Size_Step * G.Tiles / Size_Std) * (100 - Study_Step * G.Side (Slot).Study) / 100 * 100 / Natural'Max (10, G.Rate)
      * Cost_Unit / 100);
   function Known_Own (G : State; Slot : Faction_Index) return Natural is
     (Natural'Max (0, Known_Count (G.Side (Slot).Known) - G.Side (Slot).Free));
   function Most_Known (G : State) return Natural is
      M : Natural := 0;
   begin
      for S in 0 .. G.Side_N - 1 loop
         M := Natural'Max (M, Known_Own (G, S));
      end loop;
      return M;
   end Most_Known;
   --  Every side pays the player's figure: a level is harder for all, and the machine side's cheaper figure (a handicap that grows with the
   --  level) waits for the level effects item (R21, DIF-03); Adv_Cost_For has it ready.
   function Adv_Cost (G : State; Slot : Faction_Index) return Natural is
     (Adv_Cost_For (Known_Own (G, Slot), Most_Known (G), G.Turn, G.Level, True, G.Tiles, G.Side (Slot).Study, G.Rate));

   function Is_Open (Bits : Natural; A : Advance) return Boolean is
     (not Bit_Set (Bits, A)
      and then (Prereq (A, 1) < 0 or else Bit_Set (Bits, Prereq (A, 1)))
      and then (Prereq (A, 2) < 0 or else Bit_Set (Bits, Prereq (A, 2))));

   --  The AI's pick: the first open advance in its order of preference
   --  (the rover and the production advances first), -1 when none is left.
   --  v0.30.0: the food advances (Tide Reading, then Hydro Culture, +1 food in every base) come right after Soil Lore; with the new
   --  research pace (about 4 advances by turn 100, not 6) the bases of a side stayed at size 2 for 100 turns when food came 8th (seed 1,
   --  the player's side: 0 workers in 150 turns, as a base builds them from size 3), and with it 6 workers
   AI_Order : constant array (1 .. Advance_Count) of Advance := [0, 2, 1, 5, 4, 12, 7, 3, 6, 10, 9, 8, 11];

   --  v0.27.2: a side whose bases hold fewer citizens (Ring_First) goes for the advance of the Dwelling Ring
   --  (and the ones it needs) before anything else
   --  v0.28.5: the first open advance on the way to A (A itself when it is open), -1 when A is known
   function Toward (Bits : Natural; A : Advance) return Integer is
      R : Integer;
   begin
      if Bit_Set (Bits, A) then
         return -1;
      elsif Is_Open (Bits, A) then
         return A;
      end if;
      for K in 1 .. 2 loop
         if Prereq (A, K) >= 0 then
            R := Toward (Bits, Prereq (A, K));
            if R >= 0 then
               return R;
            end if;
         end if;
      end loop;
      return -1;
   end Toward;


   function Grow_At (Size : Positive) return Natural is ((Size + 1) * Grow_Per);

   procedure Tile_XY (G : State; I : Integer; X, Y : out Integer) is
      W2 : constant Integer := Integer'Max (1, G.Width / 2);
   begin
      Y := I / W2;
      X := 2 * (I mod W2) + Y mod 2;
   end Tile_XY;

   function Fog_On (G : State; Slot : Faction_Index; I : Integer) return Boolean is
      W : constant Fog_Word := I / 32;
      B : constant U32 := Interfaces.Shift_Left (1, I mod 32);
   begin
      if I < 0 or else I >= G.Tiles then
         return False;
      end if;
      return (G.Fog (Slot) (W) and B) /= 0;
   end Fog_On;

   procedure Mark_Fog (G : in out State; Slot : Faction_Index; I : Integer) is
      W : Fog_Word;
      B : U32;
   begin
      if I < 0 or else I >= G.Tiles then
         return;
      end if;
      W := I / 32;
      B := Interfaces.Shift_Left (1, I mod 32);
      G.Fog (Slot) (W) := G.Fog (Slot) (W) or B;
   end Mark_Fog;

   procedure Reveal_Around
     (G : in out State; Slot : Faction_Index; X, Y : Integer; Radius : Natural)
   is
      I, NX, NY : Integer;
   begin
      for DY0 in (-2) * Integer (Radius) .. 2 * Integer (Radius) loop
         for DX0 in (-2) * Integer (Radius) .. 2 * Integer (Radius) loop
            NX := X + DX0;
            NY := Y + DY0;
            if Dist (G, X, Y, NX, NY) <= Radius then
               I := Tile (G, NX, NY);
               if I >= 0 then
                  Mark_Fog (G, Slot, I);
               end if;
            end if;
         end loop;
      end loop;
   end Reveal_Around;

   procedure Refresh_Fog (G : in out State) is
   begin
      if not G.Ready then
         return;
      end if;
      for I in 1 .. G.U_N loop
         if G.U (I).Alive then
            Reveal_Around (G, G.U (I).Faction, G.U (I).X, G.U (I).Y, Sight_Unit);
         end if;
      end loop;
      for I in 1 .. G.B_N loop
         Reveal_Around (G, G.B (I).Faction, G.B (I).X, G.B (I).Y, Sight_Base);
      end loop;
   end Refresh_Fog;

   --  v0.25.0 yields. A base works its own tile (which gives at least 1 of
   --  each kind) and, for each size step, one of the eight neighbours: the
   --  best by 3 x nutrients + 2 x minerals + energy, the first direction on
   --  a tie, never a tile with another base on it. Its food, production and
   --  study a turn are the sums over the worked tiles.
   function Centre (Y : Yield_Rec) return Yield_Rec is
     ((N => Natural'Max (1, Y.N), M => Natural'Max (1, Y.M), E => Natural'Max (1, Y.E)));

   --  v0.27.4: a citizen taken off the tiles (a specialist) works none; never more than the base holds
   function Spec_Of (B : Base_Rec) return Natural is (Natural'Min (B.Spec, B.Size));

   function Pick_Mask (G : State; Bi : Base_Index; Wn : Integer; Spec : Natural) return Natural is
      B : constant Base_Rec := G.B (Bi);
      Mask : Natural := 1;
      Best, Best_Dir, T, V : Integer;
   begin
      for Step in 1 .. Integer'Min (B.Size - Spec, 8) loop
         Best := -1;
         Best_Dir := -1;
         for D in 0 .. 7 loop
            if (Mask / 2 ** (D + 1)) mod 2 = 0 then
               T := Tile (G, B.X + DX (D), B.Y + DY (D));
               if T >= 0 and then G.Base_At (T) = 0 then
                  V := Wn * G.Yld (T).N + 2 * G.Yld (T).M + G.Yld (T).E;
                  if V > Best then
                     Best := V;
                     Best_Dir := D;
                  end if;
               end if;
            end if;
         end loop;
         exit when Best_Dir < 0;
         Mask := Mask + 2 ** (Best_Dir + 1);
      end loop;
      return Mask;
   end Pick_Mask;

   --  the nutrients of the tiles in a mask (the base's own tile gives at least 1), and what a base adds besides
   function Mask_Nutrients (G : State; Bi : Base_Index; Mask : Natural) return Natural is
      B : constant Base_Rec := G.B (Bi);
      T : Integer := Tile (G, B.X, B.Y);
      N : Natural := (if T >= 0 then Natural'Max (1, G.Yld (T).N) else 1);
   begin
      for D in 0 .. 7 loop
         if (Mask / 2 ** (D + 1)) mod 2 = 1 then
            T := Tile (G, B.X + DX (D), B.Y + DY (D));
            if T >= 0 then
               N := N + G.Yld (T).N;
            end if;
         end if;
      end loop;
      return N;
   end Mask_Nutrients;

   function Food_Bonus (G : State; Bi : Base_Index) return Natural is
     ((if Bit_Set (G.Side (G.B (Bi).Faction).Known, Adv_Food) then 1 else 0) + (if G.B (Bi).Facs mod 2 = 1 then 2 else 0));

   --  v0.27.3: the governor (every side's bases) works the best tiles by 3 x nutrients + 2 x minerals + energy, but a base that
   --  would not feed itself that way works food tiles first
   function Worked_Mask_S (G : State; Bi : Base_Index; Spec : Natural) return Natural is
      Std : constant Natural := Pick_Mask (G, Bi, Food_Weight, Spec);
      Eat : constant Integer := Food_Eat * G.B (Bi).Size;
      Fed : constant Integer := Mask_Nutrients (G, Bi, Std) + Food_Bonus (G, Bi) - Eat;
   begin
      if Fed >= Food_Margin then
         return Std;
      end if;
      declare
         Hungry : constant Natural := Pick_Mask (G, Bi, Hungry_Weight, Spec);
      begin
         return (if Mask_Nutrients (G, Bi, Hungry) > Mask_Nutrients (G, Bi, Std) then Hungry else Std);
      end;
   end Worked_Mask_S;

   function Worked_Mask (G : State; Bi : Base_Index) return Natural is (Worked_Mask_S (G, Bi, Spec_Of (G.B (Bi))));

   type Sums is record
      N, M, E : Natural := 0;
   end record;

   function Gathered_S (G : State; Bi : Base_Index; Spec : Natural) return Sums is
      B : constant Base_Rec := G.B (Bi);
      Mask : constant Natural := Worked_Mask_S (G, Bi, Spec);
      T : Integer;
      C : Yield_Rec;
      N, M, E : Natural;
   begin
      T := Tile (G, B.X, B.Y);
      C := (if T >= 0 then Centre (G.Yld (T)) else (1, 1, 1));
      N := C.N;
      M := C.M;
      E := C.E;
      for D in 0 .. 7 loop
         if (Mask / 2 ** (D + 1)) mod 2 = 1 then
            T := Tile (G, B.X + DX (D), B.Y + DY (D));
            if T >= 0 then
               if G.Blight (T) then   --  v0.27.6: blight halves what the tile gives
                  N := N + G.Yld (T).N / 2;
                  M := M + G.Yld (T).M / 2;
                  E := E + G.Yld (T).E / 2;
               else
                  N := N + G.Yld (T).N;
                  M := M + G.Yld (T).M;
                  E := E + G.Yld (T).E;
               end if;
            end if;
         end if;
      end loop;
      return (N => N, M => M, E => E);
   end Gathered_S;

   function Gathered (G : State; Bi : Base_Index) return Sums is (Gathered_S (G, Bi, Spec_Of (G.B (Bi))));

   --  v0.27.3: each citizen eats 2 nutrients; the rate is what is left, and it can be below 0
   function Food_Rate (G : State; Bi : Base_Index) return Integer is
     (Gathered (G, Bi).N + Food_Bonus (G, Bi) - Food_Eat * G.B (Bi).Size);
   function Food_Rate_S (G : State; Bi : Base_Index; Spec : Natural) return Integer is
     (Gathered_S (G, Bi, Spec).N + Food_Bonus (G, Bi) - Food_Eat * G.B (Bi).Size);
   --  v0.25.2 facilities (v0.28.6: kinds 11 to 14 too): which build kinds are facilities, their bit in a base's Facs and whether a base has one
   function Is_Fac (K : Integer) return Boolean is
     (K = Fac_Greenhouse or else K = Fac_Study_Hall or else K = Fac_Ring or else K = Fac_Terraces or else K = Fac_Hall
      or else K = Fac_Marsh or else K in Fac_Exchange .. Fac_Drill);
   function Fac_Bit (K : Build_Kind) return Natural is
     (case K is when Fac_Greenhouse => 1, when Fac_Study_Hall => 2, when Fac_Ring => 4, when Fac_Terraces => 8, when Fac_Hall => 16,
                when Fac_Marsh => 32, when Fac_Exchange => 64, when Fac_Forge => 128, when Fac_Bulwark => 256, when others => 512)
   with Pre => Is_Fac (K);
   function Has_Fac (B : Base_Rec; K : Build_Kind) return Boolean is ((B.Facs / Fac_Bit (K)) mod 2 = 1)
   with Pre => Is_Fac (K);
   --  v0.27.5 unit support (see the table): the minerals a base gathers, the units it supports, and what the rest cost
   function Plain_Prod (G : State; Bi : Base_Index) return Natural is
     (Gathered (G, Bi).M + (if Bit_Set (G.Side (G.B (Bi).Faction).Known, Adv_Prod) then 1 else 0));
   --  v0.28.6 Forge: a quarter of the base's plain gross production and 1 more
   function Forge_Of (G : State; Bi : Base_Index) return Natural is
     (if Has_Fac (G.B (Bi), Fac_Forge) then Plain_Prod (G, Bi) / 4 + 1 else 0);
   function Gross_Prod (G : State; Bi : Base_Index) return Natural is (Plain_Prod (G, Bi) + Forge_Of (G, Bi));

   function Free_Units (Rating, Size : Integer) return Natural is
     (case Rating is when Integer'First .. -3 => 0, when -2 | -1 => 1, when 0 => 2, when 1 => 3, when 2 => 4,
                     when others => Integer'Max (4, Size));
   function Unit_Price (Rating : Integer) return Positive is (if Rating <= -4 then 2 else 1);

   function Supported (G : State; Bi : Base_Index) return Natural is
      N : Natural := 0;
   begin
      for I in 1 .. G.U_N loop
         if G.U (I).Alive and then G.U (I).Home = G.B (Bi).Id and then G.U (I).Faction = G.B (Bi).Faction then
            N := N + 1;
         end if;
      end loop;
      return N;
   end Supported;

   function Free_Of (G : State; Bi : Base_Index) return Natural is
     (Free_Units (G.Side (G.B (Bi).Faction).Support, G.B (Bi).Size));
   function Support_Cost (G : State; Bi : Base_Index) return Natural is
     (Integer'Max (0, Supported (G, Bi) - Free_Of (G, Bi)) * Unit_Price (G.Side (G.B (Bi).Faction).Support));

   function Prod_Rate (G : State; Bi : Base_Index) return Natural is
     (Integer'Max (0, Gross_Prod (G, Bi) - Support_Cost (G, Bi)));
   --  v0.28.3 energy budget (our own rule; TESTING BASELINE, retune before release). A base gathers energy: one per citizen plus
   --  its tiles' energy (its pool). The side's budget splits the pool into coin (the reserve), mood and study in steps of 10 %, no share
   --  above the side's cap. Coin and mood are the share per cent rounded down, study is the rest, so the three always sum to the pool.
   --  Every Mood_Per energy of mood turns one restless citizen of the base content, then (none left) one content citizen inspired.
   Budget_Step : constant := 10;    --  shares move in steps of this many per cent
   Cap_Start   : constant := 60;    --  the cap on any one share at the start (a faction's economy setting moves it by 10 a step, 40 .. 80)
   Cap_Floor   : constant := 40;    --  the lowest cap (three shares of 40 can still make 100)
   Mood_Per    : constant := 2;     --  mood energy that moves one citizen one step
   function Pool_Of (G : State; Bi : Base_Index) return Natural is (G.B (Bi).Size + Gathered (G, Bi).E);
   function Coin_E_Of (G : State; Bi : Base_Index) return Natural is (Pool_Of (G, Bi) * G.Side (G.B (Bi).Faction).Coin_Pct / 100);
   function Mood_E_Of (G : State; Bi : Base_Index) return Natural is (Pool_Of (G, Bi) * G.Side (G.B (Bi).Faction).Mood_Pct / 100);
   function Study_E_Of (G : State; Bi : Base_Index) return Natural is (Pool_Of (G, Bi) - Coin_E_Of (G, Bi) - Mood_E_Of (G, Bi));
   --  v0.28.6 Trade Exchange: half of the base's coin energy and 1 more when it has any, on top of the share (the three shares still sum to the pool)
   function Trade_Of (G : State; Bi : Base_Index) return Natural is
     (if Has_Fac (G.B (Bi), Fac_Exchange) and then Coin_E_Of (G, Bi) > 0 then Coin_E_Of (G, Bi) / 2 + 1 else 0);
   function Labs_Rate (G : State; Bi : Base_Index) return Natural is
     (Study_E_Of (G, Bi) + (if (G.B (Bi).Facs / 2) mod 2 = 1 then 2 else 0));
   Facility_Cost : constant := 30;   --  v0.25.2
   Works_Cost : constant := 20;      --  v0.25.8
   function Build_Cost (K : Build_Kind) return Natural is
     (case K is when Kind_Pod => Pod_Cost, when Kind_Scout => Scout_Cost, when Kind_Rover => Rover_Cost,
                when Fac_Greenhouse | Fac_Study_Hall => Facility_Cost, when Fac_Ring => Ring_Cost,
                when Fac_Terraces => Terraces_Cost, when Fac_Hall => Hall_Cost, when Fac_Marsh => Marsh_Cost, when Kind_Works => Works_Cost,
                when Kind_Worker => Worker_Cost, when Fac_Exchange => Exchange_Cost, when Fac_Forge => Forge_Cost,
                when Fac_Bulwark => Bulwark_Cost, when Fac_Drill => Drill_Cost, when Kind_Sea_Pod => Pod_Cost);
   --  v0.25.5 late-game pace, our own rule: each further settler pod costs
   --  more as its side's base count grows (Pod_Free bases at the plain price,
   --  then Pod_Step times the square of each base beyond), so the map never
   --  fills to the base cap in a long game
   Pod_Free : constant := 3;
   Pod_Step : constant := 3;
   function Own_Bases (G : State; Slot : Faction_Index) return Natural is
      N : Natural := 0;
   begin
      for I in 1 .. G.B_N loop
         if G.B (I).Faction = Slot then
            N := N + 1;
         end if;
      end loop;
      return N;
   end Own_Bases;
   function Pod_Price (G : State; Slot : Faction_Index) return Natural is
     (Pod_Cost + Pod_Step * Integer'Max (0, Own_Bases (G, Slot) - Pod_Free) ** 2);
   --  v0.29.6: a sea pod's price climbs the same way with the side's sea bases only (the sea is new room: the land bases a side
   --  already holds do not price it out of the sea)
   function Sea_Bases (G : State; Slot : Faction_Index) return Natural is
      N : Natural := 0;
   begin
      for I in 1 .. G.B_N loop
         if G.B (I).Faction = Slot and then not On_Land (G, G.B (I).X, G.B (I).Y) then
            N := N + 1;
         end if;
      end loop;
      return N;
   end Sea_Bases;
   function Sea_Pod_Price (G : State; Slot : Faction_Index) return Natural is
     (Pod_Cost + Pod_Step * Integer'Max (0, Sea_Bases (G, Slot) - Pod_Free) ** 2);
   function Cost_Of (G : State; Bi : Base_Index) return Natural is
     (if G.B (Bi).Build = Kind_Pod then Pod_Price (G, G.B (Bi).Faction)
      elsif G.B (Bi).Build = Kind_Sea_Pod then Sea_Pod_Price (G, G.B (Bi).Faction)
      else Build_Cost (G.B (Bi).Build));
   function Fac_Adv (K : Build_Kind) return Advance is
     (case K is when Fac_Greenhouse => Adv_Greenhouse, when Fac_Study_Hall => Adv_Study_Hall,
                when Fac_Ring => Adv_Ring, when Fac_Terraces => Adv_Terraces, when Fac_Marsh => Adv_Food,
                when Fac_Exchange => Adv_Exchange, when Fac_Forge => Adv_Forge, when Fac_Bulwark => Adv_Bulwark, when Fac_Drill => Adv_Drill,
                when others => Adv_Hall)
   with Pre => Is_Fac (K);
   --  a facility this base can start: known by its side and not built yet (a High Terraces needs a Dwelling Ring)
   function Can_Fac (G : State; Bi : Base_Index; K : Build_Kind) return Boolean is
     (Bit_Set (G.Side (G.B (Bi).Faction).Known, Fac_Adv (K)) and then not Has_Fac (G.B (Bi), K)
      and then (K /= Fac_Terraces or else Has_Fac (G.B (Bi), Fac_Ring)))
   with Pre => Is_Fac (K);

   --  v0.29.6: what a base may build at all: a sea pod needs Float Craft and open sea beside the base (or a sea base); a sea base
   --  makes no land units (they could not leave it)
   function Sea_Base (G : State; Bi : Base_Index) return Boolean is (not On_Land (G, G.B (Bi).X, G.B (Bi).Y));
   function Base_Can_Make (G : State; Bi : Base_Index; K : Build_Kind) return Boolean is
     (if K = Kind_Sea_Pod then Bit_Set (G.Side (G.B (Bi).Faction).Known, Adv_Hull)
                               and then (Sea_Base (G, Bi) or else Coastal (G, G.B (Bi).X, G.B (Bi).Y))
      elsif K in Kind_Pod | Kind_Scout | Kind_Rover | Kind_Worker then not Sea_Base (G, Bi)
      else True);

   --  v0.26.9 size limit: 7; +7 with a Dwelling Ring; a High Terraces lifts it to the bound. A base at its limit grows no more and its
   --  food store stops at the next growth.
   function Pop_Limit (G : State; Bi : Base_Index) return Positive is
     (if Has_Fac (G.B (Bi), Fac_Terraces) then Max_Size
      else Base_Limit - G.Side (G.B (Bi).Faction).Cut + (if Has_Fac (G.B (Bi), Fac_Ring) then Ring_Add else 0));

   --  v0.27.4 unrest. A base has Content_Citizens(level) content citizens; the rest are restless, and the sprawl past the limit
   --  adds more (one each, in base order, round and round). A Lantern Hall, an armed unit of the side at home and the side's
   --  trait calm some; specialists are never restless. A base riots when its restless citizens outnumber its inspired ones, and
   --  a rioting base adds no production that turn (its food and energy count as usual).
   function Content_Citizens (G : State) return Positive is (Integer'Max (Min_Content, Content_Top - G.Level));

   function Isqrt (N : Natural) return Natural is
      R : Natural := 0;
   begin
      while (R + 1) * (R + 1) <= N loop
         R := R + 1;
      end loop;
      return R;
   end Isqrt;

   function Sprawl_Limit_For (Level, Width, Rows : Natural) return Positive is
     (Integer'Max (1, (Sprawl_Level - Integer'Min (Level, 5)) * Sprawl_Mult * Isqrt (Width * Rows * 100 / Sprawl_Area) / Sprawl_Den));
   function Sprawl_Limit (G : State) return Positive is (Sprawl_Limit_For (G.Level, G.Width, G.Rows));
   function Sprawl_Excess (G : State; Slot : Faction_Index) return Natural is
     (Integer'Max (0, Own_Bases (G, Slot) - Sprawl_Limit (G)));

   --  the share of the side's excess bases this base carries: one each in base order, round and round
   function Sprawl_Share (G : State; Bi : Base_Index) return Natural is
      Ex : constant Natural := Sprawl_Excess (G, G.B (Bi).Faction);
      N, K : Natural := 0;
   begin
      if Ex = 0 then
         return 0;
      end if;
      for I in 1 .. G.B_N loop
         if G.B (I).Faction = G.B (Bi).Faction then
            if I < Bi then
               K := K + 1;
            end if;
            N := N + 1;
         end if;
      end loop;
      return Ex / N + (if K < Ex mod N then 1 else 0);
   end Sprawl_Share;

   function Police_At (G : State; Bi : Base_Index) return Natural is
   begin
      for I in 1 .. G.U_N loop
         if G.U (I).Alive and then G.U (I).Faction = G.B (Bi).Faction and then Armed (G.U (I).Kind)
           and then G.U (I).X = G.B (Bi).X and then G.U (I).Y = G.B (Bi).Y
         then
            return Police_Calm;
         end if;
      end loop;
      return 0;
   end Police_At;

   function Calm_Of (G : State; Bi : Base_Index) return Natural is
     ((if Has_Fac (G.B (Bi), Fac_Hall) then Hall_Calm else 0) + Police_At (G, Bi) + G.Side (G.B (Bi).Faction).Calm_Trait);

   --  the restless citizens before any specialist: those past the content ones, the sprawl and a faction's extra drones, never
   --  more than the base holds, less what calms them
   function Restless_Pre (G : State; Bi : Base_Index) return Natural is
      B : constant Base_Rec := G.B (Bi);
      Dp : constant Natural := G.Side (B.Faction).Drone_Per;
      Raw : constant Natural := Natural'Min (B.Size, Integer'Max (0, B.Size - Content_Citizens (G)) + Sprawl_Share (G, Bi)
                                                     + (if Dp > 0 then B.Size / Dp else 0));
   begin
      return Integer'Max (0, Raw - Calm_Of (G, Bi));
   end Restless_Pre;

   --  v0.28.3: the steps its mood energy makes; the first calm restless citizens, the rest inspire content ones
   function Mood_Steps (G : State; Bi : Base_Index) return Natural is (Mood_E_Of (G, Bi) / Mood_Per);
   function Mood_Calm_Of (G : State; Bi : Base_Index) return Natural is (Natural'Min (Mood_Steps (G, Bi), Restless_Pre (G, Bi)));
   function Restless_Bare (G : State; Bi : Base_Index) return Natural is (Restless_Pre (G, Bi) - Mood_Calm_Of (G, Bi));

   function Restless_Of (G : State; Bi : Base_Index) return Natural is
     (Integer'Max (0, Restless_Bare (G, Bi) - Spec_Of (G.B (Bi))));

   function Trait_Inspired (G : State; Bi : Base_Index) return Natural is
      B : constant Base_Rec := G.B (Bi);
      Tp : constant Natural := G.Side (B.Faction).Talent_Per;
   begin
      return (if Tp > 0 then Natural'Min (B.Size, (B.Size + Tp - 1) / Tp) else 0);
   end Trait_Inspired;

   function Mood_Insp_Of (G : State; Bi : Base_Index) return Natural is
     (Natural'Min (Mood_Steps (G, Bi) - Mood_Calm_Of (G, Bi),
                   Integer'Max (0, G.B (Bi).Size - Restless_Bare (G, Bi) - Trait_Inspired (G, Bi))));

   function Inspired_Of (G : State; Bi : Base_Index) return Natural is (Trait_Inspired (G, Bi) + Mood_Insp_Of (G, Bi));

   function Riots_Now (G : State; Bi : Base_Index) return Boolean is (Restless_Of (G, Bi) > Inspired_Of (G, Bi));

   --  v0.28.5: a base of the side riots now
   function Side_Riots (G : State; Slot : Faction_Index) return Boolean is
   begin
      for I in 1 .. G.B_N loop
         if G.B (I).Faction = Slot and then Riots_Now (G, I) then
            return True;
         end if;
      end loop;
      return False;
   end Side_Riots;

   Calm_Level : constant := 4;   --  v0.28.5: from this level on the AI goes for the Lantern Hall advance from the start

   --  the governor's specialists: as many as stop a riot, unless the base would starve on its food then (a riot costs only its production)
   function Governor_Spec (G : State; Bi : Base_Index) return Natural is
      Want : constant Integer := Integer'Min (Restless_Bare (G, Bi) - Inspired_Of (G, Bi), G.B (Bi).Size);
   begin
      return (if Want >= 1 and then Food_Rate_S (G, Bi, Want) >= 0 then Want else 0);
   end Governor_Spec;

   --  v0.26.5 buying (our own rule): energy finishes a base's build, 2 per
   --  missing production point; never a settler pod (base growth stays paced)
   Buy_Per_Point : constant := 2;
   function Buy_Price (G : State; Bi : Base_Index) return Integer is
     (if G.B (Bi).Build in Kind_Pod | Kind_Sea_Pod or else G.B (Bi).Prod >= Cost_Of (G, Bi) then -1
      else Buy_Per_Point * (Cost_Of (G, Bi) - G.B (Bi).Prod));

   function Fac_Upkeep (Kind : Integer) return Natural is
     (case Kind is when Fac_Greenhouse => Upkeep_Greenhouse, when Fac_Study_Hall => Upkeep_Study_Hall, when Fac_Hall => Upkeep_Hall,
                   when Fac_Ring => Upkeep_Ring, when Fac_Terraces => Upkeep_Terraces, when Fac_Marsh => Upkeep_Marsh,
                   when Fac_Exchange => Upkeep_Exchange, when Fac_Forge => Upkeep_Forge, when Fac_Bulwark => Upkeep_Bulwark,
                   when Fac_Drill => Upkeep_Drill, when others => 0);

   function Base_Upkeep (B : Base_Rec) return Natural is
      N : Natural := 0;
   begin
      for K in Fac_Greenhouse .. Fac_Drill loop
         if Is_Fac (K) and then Has_Fac (B, K) then
            N := N + Fac_Upkeep (K);
         end if;
      end loop;
      return N;
   end Base_Upkeep;

   function Upkeep_Bill (G : State; Slot : Faction_Index) return Natural is
      N : Natural := 0;
   begin
      for I in 1 .. G.B_N loop
         if G.B (I).Faction = Slot then
            N := N + Base_Upkeep (G.B (I));
         end if;
      end loop;
      return N;
   end Upkeep_Bill;

   function Pollution_Pct (Over, Known, Level, Planet : Integer) return Natural is
     (if Over <= 0 then 0
      else Over * Known * (if Level <= 3 then Level_Factor_Easy else Level_Factor_Hard) * Integer'Max (1, 3 - Planet) * (Life_Setting + 1)
           / Pollute_Scale);
   function Clean_Cap (G : State; Slot : Faction_Index) return Natural is
     (Clean_Base + G.Side (Slot).Blooms + G.Side (Slot).Clean_Extra);
   function Study_Rating (G : State; Slot : Faction_Index) return Integer is (G.Side (Slot).Study);
   procedure Set_Study_Rating (G : in out State; Slot : Faction_Index; Value : Integer) is
   begin
      G.Side (Slot).Study := Integer'Max (-4, Integer'Min (4, Value));
   end Set_Study_Rating;
   function Planet_Rating (G : State; Slot : Faction_Index) return Integer is (G.Side (Slot).Planet);
   procedure Set_Planet_Rating (G : in out State; Slot : Faction_Index; Value : Integer) is
   begin
      G.Side (Slot).Planet := Integer'Max (-3, Integer'Min (3, Value));
   end Set_Planet_Rating;
   function Blight_At (G : State; Tile : Integer) return Boolean is (Tile in 0 .. G.Tiles - 1 and then G.Blight (Tile));
   function Beasts_Due (G : State) return Natural is (G.Beasts_Due);
   function Anger (G : State) return Natural is
      N : Natural := 0;
   begin
      for S in 0 .. G.Side_N - 1 loop
         N := N + G.Side (S).Blooms;
      end loop;
      return N;
   end Anger;
   procedure Set_Blight_For_Test (G : in out State; Tile : Integer; On : Boolean) is
   begin
      if Tile in 0 .. G.Tiles - 1 then
         G.Blight (Tile) := On;
      end if;
   end Set_Blight_For_Test;
   procedure Set_Improved_For_Test (G : in out State; Tile : Integer; Farmed, Mined : Boolean) is
   begin
      if Tile in 0 .. G.Tiles - 1 then
         G.Farmed (Tile) := Farmed;
         G.Mined (Tile) := Mined;
      end if;
   end Set_Improved_For_Test;
   --  v0.27.6: the improved tiles around a base (the eight it can work; each field or mine work counts 1, a worked tile twice) over
   --  Impr_Div, halved by a Filter Marsh; what it gives past its side's clean allowance (halved again by the marsh) is Over
   function Impr_Of (G : State; Bi : Base_Index) return Natural is
      Mask : constant Natural := Worked_Mask (G, Bi);
      N : Natural := 0;
      T : Integer;
   begin
      for D in 0 .. 7 loop
         T := Tile (G, G.B (Bi).X + DX (D), G.B (Bi).Y + DY (D));
         if T >= 0 and then G.Is_Land (T) then
            N := N + (Boolean'Pos (G.Farmed (T)) + Boolean'Pos (G.Mined (T))) * (if (Mask / 2 ** (D + 1)) mod 2 = 1 then 2 else 1);
         end if;
      end loop;
      return N / Impr_Div / (if Has_Fac (G.B (Bi), Fac_Marsh) then 2 else 1);
   end Impr_Of;

   --  v0.28.4: the Timber Belts among the eight tiles around a base; each takes one point off what it gives past its allowance
   function Timber_Near (G : State; Bi : Base_Index) return Natural is
      N : Natural := 0;
      T : Integer;
   begin
      for D in 0 .. 7 loop
         T := Tile (G, G.B (Bi).X + DX (D), G.B (Bi).Y + DY (D));
         if T >= 0 and then G.Is_Land (T) and then (G.Terr (T) / Terr_Timber) mod 2 = 1 then
            N := N + 1;
         end if;
      end loop;
      return N;
   end Timber_Near;

   function Workers_Alive (G : State; Slot : Faction_Index) return Natural is
      N : Natural := 0;
   begin
      for I in 1 .. G.U_N loop
         if G.U (I).Alive and then G.U (I).Kind = Kind_Worker and then G.U (I).Faction = Slot then
            N := N + 1;
         end if;
      end loop;
      return N;
   end Workers_Alive;

   function Pollution_Chance (G : State; Bi : Base_Index) return Natural is
      Over : constant Integer := Impr_Of (G, Bi) + Gross_Prod (G, Bi) - Clean_Cap (G, G.B (Bi).Faction) - Timber_Near (G, Bi);
   begin
      return Pollution_Pct ((if Has_Fac (G.B (Bi), Fac_Marsh) then Over / 2 else Over), Known_Count (G.Side (G.B (Bi).Faction).Known),
                            G.Level, G.Side (G.B (Bi).Faction).Planet);
   end Pollution_Chance;

   function Blighted_Around (G : State; Bi : Base_Index) return Natural is
      N : Natural := 0;
      T : Integer;
   begin
      for D in 0 .. 7 loop
         T := Tile (G, G.B (Bi).X + DX (D), G.B (Bi).Y + DY (D));
         if T >= 0 and then G.Blight (T) then
            N := N + 1;
         end if;
      end loop;
      return N;
   end Blighted_Around;

   function Roll_Pollution (G : in out State; Bi : Base_Index) return Boolean is
      Chance : constant Natural := Pollution_Chance (G, Bi);
      Roll : Natural;
   begin
      if Chance = 0 then
         return False;
      end if;
      AC.Random.Below (G.Rng, 100, Roll);
      return Roll < Chance;
   end Roll_Pollution;

   --  the tiles two steps from a base (the eight around it are DX / DY)
   Ring_X : constant array (0 .. 15) of Integer := [4, -4, 0, 0, 2, 2, -2, -2, 3, 3, -3, -3, 1, 1, -1, -1];
   Ring_Y : constant array (0 .. 15) of Integer := [0, 0, 4, -4, 2, -2, 2, -2, 1, -1, 1, -1, 3, -3, 3, -3];

   function Unit_On (G : State; T : Integer) return Boolean is
   begin
      for I in 1 .. G.U_N loop
         if G.U (I).Alive and then Tile (G, G.U (I).X, G.U (I).Y) = T then
            return True;
         end if;
      end loop;
      return False;
   end Unit_On;

   --  a backlash: growth spreads over Spread_Tiles + life tiles near the base (not its own tile, a unit's or a stone), wiping works and blight
   --  there; the side's allowance grows by 1 and the planet owes wild life (nothing spawns yet). At most one a turn for a side.
   procedure Backlash (G : in out State; Bi : Base_Index) is
      S : constant Faction_Index := G.B (Bi).Faction;
      Cand : array (0 .. 23) of Integer;
      N : Natural := 0;
      Want : constant Natural := Spread_Tiles + Life_Setting;
      Pick : Natural;
      T : Integer;
   begin
      if G.Side (S).Last_Backlash = G.Turn + 1 then
         return;
      end if;
      for K in 0 .. 23 loop
         T := (if K < 8 then Tile (G, G.B (Bi).X + DX (K), G.B (Bi).Y + DY (K))
               else Tile (G, G.B (Bi).X + Ring_X (K - 8), G.B (Bi).Y + Ring_Y (K - 8)));
         if T >= 0 and then G.Is_Land (T) and then not G.Fungus (T) and then not G.Stone (T) and then G.Base_At (T) = 0
           and then not Unit_On (G, T)
         then
            Cand (N) := T;
            N := N + 1;
         end if;
      end loop;
      for W in 1 .. Natural'Min (Want, N) loop
         AC.Random.Below (G.Rng, N, Pick);
         T := Cand (Pick);
         Cand (Pick) := Cand (N - 1);
         N := N - 1;
         G.Fungus (T) := True;
         G.Farmed (T) := False;
         G.Mined (T) := False;
         G.Blight (T) := False;
         G.Yld (T) := (0, 0, 0);
         G.Side (S).Spread := G.Side (S).Spread + 1;
      end loop;
      G.Side (S).Blooms := G.Side (S).Blooms + 1;
      G.Side (S).Last_Backlash := G.Turn + 1;
      G.Beasts_Due := G.Beasts_Due + 1 + Known_Count (G.Side (S).Known) / 5;
      G.Due_X := G.B (Bi).X;   --  v0.27.7: the wild life it owes wakes near here
      G.Due_Y := G.B (Bi).Y;
      Push_Event (G, Ev_Backlash, G.B (Bi).Id, G.Side (S).Blooms);
   end Backlash;

   --  a pollution hit: blight on one more tile around the base, or a backlash when it has Blight_Limit already (or no tile to take it)
   procedure Pollute (G : in out State; Bi : Base_Index) is
      S : constant Faction_Index := G.B (Bi).Faction;
      Cand : array (0 .. 7) of Integer;
      N : Natural := 0;
      Pick : Natural;
      T : Integer;
   begin
      if Blighted_Around (G, Bi) < Blight_Limit then
         for D in 0 .. 7 loop
            T := Tile (G, G.B (Bi).X + DX (D), G.B (Bi).Y + DY (D));
            if T >= 0 and then G.Is_Land (T) and then not G.Fungus (T) and then not G.Stone (T) and then G.Base_At (T) = 0
              and then not G.Blight (T)
            then
               Cand (N) := T;
               N := N + 1;
            end if;
         end loop;
      end if;
      if N = 0 then
         Backlash (G, Bi);
      else
         AC.Random.Below (G.Rng, N, Pick);
         G.Blight (Cand (Pick)) := True;
         G.Side (S).Polluted := G.Side (S).Polluted + 1;
         Push_Event (G, Ev_Pollution, G.B (Bi).Id, Cand (Pick));
      end if;
   end Pollute;

   procedure Pollute_For_Test (G : in out State; Bi : Base_Index) is
   begin
      Pollute (G, Bi);
   end Pollute_For_Test;
   function Roll_For_Test (G : in out State; Bi : Base_Index) return Boolean is
     (Roll_Pollution (G, Bi));

   --  a pod on blight clears it with all its moves
   procedure Do_Cleanse (G : in out State; Uix : Unit_Index; Result : out Result_Code) is
      U : Unit_Rec renames G.U (Uix);
      T : constant Integer := Tile (G, U.X, U.Y);
   begin
      if not U.Alive then
         Result := Err_No_Unit;
      elsif U.Kind /= Kind_Pod and then U.Kind /= Kind_Worker then   --  v0.28.4: a worker cleans blight like a pod
         Result := Err_Not_Pod;
      elsif U.Moves = 0 then
         Result := Err_No_Moves;
      elsif T < 0 or else not G.Blight (T) then
         Result := Err_Bad_Argument;
      else
         G.Blight (T) := False;
         U.Moves := 0;
         G.Side (U.Faction).Cleansed := G.Side (U.Faction).Cleansed + 1;
         Push_Event (G, Ev_Cleansed, U.Faction, T);
         Result := OK;
      end if;
   end Do_Cleanse;

   function Support_Rating (G : State; Slot : Faction_Index) return Integer is (G.Side (Slot).Support);
   procedure Set_Support_Rating (G : in out State; Slot : Faction_Index; Value : Integer) is
   begin
      G.Side (Slot).Support := Integer'Max (-4, Integer'Min (3, Value));
   end Set_Support_Rating;

   procedure Do_Buy (G : in out State; Bi : Base_Index) is
      P : constant Integer := Buy_Price (G, Bi);
   begin
      if P > 0 and then G.Side (G.B (Bi).Faction).Energy >= P then
         G.Side (G.B (Bi).Faction).Energy := G.Side (G.B (Bi).Faction).Energy - P;
         G.Side (G.B (Bi).Faction).Bought := G.Side (G.B (Bi).Faction).Bought + 1;
         G.B (Bi).Prod := Cost_Of (G, Bi);
      end if;
   end Do_Buy;

   --  v0.25.8 field works: the best tile the base works (not its own tile)
   --  that was not improved yet and has room for more nutrients; -1 if none
   --  or its side does not know Soil Lore. v0.26.0: once the side knows Deep
   --  Survey, an improved tile can be worked once more for +1 minerals
   function Works_Tile (G : State; Bi : Base_Index) return Integer is
      Mask : constant Natural := Worked_Mask (G, Bi);
      Best, Best_T : Integer := -1;
      T, V : Integer;
   begin
      if not Bit_Set (G.Side (G.B (Bi).Faction).Known, Adv_Works) then
         return -1;
      end if;
      for D in 0 .. 7 loop
         if (Mask / 2 ** (D + 1)) mod 2 = 1 then
            T := Tile (G, G.B (Bi).X + DX (D), G.B (Bi).Y + DY (D));
            if T >= 0 and then G.Is_Land (T) and then G.Blight (T) and then not G.Fungus (T) then
               --  v0.27.6: blight is cleared before anything is improved, the richest tile first
               V := 1000 + 3 * G.Yld (T).N + 2 * G.Yld (T).M + G.Yld (T).E;
               if V > Best then
                  Best := V;
                  Best_T := T;
               end if;
            elsif T >= 0 and then G.Is_Land (T) and then G.Fungus (T) then
               --  v0.27.1: a growth tile counts as unimproved, valued by what lies under it; the job clears it
               V := 3 * G.Under (T).N + 2 * G.Under (T).M + G.Under (T).E;
               if V > Best then
                  Best := V;
                  Best_T := T;
               end if;
            elsif T >= 0 and then G.Is_Land (T)
              and then ((not G.Farmed (T) and then G.Yld (T).N < 9)
                        or else (G.Farmed (T) and then not G.Mined (T) and then G.Yld (T).M < 9
                                 and then Bit_Set (G.Side (G.B (Bi).Faction).Known, Adv_Mine)))
            then
               V := 3 * G.Yld (T).N + 2 * G.Yld (T).M + G.Yld (T).E;
               if V > Best then
                  Best := V;
                  Best_T := T;
               end if;
            end if;
         end if;
      end loop;
      return Best_T;
   end Works_Tile;

   --  v0.28.3: make a side's split valid under its cap: no share above the cap, the three sum to 100. The shares that were short are refilled
   --  in the order study, coin, mood (study is the rest, so only coin and mood are stored)
   procedure Fit_Budget (F : in out Faction_Rec) is
      Cap : constant Integer := F.Cap_Pct;
      C : Integer := Integer'Min (F.Coin_Pct, Cap);
      M : Integer := Integer'Min (F.Mood_Pct, Cap);
      S, D, Add : Integer;
   begin
      if C + M > 100 then
         C := 100 - M;
      end if;
      S := 100 - C - M;
      if S > Cap then
         D := S - Cap;
         Add := Integer'Min (D, Cap - C);
         C := C + Add;
         M := M + D - Add;
      end if;
      F.Coin_Pct := C;
      F.Mood_Pct := M;
   end Fit_Budget;

   procedure Refresh_Yields (G : in out State) is
      N, L, P : Natural;
   begin
      for S in 0 .. G.Side_N - 1 loop
         N := 0;
         L := 0;
         P := 0;
         for I in 1 .. G.B_N loop
            if G.B (I).Faction = S then
               N := N + Coin_E_Of (G, I) + Trade_Of (G, I);   --  v0.28.3: the coin share of every base is the income (v0.28.6: and its Exchange)
               L := L + Labs_Rate (G, I);
               P := P + Mood_E_Of (G, I);
            end if;
         end loop;
         G.Side (S).Econ := N;
         G.Side (S).Labs := L;
         G.Side (S).Psych := P;
      end loop;
   end Refresh_Yields;

   function Find_Unit (G : State; Id : Integer) return Natural is
   begin
      if Id < 1 then
         return 0;
      end if;
      for I in 1 .. G.U_N loop
         if G.U (I).Id = Id then
            return I;
         end if;
      end loop;
      return 0;
   end Find_Unit;

   procedure Reset_Moves (G : in out State) is
   begin
      for I in 1 .. G.U_N loop
         if G.U (I).Alive then
            G.U (I).Moves := G.U (I).Max;
         end if;
      end loop;
   end Reset_Moves;

   procedure Start (G : out State; Seed : Integer;
                    Rules : AC.Setup.Rule_Bits := AC.Setup.Standard_Rules) is
   begin
      G.Seed := Seed;
      G.Start_Seed := Seed;   --  v0.29.4: the landing's seed is the game seed unless the host sets another
      G.Offworld_Mask := 0;
      G.Rules := Rules;
      G.Rate := 100;   --  v0.30.0: a new game starts at the standard discovery rate (the host sets another after the start)
      AC.Random.Reset (G.Rng, Seed);
      G.Turn := 1;
      G.Level := Default_Level;
      G.Log := [others => <>];
      G.Log_Used := 0;
      G.Ev := [others => <>];
      G.Ev_Used := 0;
      G.Ev_Dropped := 0;
      G.Ready := False;
      G.Width := 0;
      G.Rows := 0;
      G.Tiles := 0;
      G.Is_Land := [others => False];
      G.Farmed := [others => False];
      G.Mined := [others => False];
      G.Blight := [others => False];   --  v0.27.6
      G.Beasts_Due := 0;
      G.Beast := [others => <>];   --  v0.27.7
      G.Beast_N := 0;
      G.Next_Beast := 1;
      G.Spawned := 0;
      G.Life := 1;
      G.Entry_Spawn := True;
      G.Sites_Open := True;
      G.Due_X := 0;
      G.Due_Y := 0;
      G.Ruin := [others => False];
      G.Stone := [others => False];
      G.Fungus := [others => False];
      G.Under := [others => (0, 0, 0)];
      G.Base_At := [others => 0];
      G.Fog := [others => [others => 0]];
      G.Side := [others => <>];
      G.Side_N := 0;
      G.Player := 0;
      G.U := [others => <>];
      G.U_N := 0;
      G.Next_Id := 1;
      G.B := [others => <>];
      G.B_N := 0;
      G.Term_Year := Default_Term_Year;   --  v0.28.1
      G.Over := False;
      G.Why := 0;
      G.Won_By := -1;
      G.Terr := [others => 0];
      G.Zone_Stops := 0;
      Push_Event (G, Ev_Game_Started, Seed, 0);
   end Start;

   function Land_Tiles (G : State) return Natural is
      N : Natural := 0;
   begin
      for I in 0 .. Integer'Max (0, G.Width / 2 * G.Rows) - 1 loop
         if G.Is_Land (I) then
            N := N + 1;
         end if;
      end loop;
      return N;
   end Land_Tiles;

   --  v0.25.6: name each land mass by its lowest tile index (passes until
   --  nothing changes; the neighbours are the eight of the half-column grid)
   procedure Find_Masses (G : in out State) is
      DX8 : constant array (0 .. 7) of Integer := [2, -2, 0, 0, 1, 1, -1, -1];
      DY8 : constant array (0 .. 7) of Integer := [0, 0, 2, -2, 1, -1, 1, -1];
      Changed : Boolean := True;
      X, Y, J : Integer;
   begin
      for I in 0 .. G.Tiles - 1 loop
         G.Mass (I) := (if G.Is_Land (I) then I else -1);
      end loop;
      while Changed loop
         Changed := False;
         for I in 0 .. G.Tiles - 1 loop
            if G.Is_Land (I) then
               Tile_XY (G, I, X, Y);
               for D in 0 .. 7 loop
                  J := Tile (G, X + DX8 (D), Y + DY8 (D));
                  if J >= 0 and then G.Is_Land (J) and then G.Mass (J) < G.Mass (I) then
                     G.Mass (I) := G.Mass (J);
                     Changed := True;
                  end if;
               end loop;
            end if;
         end loop;
      end loop;
   end Find_Masses;

   function Mass_Size (G : State; M : Integer) return Natural is
      N : Natural := 0;
   begin
      for I in 0 .. G.Tiles - 1 loop
         if G.Mass (I) = M then
            N := N + 1;
         end if;
      end loop;
      return N;
   end Mass_Size;

   --  A new unit takes the first free slot (one whose unit is gone) or a new
   --  one at the end; ids keep counting up, so an id is never used twice.
   --  moves a turn: a rover 2, a sea pod 2 (v0.29.6: a hull is quicker than feet), the rest 1
   function Kind_Moves (K : Unit_Kind) return Positive is (if K = Kind_Rover or else Sea_Hull (K) then 2 else 1);

   procedure Place_Unit (G : in out State; Slot : Faction_Index;
                         Kind : Unit_Kind; X, Y : Natural; Placed : out Boolean; Home : Natural := 0) is
      Ix : Natural := 0;
   begin
      Placed := False;
      for I in 1 .. G.U_N loop
         if not G.U (I).Alive then
            Ix := I;
            exit;
         end if;
      end loop;
      if Ix = 0 then
         if G.U_N = Max_Units or else G.Next_Id = Positive'Last then
            return;
         end if;
         G.U_N := G.U_N + 1;
         Ix := G.U_N;
      end if;
      G.U (Ix) :=
        (Id => G.Next_Id, Faction => Slot, Kind => Kind, X => X, Y => Y,
         Moves => Kind_Moves (Kind) * Steps_Per_Move, Max => Kind_Moves (Kind) * Steps_Per_Move, Alive => True, Wins => 0, Home => Home, Age => 0, Job => 0, Left => 0, Rest => 0);
      G.Next_Id := G.Next_Id + 1;
      Placed := True;
   end Place_Unit;

   procedure Place_Unit (G : in out State; Slot : Faction_Index;
                         Kind : Unit_Kind; X, Y : Natural) is
      Placed : Boolean;
   begin
      Place_Unit (G, Slot, Kind, X, Y, Placed);
      pragma Unreferenced (Placed);
   end Place_Unit;

   procedure Scout_Tile (G : State; PX, PY : Natural; X, Y : out Natural) is
      SX, SY : Integer;
   begin
      X := PX;
      Y := PY;
      for K in 0 .. 7 loop
         SX := PX + DX (K);
         SY := PY + DY (K);
         if On_Land (G, SX, SY) then
            X := Wrap_X (G, SX);
            Y := Natural (SY);
            return;
         end if;
      end loop;
   end Scout_Tile;

   --  v0.27.3: how well a pod's site feeds a new base: the nutrients of its own tile (at least 1) and of the best two
   --  tiles beside it; a size 1 base would gain the first two less 2 for the citizen. The AI founds on a site that feeds
   --  (gain at least Food_Margin) or on the best one in reach, and every side lands on the best site beside its landing tile.
   function Site_Food (G : State; X, Y : Integer) return Integer is
      T : constant Integer := Tile (G, X, Y);
      B1, B2, V : Integer := 0;
      C : constant Integer := (if T >= 0 then Integer'Max (1, G.Yld (T).N) else 1);
   begin
      for D in 0 .. 7 loop
         T0 : declare
            Q : constant Integer := Tile (G, X + DX (D), Y + DY (D));
         begin
            if Q >= 0 and then G.Base_At (Q) = 0 then
               V := G.Yld (Q).N;
               if V > B1 then
                  B2 := B1;
                  B1 := V;
               elsif V > B2 then
                  B2 := V;
               end if;
            end if;
         end T0;
      end loop;
      return 10 * (C + B1 - Food_Eat) + B2;
   end Site_Food;

   --  v0.30.2 the minerals a base at (X, Y) gathers once it has grown: its centre tile's and the best Sea_Mine_Tiles tiles beside it (a base
   --  that gathers little never builds its first pod before its citizens riot)
   Sea_Mine_Tiles : constant := 3;
   function Site_Mins (G : State; X, Y : Integer) return Natural is
      T : constant Integer := Tile (G, X, Y);
      Best : array (1 .. Sea_Mine_Tiles) of Natural := [others => 0];
      V, W : Natural;
      Sum : Natural := (if T >= 0 then Integer'Max (1, G.Yld (T).M) else 1);
   begin
      for D in 0 .. 7 loop
         T0 : declare
            Q : constant Integer := Tile (G, X + DX (D), Y + DY (D));
         begin
            if Q >= 0 and then G.Base_At (Q) = 0 then
               V := G.Yld (Q).M;
               for K in Best'Range loop
                  if V > Best (K) then
                     W := Best (K);
                     Best (K) := V;
                     V := W;
                  end if;
               end loop;
            end if;
         end T0;
      end loop;
      for K in Best'Range loop
         Sum := Sum + Best (K);
      end loop;
      return Sum;
   end Site_Mins;

   --  v0.28.7 how good a start site is (our own rule, TESTING BASELINE): the sum of the best Rating_Tiles tile values within 2 steps
   --  (growth and standing stones count 0; a tile is worth 2 x nutrients + minerals + energy as the map gives it) plus the free land
   --  within Room_Reach steps (one for each land tile that is neither growth nor a stone): a site boxed in by sea or growth rates low
   Rating_Tiles : constant := 8;
   Room_Reach   : constant := 6;
   function Site_Room (G : State; X, Y, R : Integer) return Natural is
      N : Natural := 0;
      T : Integer;
   begin
      for DY0 in -R .. R loop
         for DX0 in -(2 * R) .. 2 * R loop
            T := Tile (G, X + DX0, Y + DY0);
            if T >= 0 and then Dist (G, X, Y, X + DX0, Y + DY0) <= R and then G.Is_Land (T) and then not G.Fungus (T) and then not G.Stone (T) then
               N := N + 1;
            end if;
         end loop;
      end loop;
      return N;
   end Site_Room;

   function Site_Rating (G : State; X, Y : Integer) return Natural is
      Vals : array (1 .. 21) of Natural := [others => 0];
      N : Natural := 0;
      T : Integer;
      Sum : Natural := 0;
   begin
      for DY0 in -2 .. 2 loop
         for DX0 in -4 .. 4 loop
            T := Tile (G, X + DX0, Y + DY0);
            if T >= 0 and then Dist (G, X, Y, X + DX0, Y + DY0) <= 2 and then N < 21 then
               N := N + 1;
               Vals (N) := (if G.Fungus (T) or else G.Stone (T) then 0 else 2 * G.Yld (T).N + G.Yld (T).M + G.Yld (T).E);
            end if;
         end loop;
      end loop;
      for K in 1 .. Rating_Tiles loop
         declare
            Best : Natural := 0;
            Bi : Natural := 0;
         begin
            for I in 1 .. N loop
               if Vals (I) > Best then
                  Best := Vals (I);
                  Bi := I;
               end if;
            end loop;
            exit when Bi = 0;
            Sum := Sum + Best;
            Vals (Bi) := 0;
         end;
      end loop;
      return Sum + Site_Room (G, X, Y, Room_Reach);
   end Site_Rating;

   --  the help a start site of rating R gets when the best site of the lineup rates Best: 2 extra settler pods below 55 per cent of it,
   --  1 below two thirds of it, none otherwise
   Help_Pods_1 : constant := 1;
   Help_Pods_2 : constant := 2;
   function Help_Level (R, Best : Natural) return Natural is
     (if R * 20 < Best * 11 then 2 elsif R * 3 < Best * 2 then 1 else 0);

   Room_Per_Side : constant := 60;   --  v0.25.6
   procedure Land
     (G      : in out State;
      M      : AC.Map.Map_State;
      R      : AC.Rules.Rule_Set;
      Player : Faction_Index;
      Ids    : Faction_Id_Array;
      Count  : Faction_Count;
      Result : out Result_Code)
   is
      type Point is record
         X, Y : Natural := 0;
      end record;
      type Point_Array is array (Faction_Index) of Point;
      Starts : Point_Array;
      N_Land, Pick, Seen, Tiles, T, CX, CY, D, Best_D, SX, SY : Integer;
      Scout_X, Scout_Y : Natural;
      Have : Natural := 0;
      Big, Big_N : Integer;
      function Start_Ok (I : Integer) return Boolean is
        (G.Is_Land (I) and then (Big = -2 or else G.Mass (I) = Big));
      --  v0.27.0: no side starts on a standing stone (a base cannot be founded there)
      function Start_Free (I : Integer) return Boolean is (Start_Ok (I) and then not G.Stone (I));
      Pending : Boolean := False;
      type Nat_Array is array (Faction_Index) of Natural;
      Rates, Levels : Nat_Array := [others => 0];
      Start_Rng : AC.Random.Generator;
      Spare : Natural;
      --  v0.29.6: a start with room. No side lands on the polar rows (Pole_Keep rows at either edge), and its landing tile has at
      --  least Start_Near land tiles within two steps and lies on land of at least Start_Mass tiles, so it has room for several
      --  bases. When fewer such tiles than sides exist, any free land tile is taken as before.
      Pole_Keep  : constant := 3;
      Start_Near : constant := 12;
      Start_Mass : constant := 36;
      type Tile_Nat is array (0 .. AC.Map.Max_Tiles - 1) of Natural;
      Mass_N : Tile_Nat := [others => 0];
      Strict : Boolean := False;
      Good_N : Natural := 0;
      function Land_Near (I : Integer) return Natural is
         X0, Y0 : Integer;
         N : Natural := 0;
         J : Integer;
      begin
         Tile_XY (G, I, X0, Y0);
         for DYY in -2 .. 2 loop
            for DXX in -4 .. 4 loop
               if (abs DXX + abs DYY) / 2 <= 2 and then (DXX + DYY) mod 2 = 0 then
                  J := Tile (G, X0 + DXX, Y0 + DYY);
                  if J >= 0 and then G.Is_Land (J) then
                     N := N + 1;
                  end if;
               end if;
            end loop;
         end loop;
         return N;
      end Land_Near;
      function Roomy (I : Integer) return Boolean is
        (Start_Free (I) and then I / (G.Width / 2) in Pole_Keep .. G.Rows - 1 - Pole_Keep
         and then G.Mass (I) >= 0 and then Mass_N (G.Mass (I)) >= Start_Mass and then Land_Near (I) >= Start_Near);
      function Cand (I : Integer) return Boolean is (if Strict then Roomy (I) else Start_Free (I));
   begin
      if G.Ready or else Count = 0 or else Player >= Count
        or else M.Count = 0 or else not AC.Map.Valid (M)
      then
         Result := Err_Bad_Argument;
         return;
      end if;
      G.Width := M.Width;
      G.Rows := M.Rows;
      G.Life := M.Life;   --  v0.27.7: the map's native-life setting
      Tiles := M.Count;
      G.Tiles := Tiles;
      G.Fog := [others => [others => 0]];
      for I in 0 .. Tiles - 1 loop
         G.Is_Land (I) := AC.Map.Is_Land (M.Tiles (I));
         G.Stone (I) := (M.Tiles (I).Features and AC.Map.F_Monolith) /= 0 and then AC.Map.Is_Land (M.Tiles (I));
         G.Fungus (I) := (M.Tiles (I).Features and AC.Map.F_Fungus) /= 0;   --  sea growth too (it gives nothing; nobody enters it)
         --  v0.28.2: rocky land and forest are rough ground; a river tile is on a river (road: nothing builds roads yet)
         G.Terr (I) := (if AC.Map.Is_Land (M.Tiles (I))
                        then (if M.Tiles (I).Rock = 2 or else (M.Tiles (I).Features and AC.Map.F_Forest) /= 0 then Terr_Rough else 0)
                             + (if (M.Tiles (I).Features and AC.Map.F_River) /= 0 then Terr_River else 0)
                        else 0);
         G.Under (I) := (N => Natural'Min (9, AC.Map.Yield (M, R, I, 0, Cleared => True)),
                         M => Natural'Min (9, AC.Map.Yield (M, R, I, 1, Cleared => True)),
                         E => Natural'Min (9, AC.Map.Yield (M, R, I, 2, Cleared => True)));
         G.Base_At (I) := 0;
         G.Yld (I) := (N => Natural'Min (9, AC.Map.Yield (M, R, I, 0)),
                       M => Natural'Min (9, AC.Map.Yield (M, R, I, 1)),
                       E => Natural'Min (9, AC.Map.Yield (M, R, I, 2)));
      end loop;
      N_Land := Land_Tiles (G);
      if N_Land < Count then
         G.Width := 0;
         G.Rows := 0;
         G.Tiles := 0;
         G.Is_Land := [others => False];
         G.Fog := [others => [others => 0]];
         Result := Err_Not_Land;
         return;
      end if;
      --  v0.25.6, our own rule: all sides land on the largest land mass when
      --  it has room (at least Room_Per_Side tiles a side), so they can meet
      --  by land; otherwise anywhere on land as before.
      Find_Masses (G);
      Big := -2;
      Big_N := 0;
      for I in 0 .. Tiles - 1 loop
         if G.Mass (I) = I then
            T := Mass_Size (G, I);
            if T > Big_N then
               Big := I;
               Big_N := T;
            end if;
         end if;
      end loop;
      if Big_N < Room_Per_Side * Count then
         Big := -2;
         Big_N := N_Land;
      end if;
      for I in 0 .. Tiles - 1 loop
         if G.Is_Land (I) and then G.Mass (I) >= 0 then
            Mass_N (G.Mass (I)) := Mass_N (G.Mass (I)) + 1;
         end if;
      end loop;
      for I in 0 .. Tiles - 1 loop
         if Roomy (I) then
            Good_N := Good_N + 1;
         end if;
      end loop;
      Strict := Good_N >= Count;
      --  First landing: a uniform pick among those tiles. Later landings
      --  go to the one farthest from those already chosen.
      --  v0.29.4: the landing draws from the start seed; the game's generator still takes its one draw here (thrown away), so with the
      --  start seed left at the game seed a game plays as it did before the start seed was split off
      AC.Random.Reset (Start_Rng, G.Start_Seed);
      AC.Random.Below (Start_Rng, (if Strict then Good_N else Big_N), Pick);
      AC.Random.Below (G.Rng, Big_N, Spare);
      Seen := 0;
      if Strict then
         for I in 0 .. Tiles - 1 loop
            if Roomy (I) then
               if Seen = Pick then
                  Tile_XY (G, I, CX, CY);
                  Starts (0).X := CX;
                  Starts (0).Y := CY;
                  exit;
               end if;
               Seen := Seen + 1;
            end if;
         end loop;
      else
      for I in 0 .. Tiles - 1 loop
         if Start_Ok (I) then
            if Pending or else Seen = Pick then
               if G.Stone (I) then
                  Pending := True;   --  the next free tile instead (every other pick stays as it was)
               else
                  Tile_XY (G, I, CX, CY);
                  Starts (0).X := CX;
                  Starts (0).Y := CY;
                  Pending := False;
                  exit;
               end if;
            end if;
            Seen := Seen + 1;
         end if;
      end loop;
      if Pending then
         for I in 0 .. Tiles - 1 loop
            if Start_Free (I) then
               Tile_XY (G, I, CX, CY);
               Starts (0).X := CX;
               Starts (0).Y := CY;
               exit;
            end if;
         end loop;
      end if;
      end if;
      Have := 1;
      for S in 1 .. Count - 1 loop
         Best_D := -1;
         Seen := 0;
         SX := Starts (0).X;
         SY := Starts (0).Y;
         for I in 0 .. Tiles - 1 loop
            if Cand (I) then
               CX := 2 * (I mod (G.Width / 2)) + (I / (G.Width / 2)) mod 2;
               CY := I / (G.Width / 2);
               D := 10_000;
               for K in 0 .. Have - 1 loop
                  T := Dist (G, CX, CY, Starts (K).X, Starts (K).Y);
                  if T < D then
                     D := T;
                  end if;
               end loop;
               if D > Best_D or else (D = Best_D and then Seen = 0) then
                  --  Keep the first among equals so the site is unique.
                  if D > Best_D then
                     Best_D := D;
                     SX := CX;
                     SY := CY;
                     Seen := 1;
                  end if;
               end if;
            end if;
         end loop;
         --  Walk again to take the first tile at Best_D (stable).
         for I in 0 .. Tiles - 1 loop
            if Cand (I) then
               CX := 2 * (I mod (G.Width / 2)) + (I / (G.Width / 2)) mod 2;
               CY := I / (G.Width / 2);
               D := 10_000;
               for K in 0 .. Have - 1 loop
                  T := Dist (G, CX, CY, Starts (K).X, Starts (K).Y);
                  if T < D then
                     D := T;
                  end if;
               end loop;
               if D = Best_D then
                  SX := CX;
                  SY := CY;
                  exit;
               end if;
            end if;
         end loop;
         Starts (S).X := SX;
         Starts (S).Y := SY;
         Have := Have + 1;
      end loop;
      --  v0.27.3: a side lands on the site that feeds a base best within 2 steps of its landing tile (no random draw)
      for S in 0 .. Count - 1 loop
         SX := Starts (S).X;
         SY := Starts (S).Y;
         Best_D := Site_Food (G, SX, SY);
         for DY0 in -2 .. 2 loop
            for DX0 in -4 .. 4 loop
               T := Tile (G, Starts (S).X + DX0, Starts (S).Y + DY0);
               if T >= 0 and then Cand (T) and then not G.Fungus (T)
                 and then Dist (G, Starts (S).X, Starts (S).Y, Starts (S).X + DX0, Starts (S).Y + DY0) <= 2
                 and then Site_Food (G, Starts (S).X + DX0, Starts (S).Y + DY0) > Best_D
               then
                  Best_D := Site_Food (G, Starts (S).X + DX0, Starts (S).Y + DY0);
                  SX := Wrap_X (G, Starts (S).X + DX0);
                  SY := Starts (S).Y + DY0;
               end if;
            end loop;
         end loop;
         Starts (S).X := SX;
         Starts (S).Y := SY;
      end loop;
      G.Side_N := Count;
      G.Offworld_Mask := 0;   --  v0.29.4: no side is offworld until the host says so
      G.Player := Player;
      Rate_Sites : declare
         Best_R : Natural := 0;
      begin
         for S in 0 .. Count - 1 loop
            Rates (S) := Site_Rating (G, Starts (S).X, Starts (S).Y);
            Best_R := Natural'Max (Best_R, Rates (S));
         end loop;
         for S in 0 .. Count - 1 loop
            Levels (S) := Help_Level (Rates (S), Best_R);
         end loop;
      end Rate_Sites;
      for S in 0 .. Count - 1 loop
         G.Side (S) :=
           (Kind => Ids (S), Energy => 10, Econ => 0, Psych => 0,
            Labs => 0, Free => 0, Found => 0, Met => 0, Known => 0, Current => -1, Progress => 0,
            Met_At => [others => 0], Won => 0, Lost => 0, Raids => 0, Planets => 0, Last_Raid => 0, Taken => 0, Bought => 0, Ruins => 0,
            Cut => AC.Faction_File.Builtin.Size_Cut (Ids (S)),
            Drone_Per => AC.Faction_File.Builtin.Trait (Ids (S), AC.Faction_File.R_Drone, 99),
            Talent_Per => AC.Faction_File.Builtin.Trait (Ids (S), AC.Faction_File.R_Talent, 99),
            Calm_Trait => AC.Faction_File.Builtin.Trait (Ids (S), AC.Faction_File.R_Nodrone, 9), Riots => 0,
            Coin_Pct => 50, Mood_Pct => 0,
            Cap_Pct => Integer'Max (Cap_Floor, Integer'Min (Cap_Start + 20, Cap_Start + Budget_Step * Integer'Max (-2, Integer'Min (2, AC.Faction_File.Builtin.Social (Ids (S), AC.Faction_File.E_Economy))))),
            Support => Integer'Max (-4, Integer'Min (3, AC.Faction_File.Builtin.Social (Ids (S), AC.Faction_File.E_Support))), Sold => 0,
            Disbanded => 0, Wk_Built => 0, Jobs => 0, Roads => 0, Idled => 0,
            Study => Integer'Max (-4, Integer'Min (4, AC.Faction_File.Builtin.Social (Ids (S), AC.Faction_File.E_Research))),
            Planet => Integer'Max (-3, Integer'Min (3, AC.Faction_File.Builtin.Social (Ids (S), AC.Faction_File.E_Planet))), Blooms => 0, Clean_Extra => 0,
            Polluted => 0, Cleansed => 0, Spread => 0, Last_Backlash => 0,
            Driven => 0, Beast_Lost => 0, Hurt => 0, Glow => 0, Joined => 0, Stood => 0, Escorts => 0, Gave_Up => 0,
            Start_Rate => Rates (S), Help => Levels (S));
         Fit_Budget (G.Side (S));   --  v0.28.3: a lowered cap may need the start split moved
         Place_Unit (G, S, Kind_Pod, Starts (S).X, Starts (S).Y);
         for K in 1 .. (if Levels (S) = 2 then Help_Pods_2 elsif Levels (S) = 1 then Help_Pods_1 else 0) loop   --  v0.28.7
            Place_Unit (G, S, Kind_Pod, Starts (S).X, Starts (S).Y);
         end loop;
         if Levels (S) > 0 then
            Push_Event (G, Ev_Helped, S, Levels (S));
         end if;
         Scout_Tile (G, Starts (S).X, Starts (S).Y, Scout_X, Scout_Y);
         Place_Unit (G, S, Kind_Scout, Scout_X, Scout_Y);
      end loop;
      --  v0.26.6: up to 10 ruins on the landing mass, at least 5 steps from
      --  every start, picked by a fixed rule from the tile and the seed (no
      --  random draw, so the rest of the game is unchanged until one is found)
      declare
         N  : Natural := 0;
         T  : Integer;
         Ok : Boolean;
      begin
         for Y in 0 .. G.Rows - 1 loop
            for X in 0 .. G.Width - 1 loop
               exit when N = 10;
               T := Tile (G, X, Y);
               if T >= 0 and then G.Is_Land (T) and then (Big = -2 or else G.Mass (T) = Big)
                 and then (T * 7 + (G.Seed mod 1000) * 13) mod 61 = 0
               then
                  Ok := True;
                  for S in 0 .. Count - 1 loop
                     if Dist (G, X, Y, Starts (S).X, Starts (S).Y) < 5 then
                        Ok := False;
                     end if;
                  end loop;
                  if Ok then
                     G.Ruin (T) := True;
                     N := N + 1;
                  end if;
               end if;
            end loop;
         end loop;
      end;
      G.Ready := True;
      Refresh_Fog (G);
      Refresh_Yields (G);
      Result := OK;
   end Land;

   --  What a base builds next: a scout (a rover once the side knows advance 4)
   --  while the side has few of them for its bases; from size 3 a facility
   --  its side knows and it lacks (v0.25.2); otherwise a settler pod.
   --  v0.27.5: the AI builds no facility its side's income cannot carry (income less the upkeep so far less the new upkeep must be
   --  at least 1), and no unit its base could not support with at least 1 mineral left to build with
   function Income_Of (G : State; Slot : Faction_Index) return Natural is
      N : Natural := 0;
   begin
      for I in 1 .. G.B_N loop
         if G.B (I).Faction = Slot then
            N := N + Coin_E_Of (G, I) + Trade_Of (G, I);   --  v0.28.3, v0.28.6
         end if;
      end loop;
      return N;
   end Income_Of;

   --  v0.30.0: the upkeep of the facilities the side's other bases are building counts too, as it will fall due when they are done (it
   --  was the bill of the finished ones only: with the whole list known, five bases finishing together put the bill over the income
   --  and the reserve ran dry, 12 facilities were sold in three games)
   function Pending_Upkeep (G : State; Slot : Faction_Index; Skip : Base_Index) return Natural is
      N : Natural := 0;
   begin
      for I in 1 .. G.B_N loop
         if I /= Skip and then G.B (I).Faction = Slot and then Is_Fac (G.B (I).Build) and then G.B (I).Build /= Fac_Hall then
            N := N + Fac_Upkeep (G.B (I).Build);
         end if;
      end loop;
      return N;
   end Pending_Upkeep;

   function Fac_Ok (G : State; Slot : Faction_Index; K : Build_Kind; Bi : Base_Index) return Boolean is
     (Income_Of (G, Slot) >= Upkeep_Bill (G, Slot) + (if K = Fac_Hall then 0 else Pending_Upkeep (G, Slot, Bi)) + Fac_Upkeep (K) + 1);

   --  a rioting base may take a Lantern Hall past the income when the reserve carries the shortfall for Hall_Turns turns
   function Hall_Reserve_Ok (G : State; Slot : Faction_Index) return Boolean is
     (G.Side (Slot).Energy >= Hall_Turns * (Upkeep_Bill (G, Slot) + Upkeep_Hall + 1 - Integer'Min (Income_Of (G, Slot), Upkeep_Bill (G, Slot) + Upkeep_Hall + 1)));

   function Room_For_Unit (G : State; Bi : Base_Index) return Boolean is
     (Gross_Prod (G, Bi)
      >= Integer'Max (0, Supported (G, Bi) + 1 - Free_Of (G, Bi)) * Unit_Price (G.Side (G.B (Bi).Faction).Support) + 1);

   --  v0.27.6: the AI does not mine where the base already pollutes (the care chance or more): that field works tile counts as none
   function Works_Pick (G : State; Bi : Base_Index) return Integer is
      T : constant Integer := Works_Tile (G, Bi);
   begin
      if T >= 0 and then not G.Blight (T) and then not G.Fungus (T) and then G.Farmed (T) and then Pollution_Chance (G, Bi) >= Pollute_Care then
         return -1;
      end if;
      return T;
   end Works_Pick;

   --  v0.27.8 re-scout: when a side has no scout or rover left and land about its bases is still unseen, one base (the one with the
   --  most production stored, the lower number on a tie) builds one at once, ahead of everything but its Lantern Hall
   Rescout_Reach  : constant := 8;    --  land this close to a base counts as "nearby"
   Rescout_Unseen : constant := 6;    --  at least this many unseen land tiles nearby
   function Unseen_Near_Bases (G : State; Slot : Faction_Index) return Natural is
      N : Natural := 0;
      T : Integer;
   begin
      for B in 1 .. G.B_N loop
         if G.B (B).Faction = Slot then
            for DY0 in -Rescout_Reach .. Rescout_Reach loop
               for DX0 in -2 * Rescout_Reach .. 2 * Rescout_Reach loop
                  if Dist (G, G.B (B).X, G.B (B).Y, G.B (B).X + DX0, G.B (B).Y + DY0) <= Rescout_Reach then
                     T := Tile (G, G.B (B).X + DX0, G.B (B).Y + DY0);
                     if T >= 0 and then G.Is_Land (T) and then not Fog_On (G, Slot, T) then
                        N := N + 1;
                     end if;
                  end if;
               end loop;
            end loop;
         end if;
      end loop;
      return N;
   end Unseen_Near_Bases;

   function Scout_Base (G : State; Slot : Faction_Index) return Natural is
      Pick : Natural := 0;
      Own : Natural := 0;
   begin
      for I in 1 .. G.U_N loop
         if G.U (I).Alive and then G.U (I).Faction = Slot and then Armed (G.U (I).Kind) then
            return 0;
         end if;
      end loop;
      for B in 1 .. G.B_N loop
         if G.B (B).Faction = Slot then
            Own := Own + 1;
         end if;
         if G.B (B).Faction = Slot and then not G.B (B).Chosen and then Room_For_Unit (G, B)
           and then (Pick = 0 or else G.B (B).Prod > G.B (Pick).Prod)
         then
            Pick := B;
         end if;
      end loop;
      --  a side with one base founds first (a lone base that keeps rebuilding scouts never settles)
      if Pick /= 0 and then Own >= 2 and then Unseen_Near_Bases (G, Slot) >= Rescout_Unseen then
         return Pick;
      end if;
      return 0;
   end Scout_Base;

   --  v0.28.4: a side that knows Soil Lore keeps one worker per four bases (at most 3); a base builds one only when the side has fewer alive
   --  and being built than that and the base can support it. While a side has a worker the bases' own field works give way to it
   --  (food emergencies and the lack of room to support a unit still fall back to field works).
   Road_Link : constant := 12;   --  a road is laid between two bases of a side this far apart or less

   --  v0.29.2 land to improve: field or mine works are open round the base, or blight lies round it (roads do not count: a worker built
   --  for a road stood down as soon as it was laid, and the side built the next one)
   function Tile_Job_Ok (G : State; Slot : Faction_Index; T, Job : Integer) return Boolean;   --  (below, with the workers)
   --  v0.29.4: blight within two steps of the base, or a plot, stone cut or clearing open on a tile next to it
   function Land_To_Improve (G : State; Bi : Base_Index) return Boolean is
      Slot : constant Faction_Index := G.B (Bi).Faction;
      Q : Integer;
   begin
      if Works_Tile (G, Bi) >= 0 or else Blighted_Around (G, Bi) > 0 then
         return True;
      end if;
      for DY0 in -2 .. 2 loop
         for DX0 in -4 .. 4 loop
            Q := Tile (G, G.B (Bi).X + DX0, G.B (Bi).Y + DY0);
            if Q >= 0 and then G.Is_Land (Q) and then Dist (G, G.B (Bi).X, G.B (Bi).Y, G.B (Bi).X + DX0, G.B (Bi).Y + DY0) in 1 .. 2 then
               if G.Blight (Q) then
                  return True;
               elsif Dist (G, G.B (Bi).X, G.B (Bi).Y, G.B (Bi).X + DX0, G.B (Bi).Y + DY0) = 1
                 and then (Tile_Job_Ok (G, Slot, Q, T_Field) or else Tile_Job_Ok (G, Slot, Q, T_Mine)
                           or else (G.Fungus (Q) and then Tile_Job_Ok (G, Slot, Q, T_Clear)))
               then
                  return True;
               end if;
            end if;
         end loop;
      end loop;
      return False;
   end Land_To_Improve;

   --  v0.29.6: only land bases count: a worker has nothing to do at a base on the sea
   function Land_Bases (G : State; Slot : Faction_Index) return Natural is (Own_Bases (G, Slot) - Sea_Bases (G, Slot));
   --  v0.29.2 the worker share (was one in four bases, at most three): one worker for two bases, and no more than the bases with land to improve
   function Workers_Wanted (G : State; Slot : Faction_Index) return Natural is
      Land : Natural := 0;
   begin
      if not Bit_Set (G.Side (Slot).Known, Adv_Works) then
         return 0;
      end if;
      for I in 1 .. G.B_N loop
         if G.B (I).Faction = Slot and then On_Land (G, G.B (I).X, G.B (I).Y) and then Land_To_Improve (G, I) then
            Land := Land + 1;
         end if;
      end loop;
      return Natural'Min (Land_Bases (G, Slot) / 2, Land);
   end Workers_Wanted;

   --  v0.29.4: the workers a side keeps even with no job: the ones it wants, and one for each four bases it holds or part of four (so a
   --  side with a base never stands its last worker down). It builds up to the ones it wants and one for each full four bases
   --  (TESTING BASELINE)
   Worker_Keep_Per : constant := 4;
   function Workers_Keep (G : State; Slot : Faction_Index) return Natural is
     (Natural'Max (Workers_Wanted (G, Slot), (Land_Bases (G, Slot) + Worker_Keep_Per - 1) / Worker_Keep_Per));
   function Workers_Target (G : State; Slot : Faction_Index) return Natural is
     (Natural'Max (Workers_Wanted (G, Slot), Land_Bases (G, Slot) / Worker_Keep_Per));

   function Workers_Building (G : State; Slot : Faction_Index; Skip : Base_Index) return Natural is
      N : Natural := 0;
   begin
      for I in 1 .. G.B_N loop
         if I /= Skip and then G.B (I).Faction = Slot and then G.B (I).Build = Kind_Worker then
            N := N + 1;
         end if;
      end loop;
      return N;
   end Workers_Building;

   --  v0.28.6 the first wave of facilities, the AI's picks (TESTING BASELINE). A base takes one when it is not needed for units or settlers:
   --  at most one base in four of the side (and one) builds a wave facility at a time, after the scouts, pods and Greenhouse and Study Hall rules,
   --  and only when the side's income carries the upkeep (Fac_Ok), so no unit or settler is starved and none is sold. Bulwark: a base that
   --  was raided or hurt by a beast, or has one near, with room to hold; Trade Exchange: from size 4 when it would add 2 energy or more;
   --  Forge: from size 5 where the base makes 6 minerals and does not pollute; Drill Yard: from size 4 once its side is at war.
   function At_War (G : State; A, B : Faction_Index) return Boolean is
     (A /= B and then (G.Side (A).Met / 2 ** B) mod 2 = 1
      and then G.Turn >= G.Side (A).Met_At (B) + Truce_Turns);
   function Side_At_War (G : State; Slot : Faction_Index) return Boolean is
   begin
      for S in 0 .. G.Side_N - 1 loop
         if At_War (G, Slot, S) then
            return True;
         end if;
      end loop;
      return False;
   end Side_At_War;

   function Wave_Building (G : State; Slot : Faction_Index; Skip : Base_Index) return Natural is
      N : Natural := 0;
   begin
      for I in 1 .. G.B_N loop
         if I /= Skip and then G.B (I).Faction = Slot and then G.B (I).Build >= Fac_Exchange then
            N := N + 1;
         end if;
      end loop;
      return N;
   end Wave_Building;

   --  the wave facility the base should build now, or -1
   function Wave_Pick (G : State; Bi : Base_Index) return Integer is
      Slot : constant Faction_Index := G.B (Bi).Faction;
   begin
      if G.B (Bi).Size < 2 or else Wave_Building (G, Slot, Bi) > Own_Bases (G, Slot) / 4 then
         return -1;
      end if;
      if Can_Fac (G, Bi, Fac_Bulwark) and then Fac_Ok (G, Slot, Fac_Bulwark, Bi)
        and then (G.B (Bi).Hits > 0 or else G.B (Bi).Wild_At /= 0 or else Sees_Beast (G, Slot, G.B (Bi).X, G.B (Bi).Y, Wild_Guard_Reach))
      then
         return Fac_Bulwark;
      end if;
      if Can_Fac (G, Bi, Fac_Exchange) and then G.B (Bi).Size >= Exchange_Size and then Coin_E_Of (G, Bi) >= 2 and then Fac_Ok (G, Slot, Fac_Exchange, Bi) then
         return Fac_Exchange;
      end if;
      if Can_Fac (G, Bi, Fac_Forge) and then G.B (Bi).Size >= Forge_Size and then Plain_Prod (G, Bi) >= Forge_Prod
        and then Pollution_Chance (G, Bi) < Pollute_Care and then Fac_Ok (G, Slot, Fac_Forge, Bi)
      then
         return Fac_Forge;
      end if;
      if Can_Fac (G, Bi, Fac_Drill) and then G.B (Bi).Size >= Drill_Size and then (G.B (Bi).Hits > 0 or else Side_At_War (G, Slot))
        and then Fac_Ok (G, Slot, Fac_Drill, Bi)
      then
         return Fac_Drill;
      end if;
      return -1;
   end Wave_Pick;


   procedure Do_Found (G : in out State; Uix : Unit_Index; Result : out Result_Code) is
      U : Unit_Rec renames G.U (Uix);
      I : Integer;
      Slot : Faction_Index;
   begin
      if not U.Alive then
         Result := Err_No_Unit;
         return;
      end if;
      if U.Kind /= Kind_Pod and then U.Kind /= Kind_Sea_Pod then
         Result := Err_Not_Pod;
         return;
      end if;
      I := Tile (G, U.X, U.Y);
      --  v0.29.6: a land pod founds on land, a sea pod on open sea
      if I < 0 or else (if U.Kind = Kind_Sea_Pod then not Sea_Open (G, U.X, U.Y) else not G.Is_Land (I)) then
         Result := Err_Not_Land;
         return;
      end if;
      if G.Stone (I) then   --  v0.27.0
         Result := Err_Stone;
         return;
      end if;
      if G.Base_At (I) /= 0 then
         Result := Err_Tile_Taken;
         return;
      end if;
      if G.B_N = Max_Bases then
         Result := Err_Tile_Taken;
         return;
      end if;
      --  v0.26.7: one empty tile around every base, any side's (the x axis wraps)
      for B in 1 .. G.B_N loop
         if Dist (G, G.B (B).X, G.B (B).Y, U.X, U.Y) < Min_Found_Dist then
            Result := Err_Too_Close;
            return;
         end if;
      end loop;
      Slot := U.Faction;
      G.B_N := G.B_N + 1;
      G.Side (Slot).Found := G.Side (Slot).Found + 1;
      G.B (G.B_N) :=
        (Id => G.B_N, Faction => Slot, X => U.X, Y => U.Y,
         Name => G.Side (Slot).Found, Size => 1, Food => 0, Prod => 0,
         Build => Kind_Pod, Chosen => False, Facs => 0, Cap_Seen => 0, Wild_At => 0, Raided => 0, Hits => 0, Spec => 0, Rioting => False, Riot_Run => 0, Founded => G.Turn);
      G.Base_At (I) := G.B_N;
      G.Blight (I) := False;   --  v0.27.6
      U.Alive := False;
      U.Moves := 0;
      G.B (G.B_N).Build := Best_Build (G, G.B_N);
      if G.Side (Slot).Energy <= Natural'Last - 2 then
         G.Side (Slot).Energy := G.Side (Slot).Energy + 2;
      end if;
      Refresh_Yields (G);
      Push_Event (G, Ev_Founded, G.B_N, I);
      Refresh_Fog (G);
      Result := OK;
   end Do_Found;

   --  v0.25.3 conflict (our own rules). Two sides may fight once Truce_Turns
   --  have passed since they met. Strength: scout 1, rover 2; a pod defends
   --  with 1 and never attacks; a defender on its own base adds 1. The
   --  attacker wins with odds attack / (attack + defence); the loser is gone.

   function Strength (K : Unit_Kind) return Natural is (if K = Kind_Rover then 2 else 1);
   --  v0.26.4 veterans (our own rule): a unit that has won a fight is one stronger
   function Strength (G : State; I : Unit_Index) return Natural is
     (Strength (G.U (I).Kind) + (if G.U (I).Wins >= 1 then 1 else 0));

   --  the strongest rival unit at war with Slot on a tile, 0 when none
   function Rival_At (G : State; Slot : Faction_Index; X, Y : Integer) return Natural is
      XW : constant Natural := Wrap_X (G, X);
      Found : Natural := 0;
   begin
      for I in 1 .. G.U_N loop
         if G.U (I).Alive and then G.U (I).X = XW and then G.U (I).Y = Y
           and then At_War (G, Slot, G.U (I).Faction)
           and then (Found = 0 or else Strength (G, I) > Strength (G, Found))
         then
            Found := I;
         end if;
      end loop;
      return Found;
   end Rival_At;

   --  v0.28.6: a defender on its own base with a Bulwark is twice as strong (the base's own +1 counts first)
   function Defence (G : State; D : Unit_Index) return Natural is
      T : constant Integer := Tile (G, G.U (D).X, G.U (D).Y);
      Home : constant Boolean := T >= 0 and then G.Base_At (T) /= 0 and then G.B (G.Base_At (T)).Faction = G.U (D).Faction;
   begin
      return (Strength (G, D) + (if Home then 1 else 0)) * (if Home and then Has_Fac (G.B (G.Base_At (T)), Fac_Bulwark) then 2 else 1);
   end Defence;

   --  v0.27.1: the defender stands in native growth
   function In_Growth (G : State; D : Unit_Index) return Boolean is
      T : constant Integer := Tile (G, G.U (D).X, G.U (D).Y);
   begin
      return T >= 0 and then G.Fungus (T);
   end In_Growth;

   procedure Fight (G : in out State; Att, Def : Unit_Index) is
      A : constant Natural := Strength (G, Att);
      D : constant Natural := Defence (G, Def);
      P : Natural;
      SA : constant Faction_Index := G.U (Att).Faction;
      SD : constant Faction_Index := G.U (Def).Faction;
   begin
      --  in growth the defender is Growth_Def_Num / Growth_Def_Den stronger (odds scaled so no number is fractional)
      if In_Growth (G, Def) then
         AC.Random.Below (G.Rng, A * Growth_Def_Den + D * Growth_Def_Num, P);
         P := (if P < A * Growth_Def_Den then 0 else A);
      else
         AC.Random.Below (G.Rng, A + D, P);
      end if;
      Push_Event (G, Ev_Fight, SA, SD);
      if P < A then
         G.U (Def).Alive := False;
         G.U (Def).Moves := 0;
         G.Side (SA).Won := G.Side (SA).Won + 1;
         G.Side (SD).Lost := G.Side (SD).Lost + 1;
         G.U (Att).Wins := G.U (Att).Wins + 1;
         Push_Event (G, Ev_Lost, SD, G.U (Def).Kind);
         G.U (Att).Moves := G.U (Att).Moves - Natural'Min (G.U (Att).Moves, Steps_Per_Move);
      else
         G.U (Att).Alive := False;
         G.U (Att).Moves := 0;
         G.Side (SD).Won := G.Side (SD).Won + 1;
         G.Side (SA).Lost := G.Side (SA).Lost + 1;
         G.U (Def).Wins := G.U (Def).Wins + 1;
         Push_Event (G, Ev_Lost, SA, G.U (Att).Kind);
      end if;
   end Fight;

   --  an undefended rival base: it loses one size step (not below 1) and half
   --  its stored production; the raider's side gains 5 energy; the raider
   --  stays where it is and has no move left
   --  a base can be raided from size 3 (v0.25.6; was 2) and only by a rover
   --  (v0.25.6); v0.25.5: after its Kth raid it keeps watch for K times
   --  Raid_Gap turns, so one base is not raided over and over
   Raid_Gap : constant := 10;
   Side_Raid_Gap : constant := 10;   --  v0.25.6: a side raids at most once in 10 turns
   function Raidable (G : State; Slot : Faction_Index; Bi : Base_Index) return Boolean is
     (At_War (G, Slot, G.B (Bi).Faction) and then G.B (Bi).Size >= 3
      and then (G.Side (Slot).Last_Raid = 0 or else G.Turn >= G.Side (Slot).Last_Raid + Side_Raid_Gap)
      and then (G.B (Bi).Raided = 0 or else G.Turn >= G.B (Bi).Raided + Raid_Gap * G.B (Bi).Hits));

   procedure Raid (G : in out State; Att : Unit_Index; Bi : Base_Index) is
      SA : constant Faction_Index := G.U (Att).Faction;
   begin
      if Has_Fac (G.B (Bi), Fac_Bulwark) then
         Push_Event (G, Ev_Walled, G.B (Bi).Id, 0);   --  v0.28.6: a Bulwark keeps the size (the stores still halve)
      else
         G.B (Bi).Size := Positive'Max (1, G.B (Bi).Size - 1);
      end if;
      G.B (Bi).Prod := G.B (Bi).Prod / 2;
      G.B (Bi).Raided := G.Turn;
      G.B (Bi).Hits := G.B (Bi).Hits + 1;
      if G.Side (SA).Energy <= Natural'Last - 5 then
         G.Side (SA).Energy := G.Side (SA).Energy + 5;
      end if;
      G.Side (SA).Raids := G.Side (SA).Raids + 1;
      G.Side (SA).Last_Raid := G.Turn;
      G.U (Att).Moves := 0;
      Push_Event (G, Ev_Raid, SA, G.B (Bi).Id);
   end Raid;

   --  v0.26.1 taking a base (our own rule): a rover that enters an undefended
   --  rival base at war of size 1 or 2 that was raided in the last 10 turns
   --  (not this turn, so the raid is logged against its old side) takes it over (the raid softens it up, the next rover takes it), when its side keeps at least one other base. The
   --  base keeps its size and facilities, gets a new name of its new side,
   --  loses its stores and starts a fresh build; then it cannot be taken
   --  again until it is raided again.
   function Side_Bases (G : State; Slot : Faction_Index) return Natural is
      N : Natural := 0;
   begin
      for I in 1 .. G.B_N loop
         if G.B (I).Faction = Slot then
            N := N + 1;
         end if;
      end loop;
      return N;
   end Side_Bases;

   function Takeable (G : State; Slot : Faction_Index; Bi : Base_Index) return Boolean is
     (At_War (G, Slot, G.B (Bi).Faction) and then G.B (Bi).Size <= 2 and then G.B (Bi).Hits >= 1
      and then G.B (Bi).Raided > 0 and then G.Turn > G.B (Bi).Raided
      and then G.Turn <= G.B (Bi).Raided + Side_Raid_Gap
      and then Side_Bases (G, G.B (Bi).Faction) >= 2);

   --  v0.27.5: the units a base supported go to the nearest base of their own side (or none: free) when it changes hands
   procedure Rehome (G : in out State; Bi : Base_Index; Old : Faction_Index) is
      Best, Dist : Natural;
      Pick : Natural;
   begin
      for I in 1 .. G.U_N loop
         if G.U (I).Alive and then G.U (I).Home = G.B (Bi).Id and then G.U (I).Faction = Old then
            Pick := 0;
            Best := Natural'Last;
            for J in 1 .. G.B_N loop
               if G.B (J).Faction = Old and then J /= Bi then
                  Dist := abs (G.B (J).X - G.U (I).X) + abs (G.B (J).Y - G.U (I).Y);
                  if Dist < Best then
                     Best := Dist;
                     Pick := J;
                  end if;
               end if;
            end loop;
            G.U (I).Home := (if Pick = 0 then 0 else G.B (Pick).Id);
         end if;
      end loop;
   end Rehome;

   --  v0.29.4 offworld capture (CAP-04, our reading of the sources; TESTING BASELINE): between an offworld side and a human side the base
   --  drops to size 1 and ceil((size - 1) / 2) settler pods of the side that lost it stand on the free land next to it, first neighbour
   --  first (a tile with a base, a standing stone or another side's unit is not free; no room, fewer pods). Each pod is supported by the
   --  nearest base left to its side (none: free).
   procedure Relocate (G : in out State; Bi : Base_Index; Old, SA : Faction_Index) is
      Want : constant Natural := (if Offworld (G, Old) /= Offworld (G, SA) then G.B (Bi).Size / 2 else 0);
      Placed : Boolean;
      Got, Home, Best : Natural := 0;
      T, X, Y : Integer;
      Free : Boolean;
   begin
      if Offworld (G, Old) = Offworld (G, SA) then
         return;
      end if;
      G.B (Bi).Size := 1;
      G.B (Bi).Spec := 0;
      Best := Natural'Last;
      for J in 1 .. G.B_N loop
         if J /= Bi and then G.B (J).Faction = Old and then Dist (G, G.B (J).X, G.B (J).Y, G.B (Bi).X, G.B (Bi).Y) < Best then
            Best := Dist (G, G.B (J).X, G.B (J).Y, G.B (Bi).X, G.B (Bi).Y);
            Home := G.B (J).Id;
         end if;
      end loop;
      for D in 0 .. 7 loop
         exit when Got >= Want;
         X := G.B (Bi).X + DX (D);
         Y := G.B (Bi).Y + DY (D);
         T := Tile (G, X, Y);
         Free := T >= 0 and then G.Is_Land (T) and then G.Base_At (T) = 0 and then not G.Stone (T);
         if Free then
            for K in 1 .. G.U_N loop
               if G.U (K).Alive and then G.U (K).Faction /= Old and then Tile (G, G.U (K).X, G.U (K).Y) = T then
                  Free := False;
               end if;
            end loop;
         end if;
         if Free then
            Place_Unit (G, Old, Kind_Pod, Wrap_X (G, X), Y, Placed, Home);
            if Placed then
               Got := Got + 1;
            end if;
         end if;
      end loop;
      if Got > 0 then
         Push_Event (G, Ev_Fled, G.B (Bi).Id, Got);
      end if;
   end Relocate;

   --  a base passes to side SA as by capture (Take and Capture_For_Test)
   procedure Change_Hands (G : in out State; Bi : Base_Index; SA : Faction_Index) is
      Old : constant Faction_Index := G.B (Bi).Faction;
   begin
      G.Side (SA).Found := G.Side (SA).Found + 1;
      G.B (Bi).Faction := SA;
      Rehome (G, Bi, Old);
      G.B (Bi).Name := G.Side (SA).Found;
      G.B (Bi).Food := 0;
      G.B (Bi).Prod := 0;
      G.B (Bi).Chosen := False;
      G.B (Bi).Raided := G.Turn;
      G.B (Bi).Hits := 0;
      Relocate (G, Bi, Old, SA);
      G.B (Bi).Build := Best_Build (G, Bi);
      G.Side (SA).Taken := G.Side (SA).Taken + 1;
      G.Side (SA).Last_Raid := G.Turn;
      Push_Event (G, Ev_Taken, Old, G.B (Bi).Id);
      Refresh_Fog (G);
   end Change_Hands;

   procedure Take (G : in out State; Att : Unit_Index; Bi : Base_Index) is
   begin
      G.U (Att).Moves := 0;
      Change_Hands (G, Bi, G.U (Att).Faction);
   end Take;

   --  v0.27.7 wild life: one table of values (the rules are written up at Beasts in the spec)
   --  TESTING BASELINE, retune before release
   Wild_Anger_Pct   : constant := 2;    --  extra wake chance (%) for each backlash of the planet
   Wild_Anger_Max   : constant := 20;   --  at most this much extra
   Wild_Keep_Off    : constant := 1;    --  growth this close (or closer) to a base never wakes a beast
   Wild_Level_Top   : constant := 6;    --  the highest brood level
   Wild_Str         : constant := 8;    --  a beast's strength in eighths at brood level 0 (a unit's Mk tier counts 8)
   Wild_Grow_Num    : constant := 3;    --  a beast in growth is this / Wild_Grow_Den stronger
   Wild_Grow_Den    : constant := 2;
   Wild_Early       : constant := 30;   --  before this turn a beast fights at half strength
   Wild_Early_Base  : constant := 60;   --  before this turn it fights at half strength against a unit on its own base
   Wild_Hurt_Gap    : constant := 15;   --  a base is hurt at most once in this many turns
   Wild_Reward      : constant := 10;   --  glow seeds (energy) for a beast driven off: this x (brood level + 1)
   Wild_Move_Pct    : constant := 50;   --  a beast with nothing to strike moves one step along growth with this chance
   Wild_Sea_Div     : constant := 6;    --  the sea wakes a beast a turn at the wake chance divided by this
   Wild_Cap_Turns   : constant := 20;   --  v0.27.8: the cap grows by one every this many turns
   Wild_Due_Reach   : constant := 6;    --  a backlash's due beast wakes within this many tiles of it

   function Spawn_Pct (G : State) return Natural is
     ((case G.Life is when 0 => 17, when 1 => 33, when others => 50)
      + Natural'Min (Wild_Anger_Max, Wild_Anger_Pct * Anger (G)));

   function Tile_X (G : State; T : Integer) return Natural is
     (2 * (T mod (G.Width / 2)) + (T / (G.Width / 2)) mod 2);
   function Tile_Y (G : State; T : Integer) return Natural is (T / (G.Width / 2));

   --  the unit's side of a strike and the beast's, in eighths: a unit's Mk tier x 8 x 3 attacking or x 2 defending (x one more
   --  tier on its own base); a beast is 8 + its brood level, doubled in growth, halved early, x 2 defending or x 3 attacking
   procedure Beast_Odds (G : State; Uix : Unit_Index; Bs : Beast_Index; Unit_Attacks : Boolean; Vu, Vb : out Natural) is
      BT : constant Integer := Tile (G, G.Beast (Bs).X, G.Beast (Bs).Y);
      UT : constant Integer := Tile (G, G.U (Uix).X, G.U (Uix).Y);
      Home : constant Boolean :=
        UT >= 0 and then G.Base_At (UT) /= 0 and then G.B (G.Base_At (UT)).Faction = G.U (Uix).Faction;
      Str : Natural := Wild_Str + G.Beast (Bs).Level;
   begin
      if BT >= 0 and then G.Fungus (BT) then
         Str := Str * Wild_Grow_Num / Wild_Grow_Den;
      end if;
      if G.Turn < Wild_Early or else (not Unit_Attacks and then Home and then G.Turn < Wild_Early_Base) then
         Str := Str / 2;
      end if;
      if Unit_Attacks then
         Vu := Strength (G, Uix) * 8 * 3;
         Vb := Str * 2;
      else
         Vu := Defence (G, Uix) * 8 * 2;
         Vb := Str * 3;
      end if;
   end Beast_Odds;

   function Beast_Pct (G : State; Uix : Unit_Index; Bs : Beast_Index; Unit_Attacks : Boolean) return Natural is
      Vu, Vb : Natural;
   begin
      Beast_Odds (G, Uix, Bs, Unit_Attacks, Vu, Vb);
      return Vu * 100 / (Vu + Vb);
   end Beast_Pct;

   function Fight_Pct (G : State; Unit_Id : Natural; Slot : Natural; Unit_Attacks : Boolean) return Natural is
      Uix : constant Natural := Unit_Ix (G, Unit_Id);
   begin
      if Uix = 0 or else Slot not in 1 .. G.Beast_N or else not G.Beast (Slot).Alive then
         return 0;
      end if;
      return Beast_Pct (G, Uix, Slot, Unit_Attacks);
   end Fight_Pct;

   function Beast_Roll (G : in out State; Uix : Unit_Index; Bs : Beast_Index; Unit_Attacks : Boolean) return Boolean is
      Vu, Vb, P : Natural;
   begin
      Beast_Odds (G, Uix, Bs, Unit_Attacks, Vu, Vb);
      AC.Random.Below (G.Rng, Vu + Vb, P);
      return P < Vu;
   end Beast_Roll;

   --  a strike between a unit and a beast: the loser is gone; a unit that wins is a veteran and its side is paid
   procedure Beast_Fight (G : in out State; Uix : Unit_Index; Bs : Beast_Index; Unit_Attacks : Boolean) is
      S : constant Faction_Index := G.U (Uix).Faction;
      Glow : Natural;
   begin
      if Beast_Roll (G, Uix, Bs, Unit_Attacks) then
         Glow := Wild_Reward * (G.Beast (Bs).Level + 1);
         G.Beast (Bs).Alive := False;
         G.U (Uix).Wins := G.U (Uix).Wins + 1;
         G.Side (S).Driven := G.Side (S).Driven + 1;
         G.Side (S).Glow := G.Side (S).Glow + Glow;
         if G.Side (S).Energy <= Natural'Last - Glow then
            G.Side (S).Energy := G.Side (S).Energy + Glow;
         end if;
         if Unit_Attacks then
            G.U (Uix).Moves := G.U (Uix).Moves - Natural'Min (G.U (Uix).Moves, Steps_Per_Move);
         end if;
         Push_Event (G, Ev_Beast_Lost, S, Glow);
      else
         G.U (Uix).Alive := False;
         G.U (Uix).Moves := 0;
         G.Side (S).Beast_Lost := G.Side (S).Beast_Lost + 1;
         Push_Event (G, Ev_Beast_Won, S, G.U (Uix).Kind);
      end if;
   end Beast_Fight;

   --  a beast hurts a base: a size lost and half the stored production (a size 1 base is kept and loses its stores);
   --  at most once in Wild_Hurt_Gap turns
   procedure Hurt_Base (G : in out State; Bi : Base_Index) is
   begin
      if G.B (Bi).Wild_At /= 0 and then G.Turn < G.B (Bi).Wild_At + Wild_Hurt_Gap then
         return;
      end if;
      if Has_Fac (G.B (Bi), Fac_Bulwark) then
         G.B (Bi).Prod := G.B (Bi).Prod / 2;   --  v0.28.6: a Bulwark keeps the size (the stores still halve)
      elsif G.B (Bi).Size > 1 then
         G.B (Bi).Size := G.B (Bi).Size - 1;
         G.B (Bi).Prod := G.B (Bi).Prod / 2;
      else
         G.B (Bi).Prod := 0;
         G.B (Bi).Food := 0;
      end if;
      G.B (Bi).Wild_At := G.Turn;
      G.Side (G.B (Bi).Faction).Hurt := G.Side (G.B (Bi).Faction).Hurt + 1;
      if Has_Fac (G.B (Bi), Fac_Bulwark) then
         Push_Event (G, Ev_Walled, G.B (Bi).Id, 1);
      else
         Push_Event (G, Ev_Beast_Base, G.B (Bi).Id, G.B (Bi).Size);
      end if;
   end Hurt_Base;

   --  v0.28.4: no beast wakes within Mast_Reach of a Beacon Mast, nor on growth next to a road
   function Calm_Site (G : State; T : Integer) return Boolean is
      X : constant Integer := Tile_X (G, T);
      Y : constant Integer := Tile_Y (G, T);
      Q : Integer;
   begin
      for DY0 in -Mast_Reach .. Mast_Reach loop
         for DX0 in -2 * Mast_Reach .. 2 * Mast_Reach loop
            if Dist (G, X, Y, X + DX0, Y + DY0) <= Mast_Reach then
               Q := Tile (G, X + DX0, Y + DY0);
               if Q >= 0 and then G.Is_Land (Q)
                 and then ((G.Masts > 0 and then (G.Terr (Q) / Terr_Mast) mod 2 = 1)
                           or else (Dist (G, X, Y, X + DX0, Y + DY0) <= 1 and then (G.Terr (Q) / Terr_Road) mod 2 = 1))
               then
                  return True;
               end if;
            end if;
         end loop;
      end loop;
      return False;
   end Calm_Site;

   function Wake_Ok (G : State; T : Integer) return Boolean is
     (T >= 0 and then G.Fungus (T) and then G.Base_At (T) = 0 and then not Unit_On (G, T)
      and then Beast_At (G, Tile_X (G, T), Tile_Y (G, T)) = 0
      and then not Base_Within (G, Tile_X (G, T), Tile_Y (G, T), Wild_Keep_Off)
      and then not Calm_Site (G, T));

   procedure Wake (G : in out State; T : Integer) is
      R : Natural;
      Lv : Natural;
   begin
      AC.Random.Below (G.Rng, 2, R);
      Lv := Natural'Min (Wild_Level_Top, G.Turn / 60 + Anger (G) / 3 + R);
      for I in 1 .. Max_Beasts loop
         if not G.Beast (I).Alive then
            G.Beast (I) := (Id => G.Next_Beast, Alive => True, Sea => not G.Is_Land (T), X => Tile_X (G, T), Y => Tile_Y (G, T),
                            Level => Lv);
            G.Next_Beast := G.Next_Beast + 1;
            G.Beast_N := Natural'Max (G.Beast_N, I);
            G.Spawned := G.Spawned + 1;
            Push_Event (G, Ev_Wild, Lv, T);
            return;
         end if;
      end loop;
   end Wake;

   --  a unit stepping onto empty land growth may wake a beast (it stays where it was and keeps its steps)
   function Wild_Entry (G : in out State; T : Integer) return Boolean is
      P : Natural;
   begin
      if not G.Entry_Spawn or else not Wake_Ok (G, T) or else Beasts_Alive (G) >= Wild_Cap (G) then
         return False;
      end if;
      AC.Random.Below (G.Rng, 100, P);
      if P < Spawn_Pct (G) then
         Wake (G, T);
         return True;
      end if;
      return False;
   end Wild_Entry;

   function Target_Next_To (G : State; X, Y : Integer) return Boolean is
   begin
      for I in 1 .. G.U_N loop
         if G.U (I).Alive and then Dist (G, G.U (I).X, G.U (I).Y, X, Y) = 1 then
            return True;
         end if;
      end loop;
      return Base_Within (G, X, Y, 1);
   end Target_Next_To;

   --  the beasts' turn (after every side has moved): each strikes an adjacent unit or base, else may step along growth
   --  (towards a target if one is next to a growth tile it can reach); then the wild life the planet owes wakes, and the sea
   procedure Wild_Turn (G : in out State) is
      Top : constant Natural := G.Beast_N;
      Cand : array (0 .. 7) of Integer;
      N, Pick, Ux, Bu, T, NX, NY, Hunt : Integer;
      Acted, Changed : Boolean := False;
      Best : Integer;
      Total, Cnt : Natural;
   begin
      for B in 1 .. Top loop
         if G.Beast (B).Alive then
            Acted := False;
            for K in 0 .. 7 loop
               exit when Acted or else not G.Beast (B).Alive;
               NX := G.Beast (B).X + DX (K);
               NY := G.Beast (B).Y + DY (K);
               T := Tile (G, NX, NY);
               if T >= 0 then
                  Ux := 0;
                  for I in 1 .. G.U_N loop
                     if G.U (I).Alive and then Tile (G, G.U (I).X, G.U (I).Y) = T
                       and then (Ux = 0 or else Defence (G, I) > Defence (G, Ux))
                     then
                        Ux := I;
                     end if;
                  end loop;
                  Bu := G.Base_At (T);
                  if Ux /= 0 then
                     Beast_Fight (G, Ux, B, False);
                     Acted := True;
                     Changed := True;
                     if not G.U (Ux).Alive and then Bu /= 0 and then G.B (Bu).Faction = G.U (Ux).Faction then
                        Cnt := 0;
                        for I in 1 .. G.U_N loop
                           if G.U (I).Alive and then Tile (G, G.U (I).X, G.U (I).Y) = T then
                              Cnt := Cnt + 1;
                           end if;
                        end loop;
                        if Cnt = 0 then
                           Hurt_Base (G, Bu);   --  the last defender fell: the base is open
                        end if;
                     end if;
                  elsif Bu /= 0 then
                     Hurt_Base (G, Bu);
                     Acted := True;
                     Changed := True;
                  end if;
               end if;
            end loop;
            if not Acted then
               AC.Random.Below (G.Rng, 100, Pick);
               if Pick < Wild_Move_Pct then
                  N := 0;
                  Hunt := -1;
                  for K in 0 .. 7 loop
                     NX := G.Beast (B).X + DX (K);
                     NY := G.Beast (B).Y + DY (K);
                     T := Tile (G, NX, NY);
                     if T >= 0 and then G.Fungus (T) and then G.Base_At (T) = 0 and then Beast_At (G, NX, NY) = 0
                       and then not Unit_On (G, T) and then G.Beast (B).Sea = not G.Is_Land (T)
                     then
                        Cand (N) := T;
                        if Hunt < 0 and then Target_Next_To (G, NX, NY) then
                           Hunt := N;
                        end if;
                        N := N + 1;
                     end if;
                  end loop;
                  if N > 0 then
                     if Hunt >= 0 then
                        Best := Hunt;
                     else
                        AC.Random.Below (G.Rng, N, Best);
                     end if;
                     G.Beast (B).X := Tile_X (G, Cand (Best));
                     G.Beast (B).Y := Tile_Y (G, Cand (Best));
                  end if;
               end if;
            end if;
         end if;
      end loop;
      --  the wild life the backlashes owe the planet: one beast a turn on land growth near the last one
      if G.Beasts_Due > 0 and then Beasts_Alive (G) < Wild_Cap (G) then
         N := 0;
         for DY0 in -Wild_Due_Reach .. Wild_Due_Reach loop
            for DX0 in -2 * Wild_Due_Reach .. 2 * Wild_Due_Reach loop
               T := Tile (G, G.Due_X + DX0, G.Due_Y + DY0);
               if T >= 0 and then G.Is_Land (T) and then Dist (G, G.Due_X, G.Due_Y, G.Due_X + DX0, G.Due_Y + DY0) <= Wild_Due_Reach
                 and then Wake_Ok (G, T)
               then
                  N := N + 1;
               end if;
            end loop;
         end loop;
         if N > 0 then
            AC.Random.Below (G.Rng, N, Pick);
            for DY0 in -Wild_Due_Reach .. Wild_Due_Reach loop
               for DX0 in -2 * Wild_Due_Reach .. 2 * Wild_Due_Reach loop
                  T := Tile (G, G.Due_X + DX0, G.Due_Y + DY0);
                  if T >= 0 and then G.Is_Land (T) and then Dist (G, G.Due_X, G.Due_Y, G.Due_X + DX0, G.Due_Y + DY0) <= Wild_Due_Reach
                    and then Wake_Ok (G, T)
                  then
                     if Pick = 0 then
                        Wake (G, T);
                        G.Beasts_Due := G.Beasts_Due - 1;
                     end if;
                     Pick := Pick - 1;
                  end if;
               end loop;
            end loop;
         end if;
      end if;
      --  the sea wakes one now and then (a share of the wake chance)
      if G.Entry_Spawn and then Beasts_Alive (G) < Wild_Cap (G) then
         AC.Random.Below (G.Rng, 100, Pick);
         if Pick < Spawn_Pct (G) / Wild_Sea_Div then
            Total := 0;
            for I in 0 .. G.Tiles - 1 loop
               if not G.Is_Land (I) and then Wake_Ok (G, I) then
                  Total := Total + 1;
               end if;
            end loop;
            if Total > 0 then
               AC.Random.Below (G.Rng, Total, Pick);
               for I in 0 .. G.Tiles - 1 loop
                  if not G.Is_Land (I) and then Wake_Ok (G, I) then
                     if Pick = 0 then
                        Wake (G, I);
                     end if;
                     Pick := Pick - 1;
                  end if;
               end loop;
            end if;
         end if;
      end if;
      if Changed then
         Refresh_Yields (G);
         Refresh_Fog (G);
      end if;
   end Wild_Turn;

   --  v0.28.2 terrain movement and zones of control (the constants are in ac-game.ads, TESTING BASELINE). Alliances do not exist
   --  yet: Friendly is where a pact between two sides will count as friendly.
   function Friendly (A, B : Faction_Index) return Boolean is (A = B);

   function Terrain_At (G : State; X, Y : Integer) return Integer is
      I : constant Integer := Tile (G, X, Y);
   begin
      return (if I >= 0 and then G.Is_Land (I) then G.Terr (I) else -1);
   end Terrain_At;

   --  a land unit of another side, or a land beast, holds its own tile and every tile next to it
   function Zone_At (G : State; Slot : Faction_Index; X, Y : Integer) return Boolean is
   begin
      for K in 1 .. G.U_N loop
         if G.U (K).Alive and then not Friendly (Slot, G.U (K).Faction) and then Dist (G, G.U (K).X, G.U (K).Y, X, Y) <= 1 then
            return True;
         end if;
      end loop;
      for K in 1 .. G.Beast_N loop
         if G.Beast (K).Alive and then not G.Beast (K).Sea and then Dist (G, G.Beast (K).X, G.Beast (K).Y, X, Y) <= 1 then
            return True;
         end if;
      end loop;
      return False;
   end Zone_At;

   --  would a zone of control stop the unit's step onto (X, Y): scouts ignore zones, the unit's own base and a tile that holds a unit
   --  of its side are always open, and both tiles must lie in a zone for it to bind
   function Zone_Blocks (G : State; Uix : Unit_Index; X, Y : Integer) return Boolean is
      U : Unit_Rec renames G.U (Uix);
      I : constant Integer := Tile (G, X, Y);
      XW : constant Natural := Wrap_X (G, X);
   begin
      if U.Kind = Kind_Scout or else I < 0 then
         return False;
      elsif G.Base_At (I) /= 0 and then G.B (G.Base_At (I)).Faction = U.Faction then
         return False;
      end if;
      for K in 1 .. G.U_N loop
         if K /= Uix and then G.U (K).Alive and then G.U (K).Faction = U.Faction and then G.U (K).X = XW and then G.U (K).Y = Y then
            return False;
         end if;
      end loop;
      return Zone_At (G, U.Faction, U.X, U.Y) and then Zone_At (G, U.Faction, X, Y);
   end Zone_Blocks;

   --  what the unit's step onto tile TI costs in steps: a river or road step 1, native growth its full price, rocky land or forest
   --  Rough_Steps (a base of its own side counts as flat), the rest one move
   function Entry_Cost (G : State; Uix : Unit_Index; TI : Natural) return Natural is
      From : constant Integer := Tile (G, G.U (Uix).X, G.U (Uix).Y);
      A0 : constant Natural := (if From >= 0 then G.Terr (From) else 0);
      B0 : constant Natural := G.Terr (TI);
      --  v0.28.4: a base counts as a road tile (a road runs into it)
      A : constant Natural := (if From >= 0 and then G.Base_At (From) /= 0 and then (A0 / Terr_Road) mod 2 = 0 then A0 + Terr_Road else A0);
      B : constant Natural := (if G.Base_At (TI) /= 0 and then (B0 / Terr_Road) mod 2 = 0 then B0 + Terr_Road else B0);
   begin
      if (A / Terr_River) mod 2 = 1 and then (B / Terr_River) mod 2 = 1 then
         return River_Steps;
      elsif (A / Terr_Road) mod 2 = 1 and then (B / Terr_Road) mod 2 = 1 then
         return Road_Steps;
      elsif G.Fungus (TI) then
         return Growth_Moves * Steps_Per_Move;
      elsif B mod 2 = 1 and then not (G.Base_At (TI) /= 0 and then G.B (G.Base_At (TI)).Faction = G.U (Uix).Faction) then
         return Rough_Steps;
      else
         return Steps_Per_Move;
      end if;
   end Entry_Cost;

   function Unit_Slot (G : State; Id : Natural) return Natural is
   begin
      for K in 1 .. G.U_N loop
         if G.U (K).Alive and then G.U (K).Id = Id then
            return K;
         end if;
      end loop;
      return 0;
   end Unit_Slot;

   function Step_Cost (G : State; Id : Natural; X, Y : Integer) return Integer is
      K : constant Natural := Unit_Slot (G, Id);
      I : constant Integer := Tile (G, X, Y);
   begin
      if K = 0 or else I < 0 or else not G.Is_Land (I) or else not Adjacent (G, G.U (K).X, G.U (K).Y, X, Y)
        or else Beast_At (G, X, Y) /= 0
        or else (G.Base_At (I) /= 0 and then G.B (G.Base_At (I)).Faction /= G.U (K).Faction)
        or else (Armed (G.U (K).Kind) and then Rival_At (G, G.U (K).Faction, X, Y) /= 0)   --  an attack is not a step
      then
         return -1;
      elsif Zone_Blocks (G, K, X, Y) then
         return -2;
      else
         return Entry_Cost (G, K, I);
      end if;
   end Step_Cost;

   function In_Zone (G : State; Id : Natural) return Boolean is
      K : constant Natural := Unit_Slot (G, Id);
   begin
      return K /= 0 and then Zone_At (G, G.U (K).Faction, G.U (K).X, G.U (K).Y);
   end In_Zone;

   function Zone_Stops (G : State) return Natural is (G.Zone_Stops);

   --  v0.28.4 workers. Whether the worker in slot Uix may start the job where it stands (see the table in ac-game.ads)
   function Work_Turns (Job : Integer) return Natural is
     (case Job is when T_Road => 2, when T_Field => 3, when T_Mine => 4, when T_Clear => 3, when T_Timber => 4, when T_Mast => 6, when others => 0);

   --  may the side's worker do this job on tile T (a land tile with no base, stone or blight; only clearing on growth)
   function Tile_Job_Ok (G : State; Slot : Faction_Index; T, Job : Integer) return Boolean is
   begin
      if Job not in T_Road .. T_Mast or else T < 0 or else not G.Is_Land (T)
        or else G.Base_At (T) /= 0 or else G.Stone (T) or else G.Blight (T)
      then
         return False;
      elsif G.Fungus (T) then
         return Job = T_Clear;   --  only clearing works on native growth
      end if;
      case Job is
         when T_Road   => return (G.Terr (T) / Terr_Road) mod 2 = 0;
         when T_Field  => return Bit_Set (G.Side (Slot).Known, Adv_Works) and then not G.Farmed (T) and then G.Yld (T).N < 9
                                 and then (G.Terr (T) / Terr_Timber) mod 2 = 0;
         when T_Mine   => return Bit_Set (G.Side (Slot).Known, Adv_Works) and then Bit_Set (G.Side (Slot).Known, Adv_Mine)
                                 and then G.Farmed (T) and then not G.Mined (T) and then G.Yld (T).M < 9;
         when T_Timber => return not G.Farmed (T) and then (G.Terr (T) / Terr_Timber) mod 2 = 0;
         when T_Mast   => return (G.Terr (T) / Terr_Mast) mod 2 = 0;
         when others   => return False;
      end case;
   end Tile_Job_Ok;

   function Job_Open (G : State; Uix : Unit_Index; Job : Integer) return Boolean is
     (G.U (Uix).Alive and then G.U (Uix).Kind = Kind_Worker
      and then Tile_Job_Ok (G, G.U (Uix).Faction, Tile (G, G.U (Uix).X, G.U (Uix).Y), Job));

   function Work_Ok (G : State; Id : Natural; Job : Integer) return Boolean is
      K : constant Natural := Unit_Slot (G, Id);
   begin
      return K /= 0 and then Job_Open (G, K, Job);
   end Work_Ok;

   --  the job is done: the tile changes, the side's counts grow, and every worker of the side on the tile with that job is free again
   procedure Finish_Job (G : in out State; Uix : Unit_Index) is
      Job : constant Natural := G.U (Uix).Job;
      Slot : constant Faction_Index := G.U (Uix).Faction;
      X : constant Natural := G.U (Uix).X;
      Y : constant Natural := G.U (Uix).Y;
      T : constant Integer := Tile (G, X, Y);
   begin
      case Job is
         when T_Road =>
            G.Terr (T) := G.Terr (T) + Terr_Road;
            G.Side (Slot).Roads := G.Side (Slot).Roads + 1;
         when T_Field =>
            G.Farmed (T) := True;
            G.Yld (T).N := G.Yld (T).N + 1;
         when T_Mine =>
            G.Mined (T) := True;
            G.Yld (T).M := G.Yld (T).M + 1;
         when T_Clear =>
            G.Fungus (T) := False;
            G.Yld (T) := G.Under (T);
         when T_Timber =>
            G.Terr (T) := G.Terr (T) + Terr_Timber + (if G.Terr (T) mod 2 = 0 then Terr_Rough else 0);
            G.Yld (T).N := Natural'Max (G.Yld (T).N, 1);
            G.Yld (T).M := Natural'Max (G.Yld (T).M, 1);
         when others =>
            G.Terr (T) := G.Terr (T) + Terr_Mast;
            G.Masts := G.Masts + 1;
            Reveal_Around (G, Slot, X, Y, Mast_Sight);
      end case;
      G.Side (Slot).Jobs := G.Side (Slot).Jobs + 1;
      Push_Event (G, Ev_Worked, G.U (Uix).Id, Job);
      for K in 1 .. G.U_N loop
         if G.U (K).Alive and then G.U (K).Kind = Kind_Worker and then G.U (K).Faction = Slot and then G.U (K).X = X and then G.U (K).Y = Y
           and then G.U (K).Job = Job
         then
            G.U (K).Job := 0;
            G.U (K).Left := 0;
         end if;
      end loop;
      Refresh_Yields (G);
   end Finish_Job;

   --  the end of a turn: each group of workers (one side, one tile, one job) does a turn of work for each worker in it
   procedure Work_Turn (G : in out State) is
      Lead : Boolean;
      N, L : Natural;
   begin
      for I in 1 .. G.U_N loop
         if G.U (I).Alive and then G.U (I).Kind = Kind_Worker and then G.U (I).Job /= 0 then
            if not Job_Open (G, I, G.U (I).Job) then
               G.U (I).Job := 0;   --  the tile changed under it (growth, blight, a base)
               G.U (I).Left := 0;
            else
               Lead := True;
               N := 0;
               L := G.U (I).Left;
               for K in 1 .. G.U_N loop
                  if G.U (K).Alive and then G.U (K).Kind = Kind_Worker and then G.U (K).Faction = G.U (I).Faction
                    and then G.U (K).X = G.U (I).X and then G.U (K).Y = G.U (I).Y and then G.U (K).Job = G.U (I).Job
                  then
                     N := N + 1;
                     L := Natural'Min (L, G.U (K).Left);
                     if K < I then
                        Lead := False;
                     end if;
                  end if;
               end loop;
               if Lead then
                  L := L - Natural'Min (L, N);
                  for K in 1 .. G.U_N loop
                     if G.U (K).Alive and then G.U (K).Kind = Kind_Worker and then G.U (K).Faction = G.U (I).Faction
                       and then G.U (K).X = G.U (I).X and then G.U (K).Y = G.U (I).Y and then G.U (K).Job = G.U (I).Job
                     then
                        G.U (K).Left := L;
                     end if;
                  end loop;
                  if L = 0 then
                     Finish_Job (G, I);
                  end if;
               end if;
            end if;
         end if;
      end loop;
   end Work_Turn;

   procedure Do_Work (G : in out State; Uix : Unit_Index; Job : Integer; Result : out Result_Code) is
   begin
      if G.U (Uix).Kind /= Kind_Worker then
         Result := Err_Task;
      elsif Job = T_None then
         G.U (Uix).Job := 0;
         G.U (Uix).Left := 0;
         Result := OK;
      elsif not Job_Open (G, Uix, Job) then
         Result := Err_Task;
      else
         G.U (Uix).Job := Job;
         G.U (Uix).Left := Work_Turns (Job);
         Result := OK;
      end if;
   end Do_Work;

   function Idle_Workers (G : State; Min_Rest : Natural) return Natural is
      N : Natural := 0;
   begin
      for I in 1 .. G.U_N loop
         if G.U (I).Alive and then G.U (I).Kind = Kind_Worker and then G.U (I).Rest >= Min_Rest then
            N := N + 1;
         end if;
      end loop;
      return N;
   end Idle_Workers;

   function Yield_Value (G : State; Tile, K : Integer) return Integer is
     (if Tile in 0 .. G.Tiles - 1 and then K in 0 .. 2
      then (case K is when 0 => G.Yld (Tile).N, when 1 => G.Yld (Tile).M, when others => G.Yld (Tile).E) else 0);

   procedure Do_Move
     (G : in out State; Uix : Unit_Index; X, Y : Integer; Result : out Result_Code;
      Quiet : Boolean := False)
   is
      U : Unit_Rec renames G.U (Uix);
      I : Integer;
      TX : Natural;
      TY : Integer;
   begin
      if not U.Alive then
         Result := Err_No_Unit;
         return;
      end if;
      if U.Moves = 0 then
         Result := Err_No_Moves;
         return;
      end if;
      TY := Y;
      if not Adjacent (G, U.X, U.Y, X, TY) then
         Result := Err_Not_Reachable;
         return;
      end if;
      if not Kind_Ground (G, U.Kind, X, TY) then
         Result := Err_Not_Land;
         return;
      end if;
      I := Tile (G, X, TY);
      --  v0.27.7: a beast stands there: a scout or rover strikes it, a pod cannot
      declare
         Bs : constant Natural := Beast_At (G, X, TY);
      begin
         if Bs /= 0 then
            if not Armed (U.Kind) then
               Result := Err_Beast;
               return;
            end if;
            Beast_Fight (G, Uix, Bs, True);
            Refresh_Yields (G);
            Result := OK;
            return;
         end if;
      end;
      --  v0.25.3: onto a rival at war, a scout or rover fights or raids
      if Armed (U.Kind) then
         declare
            Def : constant Natural := Rival_At (G, U.Faction, X, TY);
         begin
            if Def /= 0 then
               Fight (G, Uix, Def);
               Refresh_Yields (G);
               Result := OK;
               return;
            elsif I >= 0 and then G.Base_At (I) /= 0 and then U.Kind = Kind_Rover
              and then Raidable (G, U.Faction, G.Base_At (I))
            then
               Raid (G, Uix, G.Base_At (I));
               Refresh_Yields (G);
               Result := OK;
               return;
            elsif I >= 0 and then G.Base_At (I) /= 0 and then U.Kind = Kind_Rover
              and then Takeable (G, U.Faction, G.Base_At (I))
            then
               Take (G, Uix, G.Base_At (I));
               Refresh_Yields (G);
               Result := OK;
               return;
            end if;
         end;
      end if;
      if I >= 0 and then G.Base_At (I) /= 0
        and then G.B (G.Base_At (I)).Faction /= U.Faction
      then
         Result := Err_Tile_Taken;
         return;
      end if;
      --  v0.28.2: a zone of control holds the unit: no step from a tile in one to another tile in one (the AI looks first, so
      --  a Quiet refusal is counted)
      if Zone_Blocks (G, Uix, X, TY) then
         if Quiet then
            G.Zone_Stops := G.Zone_Stops + 1;
         end if;
         Result := Err_Zone;
         return;
      end if;
      --  v0.27.7: empty land growth may wake a beast: the unit stays where it was, with its steps
      if I >= 0 and then G.Fungus (I) and then Wild_Entry (G, I) then
         Result := OK;
         return;
      end if;
      TX := Wrap_X (G, X);
      --  v0.27.1: native growth bites. Entering it takes Growth_Moves moves; with fewer steps left there is one
      --  chance try (steps left out of that many) and the unit is out of steps either way; a growth tile with a
      --  friendly unit or base on it can always be entered (it takes all the steps, up to the full cost)
      if I >= 0 and then G.Fungus (I) and then Entry_Cost (G, Uix, I) >= Growth_Moves * Steps_Per_Move then
         declare
            Cost : constant Natural := Growth_Moves * Steps_Per_Move;
            Friendly : Boolean := G.Base_At (I) /= 0 and then G.B (G.Base_At (I)).Faction = U.Faction;
            Roll : Natural;
            Left : constant Natural := U.Moves;
         begin
            for K in 1 .. G.U_N loop
               if K /= Uix and then G.U (K).Alive and then G.U (K).Faction = U.Faction
                 and then G.U (K).X = TX and then G.U (K).Y = Natural (TY)
               then
                  Friendly := True;
               end if;
            end loop;
            if Friendly then
               U.Moves := (if Left <= Cost then 0 else Left - Cost);
            elsif Left >= Cost then
               U.Moves := Left - Cost;
            elsif U.Kind = Kind_Worker then
               U.Moves := 0;   --  v0.28.4: a worker always gets in
            else
               AC.Random.Below (G.Rng, Cost, Roll);
               U.Moves := 0;
               if Roll >= Left then
                  if not Quiet then
                     Push_Event (G, Ev_Bogged, U.Id, I);
                  end if;
                  Result := Err_Bogged;
                  return;
               end if;
            end if;
         end;
      else
         --  v0.28.2: flat land one move, rocky land or forest Rough_Steps, a river or road step one step; a unit with a step left
         --  always gets in (it spends what it has)
         U.Moves := U.Moves - Natural'Min (U.Moves, (if I >= 0 then Entry_Cost (G, Uix, I) else Steps_Per_Move));
      end if;
      U.X := TX;
      U.Y := Natural (TY);
      if U.Job /= 0 then
         U.Job := 0;   --  v0.28.4: a step ends a worker's job
         U.Left := 0;
      end if;
      if not Quiet then   --  v0.24.4: AI steps are not listed one by one (they filled the event list)
         Push_Event (G, Ev_Moved, U.Id, I);
      end if;
      --  v0.26.6: the first unit on ruins searches them (the find follows from the tile)
      if I >= 0 and then G.Ruin (I) then
         declare
            S    : constant Faction_Index := U.Faction;
            Find : constant Natural := I mod 3;
         begin
            G.Ruin (I) := False;
            G.Side (S).Ruins := G.Side (S).Ruins + 1;
            case Find is
               when Ruin_Energy =>
                  if G.Side (S).Energy <= Natural'Last - 25 then
                     G.Side (S).Energy := G.Side (S).Energy + 25;
                  end if;
               when Ruin_Lore =>
                  G.Side (S).Progress := G.Side (S).Progress + 15;
               when others =>
                  Place_Unit (G, S, Kind_Scout, TX, Natural (TY));
            end case;
            Push_Event (G, Ev_Ruins, S, Find);
         end;
      end if;
      Refresh_Fog (G);
      Result := OK;
   end Do_Move;

   function Min_Base_Dist (G : State; X, Y : Integer) return Natural is
      D : Natural := Spacing;
   begin
      for I in 1 .. G.B_N loop
         D := Natural'Min (D, Dist (G, G.B (I).X, G.B (I).Y, X, Y));
      end loop;
      return D;
   end Min_Base_Dist;

   function Unexplored_Near (G : State; Slot : Faction_Index; X, Y : Integer) return Natural is
      N : Natural := 0;
      I : Integer;
   begin
      for DY0 in -4 .. 4 loop
         for DX0 in -4 .. 4 loop
            if Dist (G, X, Y, X + DX0, Y + DY0) <= 2 then
               I := Tile (G, X + DX0, Y + DY0);
               if I >= 0 and then not Fog_On (G, Slot, I) then
                  N := N + 1;
               end if;
            end if;
         end loop;
      end loop;
      return N;
   end Unexplored_Near;

   --  v0.27.1: how the AI and Auto value a step: plain ground weighs Walk_Weight, growth 1, so a growth tile only
   --  wins when it is more than Walk_Weight times as good (the cost of entering it)
   Walk_Weight : constant := Growth_Moves;
   function Step_Weight (G : State; X, Y : Integer) return Natural is
     (if Growth_At (G, X, Y) then 1 else Walk_Weight);

   --  a pod's step: the distance it gains from the nearest base, times Walk_Weight on plain ground and times 1 in
   --  growth (so growth wins only when it gains more than Walk_Weight times as much); a step that gains nothing
   --  scores the same either way, minus 1 in growth (plain wins ties). Negative: no gain.
   function Pod_Score (G : State; X, Y, Here_D : Integer) return Integer is
      Gain : constant Integer := Min_Base_Dist (G, X, Y) - Here_D;
   begin
      if Gain > 0 then
         return Gain * Step_Weight (G, X, Y);
      else
         return Walk_Weight * Gain - (if Growth_At (G, X, Y) then 1 else 0);
      end if;
   end Pod_Score;

   --  v0.29.6: where a sea pod may step: open sea, or a base of its own side, with no beast on it
   function Sea_Enter (G : State; Slot : Faction_Index; X, Y : Integer) return Boolean is
      I : constant Integer := Tile (G, X, Y);
   begin
      return I >= 0
        and then (if G.Base_At (I) /= 0 then G.B (G.Base_At (I)).Faction = Slot else Sea_Open (G, X, Y))
        and then Beast_At (G, X, Y) = 0;
   end Sea_Enter;

   function Can_Enter (G : State; Slot : Faction_Index; X, Y : Integer) return Boolean is
      I : constant Integer := Tile (G, X, Y);
   begin
      return I >= 0 and then G.Is_Land (I)
        and then (G.Base_At (I) = 0 or else G.B (G.Base_At (I)).Faction = Slot)
        and then Beast_At (G, X, Y) = 0;   --  v0.27.7
   end Can_Enter;

   --  v0.28.2: a step the AI may take: a tile it can enter that no zone of control closes to this unit
   function Can_Step (G : State; Uix : Unit_Index; X, Y : Integer) return Boolean is
     ((if Sea_Hull (G.U (Uix).Kind) then Sea_Enter (G, G.U (Uix).Faction, X, Y) else Can_Enter (G, G.U (Uix).Faction, X, Y))
      and then not Zone_Blocks (G, Uix, X, Y));

   --  The simple AI (v0.24.4): a pod founds once it stands on free ground at
   --  least Spacing from every base, else it steps to the neighbour farthest
   --  from the bases (and founds where it stands when no step helps); a
   --  scout steps towards the most unexplored tiles. One random draw per
   --  moving unit picks where the look round starts, so ties differ.
   --  v0.27.5: a base that cannot pay for the units it supports disbands one. Oldest false: the newest unit that is not a settler
   --  pod goes first (the newest pod if there is no other); true (the AI, ahead of time): the oldest of those.
   procedure Disband_One (G : in out State; Bi : Base_Index; Oldest : Boolean) is
      Pick : Natural := 0;
      function Better (A, B : Natural) return Boolean is   --  is unit slot A to go before slot B
         PodA : constant Boolean := G.U (A).Kind = Kind_Pod;
         PodB : constant Boolean := G.U (B).Kind = Kind_Pod;
      begin
         if PodA /= PodB then
            return PodB;
         elsif Oldest then
            return G.U (A).Id < G.U (B).Id;
         else
            return G.U (A).Id > G.U (B).Id;
         end if;
      end Better;
   begin
      for I in 1 .. G.U_N loop
         if G.U (I).Alive and then G.U (I).Home = G.B (Bi).Id and then G.U (I).Faction = G.B (Bi).Faction
           and then (Pick = 0 or else Better (I, Pick))
         then
            Pick := I;
         end if;
      end loop;
      if Pick /= 0 then
         G.U (Pick).Alive := False;
         G.Side (G.B (Bi).Faction).Disbanded := G.Side (G.B (Bi).Faction).Disbanded + 1;
         Push_Event (G, Ev_Disband, G.B (Bi).Id, G.U (Pick).Kind);
      end if;
   end Disband_One;

   procedure Fix_Support (G : in out State; Bi : Base_Index) is
   begin
      while Support_Cost (G, Bi) > Gross_Prod (G, Bi) loop
         Disband_One (G, Bi, False);
      end loop;
   end Fix_Support;

   --  v0.27.8 idle settler pods. A pod that has roamed Pod_Patience_Turns settles: it looks (breadth first, round obstacles and
   --  beasts) for the best legal site within Pod_Reach steps and founds there; else for blight within Pod_Blight_Reach steps to clear;
   --  else for the nearest own base with room (below its size limit) to join. With none of the three it roams on, and stands down
   --  once it is Pod_Stand_Turns old. TESTING BASELINE, retune before release.
   Pod_Reach        : constant := 16;   --  v0.29.6: a pod looks for a site as far as it would walk to join a base (Pod_Join_Reach; was 8)
   Pod_Join_Turns   : constant := Pod_Patience_Turns + 3;   --  a pod that found no site to found or clean first roams on, then joins a base
   Pod_Blight_Reach : constant := 8;
   Pod_Join_Reach   : constant := 16;
   Pod_Stand_Turns  : constant := Pod_Patience_Turns + 6;   --  from this age on only a goal one step away counts: found, clean or join at once, else stand down
   Pod_Last_Turns   : constant := Pod_Stand_Turns + 2;   --  v0.28.5: from this age on only a goal on its own tile counts (no more steps to and fro round a beast)
   Pod_Keep_Off     : constant := 2;   --  a pod never ends a step this close to a wild beast (it routes round)
   Pod_Growth_Off   : constant := 4;   --  nor in growth this close to one, unless an armed unit of its side stands with it
   Escort_Reach     : constant := 6;   --  an armed unit this close to a threatened pod goes to it
   Escort_Beast     : constant := 5;   --  a pod is threatened with a wild beast this close

   --  an armed unit (scout or rover) of the pod's side on its tile
   function Escorted (G : State; Uix : Unit_Index) return Boolean is
   begin
      for I in 1 .. G.U_N loop
         if G.U (I).Alive and then Armed (G.U (I).Kind) and then G.U (I).Faction = G.U (Uix).Faction
           and then G.U (I).X = G.U (Uix).X and then G.U (I).Y = G.U (Uix).Y
         then
            return True;
         end if;
      end loop;
      return False;
   end Escorted;

   type Pod_Goal is (Goal_None, Goal_Found, Goal_Cleanse, Goal_Join);

   --  the plan of a settling pod: its goal and the direction of the first step (-1: act where it stands)
   procedure Pod_Plan (G : State; Uix : Unit_Index; Goal : out Pod_Goal; Dir : out Integer) is
      Join_Ok : constant Boolean := G.U (Uix).Age >= Pod_Join_Turns;
      Late : constant Boolean := G.U (Uix).Age >= Pod_Stand_Turns;
      Last : constant Integer := (if G.U (Uix).Age >= Pod_Last_Turns then 0 else 1);   --  the farthest goal a late pod still takes, in steps
      Slot : constant Faction_Index := G.U (Uix).Faction;
      X0 : constant Integer := G.U (Uix).X;
      Y0 : constant Integer := G.U (Uix).Y;
      Esc : constant Boolean := Escorted (G, Uix);
      R : constant := Pod_Join_Reach;
      Cols : constant := 4 * R + 1;
      Rows : constant := 2 * R + 1;
      type Depth_T is range 0 .. 60;
      type Dir_T is range -1 .. 7;
      type Seen_Array is array (0 .. Rows * Cols - 1) of Depth_T;
      type Dir_Array is array (0 .. Rows * Cols - 1) of Dir_T;
      type Queue_Array is array (1 .. Rows * Cols) of Short_Integer;
      Seen : Seen_Array;
      First : Dir_Array;
      Queue : Queue_Array;
      Head, Tail : Natural;
      Best_F, Best_B, Best_J : Integer;
      Dir_F, Dir_B, Dir_J : Integer;
      Score, Q, OX, OY, NOX, NOY, D, T, NX, NY : Integer;
      function Cell (OX, OY : Integer) return Integer is ((OY + R) * Cols + (OX + 2 * R));
      function Site_Ok (X, Y : Integer) return Boolean is
         T : constant Integer := Tile (G, X, Y);
      begin
         return G.Sites_Open and then T >= 0 and then G.Is_Land (T) and then G.Base_At (T) = 0 and then not G.Stone (T)
           and then G.B_N < Max_Bases and then Min_Base_Dist (G, X, Y) >= Min_Found_Dist
           and then not Beast_Within (G, X, Y, Pod_Keep_Off);
      end Site_Ok;
      procedure Sweep (Growth_Ok : Boolean) is
      begin
         Seen := [others => 0];
         First := [others => -1];
         Head := 1;
         Tail := 1;
         Queue (1) := Short_Integer (Cell (0, 0));
         Seen (Cell (0, 0)) := 1;
         Best_F := Integer'First;
         Best_B := Integer'Last;
         Best_J := Integer'Last;
         Dir_F := -1;
         Dir_B := -1;
         Dir_J := -1;
         while Head <= Tail loop
            Q := Integer (Queue (Head));
            Head := Head + 1;
            OX := Q mod Cols - 2 * R;
            OY := Q / Cols - R;
            D := Integer (Seen (Q)) - 1;
            NX := X0 + OX;
            NY := Y0 + OY;
            T := Tile (G, NX, NY);
            if Site_Ok (NX, NY) and then D <= Pod_Reach and then (D <= Last or else not Late) then
               Score := 30 * Integer'Min (Min_Base_Dist (G, NX, NY), Spacing) - 8 * D + Site_Food (G, NX, NY) / 2
                 - (if Growth_At (G, NX, NY) then 15 else 0);
               if Score > Best_F then
                  Best_F := Score;
                  Dir_F := Integer (First (Q));
               end if;
            end if;
            if T >= 0 and then G.Blight (T) and then D <= Pod_Blight_Reach and then D < Best_B and then (D <= Last or else not Late) then
               Best_B := D;
               Dir_B := Integer (First (Q));
            end if;
            if T >= 0 and then G.Base_At (T) /= 0 and then G.B (G.Base_At (T)).Faction = Slot
              and then G.B (G.Base_At (T)).Size < Pop_Limit (G, G.Base_At (T)) and then D < Best_J and then (D <= Last or else not Late)
            then
               Best_J := D;
               Dir_J := Integer (First (Q));
            end if;
            if D < R then
               for K in 0 .. 7 loop
                  NOX := OX + DX (K);
                  NOY := OY + DY (K);
                  if abs NOY <= R and then abs NOX <= 2 * R and then Seen (Cell (NOX, NOY)) = 0 then
                     if Can_Enter (G, Slot, NX + DX (K), NY + DY (K)) and then not G.Stone (Tile (G, NX + DX (K), NY + DY (K)))
                       and then (D > 0 or else not Zone_Blocks (G, Uix, NX + DX (K), NY + DY (K)))
                       and then not Beast_Within (G, NX + DX (K), NY + DY (K), Pod_Keep_Off)
                       and then (Growth_Ok or else not Growth_At (G, NX + DX (K), NY + DY (K)))
                       and then (Esc or else not Growth_At (G, NX + DX (K), NY + DY (K))
                                 or else not Beast_Within (G, NX + DX (K), NY + DY (K), Pod_Growth_Off))
                     then
                        Seen (Cell (NOX, NOY)) := Depth_T (D + 2);
                        First (Cell (NOX, NOY)) := (if D = 0 then Dir_T (K) else First (Q));
                        Tail := Tail + 1;
                        Queue (Tail) := Short_Integer (Cell (NOX, NOY));
                     end if;
                  end if;
               end loop;
            end if;
         end loop;
      end Sweep;
   begin
      Goal := Goal_None;
      Dir := -1;
      for Pass in 1 .. 2 loop   --  plain ground first; through growth only when that finds nothing
         Sweep (Growth_Ok => Pass = 2);
         if Best_F > Integer'First then
            Goal := Goal_Found;
            Dir := Dir_F;
            return;
         elsif Best_B < Integer'Last then
            Goal := Goal_Cleanse;
            Dir := Dir_B;
            return;
         elsif Best_J < Integer'Last and then Join_Ok then
            Goal := Goal_Join;
            Dir := Dir_J;
            return;
         end if;
      end loop;
   end Pod_Plan;

   --  v0.27.8 exploring: a scout or rover with nothing unseen about it heads for the nearest ground that has some within
   --  Explore_Reach steps (breadth first over plain ground, round beasts), so two sides on one land still meet however the walk fell.
   --  The first step's direction, or -1. Through lets the search cross growth (v0.28.5, tried when it found nothing round it).
   Explore_Reach : constant := 12;
   Explore_Min   : constant := 3;   --  unseen tiles about a spot before it is worth the trip
   function Explore_Dir (G : State; Uix : Unit_Index; Through : Boolean := False) return Integer is
      Slot : constant Faction_Index := G.U (Uix).Faction;
      X0 : constant Integer := G.U (Uix).X;
      Y0 : constant Integer := G.U (Uix).Y;
      R : constant := Explore_Reach;
      Cols : constant := 4 * R + 1;
      Rows : constant := 2 * R + 1;
      type Depth_T is range 0 .. 40;
      type Dir_T is range -1 .. 7;
      type Seen_Array is array (0 .. Rows * Cols - 1) of Depth_T;
      type Dir_Array is array (0 .. Rows * Cols - 1) of Dir_T;
      type Queue_Array is array (1 .. Rows * Cols) of Short_Integer;
      Seen : Seen_Array := [others => 0];
      First : Dir_Array := [others => -1];
      Queue : Queue_Array;
      Head : Natural := 1;
      Tail : Natural := 1;
      Q, OX, OY, NOX, NOY, D, NX, NY : Integer;
      function Cell (OX, OY : Integer) return Integer is ((OY + R) * Cols + (OX + 2 * R));
   begin
      Queue (1) := Short_Integer (Cell (0, 0));
      Seen (Cell (0, 0)) := 1;
      while Head <= Tail loop
         Q := Integer (Queue (Head));
         Head := Head + 1;
         OX := Q mod Cols - 2 * R;
         OY := Q / Cols - R;
         D := Integer (Seen (Q)) - 1;
         NX := X0 + OX;
         NY := Y0 + OY;
         if D > 0 and then Unexplored_Near (G, Slot, NX, NY) >= Explore_Min then
            return Integer (First (Q));
         end if;
         if D < R then
            for K in 0 .. 7 loop
               NOX := OX + DX (K);
               NOY := OY + DY (K);
               if abs NOY <= R and then abs NOX <= 2 * R and then Seen (Cell (NOX, NOY)) = 0
                 and then (if Sea_Hull (G.U (Uix).Kind) then Sea_Enter (G, Slot, NX + DX (K), NY + DY (K))
                           else Can_Enter (G, Slot, NX + DX (K), NY + DY (K)))   --  v0.30.2: a sea scout explores over open sea
                 and then (Through or else not Growth_At (G, NX + DX (K), NY + DY (K)))
                 and then (D > 0 or else not Zone_Blocks (G, Uix, NX + DX (K), NY + DY (K)))
                 and then not G.Stone (Tile (G, NX + DX (K), NY + DY (K)))
                 and then not Beast_Within (G, NX + DX (K), NY + DY (K), Pod_Keep_Off)
               then
                  Seen (Cell (NOX, NOY)) := Depth_T (D + 2);
                  First (Cell (NOX, NOY)) := (if D = 0 then Dir_T (K) else First (Q));
                  Tail := Tail + 1;
                  Queue (Tail) := Short_Integer (Cell (NOX, NOY));
               end if;
            end loop;
         end if;
      end loop;
      return -1;
   end Explore_Dir;

   --  a settler pod standing on its own base with room joins it: the size it cost comes back
   procedure Do_Join (G : in out State; Uix : Unit_Index; Result : out Result_Code) is
      U : Unit_Rec renames G.U (Uix);
      T : constant Integer := Tile (G, U.X, U.Y);
      Bi : Natural;
   begin
      if not U.Alive then
         Result := Err_No_Unit;
      elsif U.Kind /= Kind_Pod then
         Result := Err_Not_Pod;
      elsif T < 0 or else G.Base_At (T) = 0 or else G.B (G.Base_At (T)).Faction /= U.Faction
        or else G.B (G.Base_At (T)).Size >= Pop_Limit (G, G.Base_At (T))
      then
         Result := Err_Tile_Taken;
      else
         Bi := G.Base_At (T);
         G.B (Bi).Size := G.B (Bi).Size + 1;
         U.Alive := False;
         U.Moves := 0;
         G.Side (U.Faction).Joined := G.Side (U.Faction).Joined + 1;
         G.Side (U.Faction).Gave_Up := G.Turn;
         Push_Event (G, Ev_Pod_Join, G.B (Bi).Id, G.B (Bi).Size);
         Refresh_Yields (G);
         Result := OK;
      end if;
   end Do_Join;

   --  a settler pod with nowhere to found, clean or join stands down (it is disbanded at the base nearest to it)
   procedure Do_Stand (G : in out State; Uix : Unit_Index) is
      U : Unit_Rec renames G.U (Uix);
      Near : Natural := 0;
      Best : Natural := Natural'Last;
   begin
      for B in 1 .. G.B_N loop
         if G.B (B).Faction = U.Faction and then Dist (G, G.B (B).X, G.B (B).Y, U.X, U.Y) < Best then
            Best := Dist (G, G.B (B).X, G.B (B).Y, U.X, U.Y);
            Near := B;
         end if;
      end loop;
      U.Alive := False;
      U.Moves := 0;
      G.Side (U.Faction).Stood := G.Side (U.Faction).Stood + 1;
      G.Side (U.Faction).Gave_Up := G.Turn;
      Push_Event (G, Ev_Pod_Join, (if Near = 0 then 0 else G.B (Near).Id), 0);
   end Do_Stand;

   --  v0.29.6 a sea pod's turn (our own rule): it looks over open sea within Sea_Reach steps for the best free site (at least
   --  Spacing from every base, scored like a land pod's site) and steps towards it, founding once it stands on it; with
   --  nowhere to go it waits, and stands down at Pod_Stand_Turns
   Sea_Reach : constant := 12;
   procedure Sea_Plan (G : State; Uix : Unit_Index; Found : out Boolean; Dir : out Integer) is
      Slot : constant Faction_Index := G.U (Uix).Faction;
      X0 : constant Integer := G.U (Uix).X;
      Y0 : constant Integer := G.U (Uix).Y;
      R : constant := Sea_Reach;
      Cols : constant := 4 * R + 1;
      Rows : constant := 2 * R + 1;
      type Depth_T is range 0 .. 2 * R + 2;
      type Dir_T is range -1 .. 7;
      type Seen_Array is array (0 .. Rows * Cols - 1) of Depth_T;
      type Dir_Array is array (0 .. Rows * Cols - 1) of Dir_T;
      type Queue_Array is array (1 .. Rows * Cols) of Natural;
      Seen : Seen_Array := [others => 0];
      First : Dir_Array := [others => -1];
      Queue : Queue_Array := [others => 0];
      Head : Positive := 1;
      Tail : Positive := 1;
      Best : Integer := Integer'First;
      Q, OX, OY, NOX, NOY, D, T, NX, NY, Score : Integer;
      function Cell (OX, OY : Integer) return Natural is (Natural ((OY + R) * Cols + (OX + 2 * R)))
      with Pre => abs OX <= 2 * R and then abs OY <= R;
   begin
      Found := False;
      Dir := -1;
      Queue (1) := Cell (0, 0);
      Seen (Cell (0, 0)) := 1;
      while Head <= Tail loop
         Q := Queue (Head);
         Head := Head + 1;
         OX := Q mod Cols - 2 * R;
         OY := Q / Cols - R;
         D := Integer (Seen (Q)) - 1;
         NX := X0 + OX;
         NY := Y0 + OY;
         T := Tile (G, NX, NY);
         if T >= 0 and then G.Sites_Open and then G.B_N < Max_Bases and then G.Base_At (T) = 0 and then Sea_Open (G, NX, NY)
           and then Min_Base_Dist (G, NX, NY) >= Spacing and then not Beast_Within (G, NX, NY, Pod_Keep_Off)
         then
            Score := Site_Food (G, NX, NY) / 2 - 8 * D;
            if Score > Best then
               Best := Score;
               Found := True;
               Dir := Integer (First (Q));
            end if;
         end if;
         if D < R then
            for K in 0 .. 7 loop
               NOX := OX + DX (K);
               NOY := OY + DY (K);
               if abs NOY <= R and then abs NOX <= 2 * R and then Seen (Cell (NOX, NOY)) = 0
                 and then Sea_Enter (G, Slot, NX + DX (K), NY + DY (K))
                 and then (D > 0 or else not Zone_Blocks (G, Uix, NX + DX (K), NY + DY (K)))
                 and then not Beast_Within (G, NX + DX (K), NY + DY (K), Pod_Keep_Off)
               then
                  Seen (Cell (NOX, NOY)) := Depth_T (D + 2);
                  First (Cell (NOX, NOY)) := (if D = 0 then Dir_T (K) else First (Q));
                  Tail := Tail + 1;
                  Queue (Tail) := Cell (NOX, NOY);
               end if;
            end loop;
         end if;
      end loop;
   end Sea_Plan;

   procedure Sea_Pod_Turn (G : in out State; Uix : Unit_Index; Acts : in out Natural) is
      Found : Boolean;
      Dir : Integer;
      R : Result_Code := OK;
   begin
      if G.U (Uix).Moves = 0 then
         return;
      end if;
      --  v0.30.2: a side with no base yet founds where its pod stands, when the tile allows it (the sea side's start site was picked for it)
      if G.Side (G.U (Uix).Faction).Found = 0 then
         Do_Found (G, Uix, R);
         if R = OK then
            Acts := Acts + 1;
            return;
         end if;
      end if;
      Sea_Plan (G, Uix, Found, Dir);
      if Found and then Dir < 0 then
         Do_Found (G, Uix, R);
      elsif Found then
         Do_Move (G, Uix, G.U (Uix).X + DX (Dir), G.U (Uix).Y + DY (Dir), R, Quiet => True);
      else
         R := Err_No_Moves;
      end if;
      if R = OK then
         Acts := Acts + 1;
      elsif G.U (Uix).Age >= Pod_Stand_Turns then
         Do_Stand (G, Uix);
         Acts := Acts + 1;
      end if;
   end Sea_Pod_Turn;

   --  v0.28.3 the AI and Auto budget (our own rule). Citizens a base's calming cannot hold, with its mood as it is now (specialists not counted:
   --  they are the last resort). A side raises mood while that helps (the first level that leaves the fewest bases needing calm, up to
   --  its cap), takes a step of mood back when nobody needs it, and otherwise nudges coin up when its reserve is low and study up when it is high.
   AI_Mood_Max        : constant := 70;   --  the most mood the AI buys (v0.29.2: 70, was 60; a side's cap is 40 to 80)
   Reserve_Low_Turns  : constant := 3;     --  a reserve below this many turns of upkeep (at least 1) raises coin
   Glut_Floor         : constant := 20;    --  v0.28.5: ... but coin keeps at least this share (the buying goes on)
   Reserve_Glut       : constant := 200;   --  v0.28.5: this much more and coin gives to study even while mood is up
   Reserve_High_Floor : constant := 100;   --  a reserve past this plus 6 turns of upkeep raises study
   function Calm_Needed (G : State; Slot : Faction_Index) return Natural is
      N : Natural := 0;
   begin
      for I in 1 .. G.B_N loop
         if G.B (I).Faction = Slot and then Restless_Bare (G, I) > Inspired_Of (G, I) then
            N := N + 1;
         end if;
      end loop;
      return N;
   end Calm_Needed;

   procedure Set_Shares (G : in out State; Slot : Faction_Index; C, M : Natural) is
   begin
      G.Side (Slot).Coin_Pct := C;
      G.Side (Slot).Mood_Pct := M;
      Fit_Budget (G.Side (Slot));
   end Set_Shares;

   procedure Plan_Budget (G : in out State; Slot : Faction_Index) is
      Need0, Need, Best : Natural;
      C0 : constant Natural := G.Side (Slot).Coin_Pct;
      M0 : constant Natural := G.Side (Slot).Mood_Pct;
      Cap : constant Natural := G.Side (Slot).Cap_Pct;
      M, Best_M : Natural;
      Bill : constant Natural := Upkeep_Bill (G, Slot);
   begin
      Need0 := Calm_Needed (G, Slot);
      if Need0 > 0 then
         Best := Need0;
         Best_M := M0;
         M := M0;
         while M + Budget_Step <= Integer'Min (Cap, AI_Mood_Max) loop
            M := M + Budget_Step;
            Set_Shares (G, Slot, C0, M);
            Need := Calm_Needed (G, Slot);
            if Need < Best then
               Best := Need;
               Best_M := M;
            end if;
            exit when Need = 0;
         end loop;
         Set_Shares (G, Slot, C0, Best_M);
      elsif M0 > 0 then
         Set_Shares (G, Slot, C0, M0 - Budget_Step);
         if Calm_Needed (G, Slot) > 0 then
            Set_Shares (G, Slot, C0, M0);
         end if;
      elsif G.Side (Slot).Energy < Reserve_Low_Turns * Integer'Max (1, Bill) then
         if C0 + Budget_Step <= Cap and then 100 - C0 - M0 >= Budget_Step then
            Set_Shares (G, Slot, C0 + Budget_Step, M0);
         end if;
      elsif G.Side (Slot).Energy >= Reserve_High_Floor + 6 * Bill then
         if C0 >= Budget_Step and then 100 - C0 - M0 + Budget_Step <= Cap then
            Set_Shares (G, Slot, C0 - Budget_Step, M0);
         end if;
      end if;
      --  v0.28.5: a reserve far past what the upkeep asks (and no room for study left by a mood that has to stay up) moves coin to study too:
      --  a side that riots all game with 3000 energy in the bank had no study points at all
      if (Need0 > 0 or else M0 > 0) and then G.Side (Slot).Energy >= Reserve_High_Floor + 6 * Bill + Reserve_Glut
        and then G.Side (Slot).Coin_Pct >= Glut_Floor + Budget_Step and then 100 - G.Side (Slot).Coin_Pct - G.Side (Slot).Mood_Pct + Budget_Step <= Cap
      then
         Set_Shares (G, Slot, G.Side (Slot).Coin_Pct - Budget_Step, G.Side (Slot).Mood_Pct);
      end if;
      --  a reserve that the income cannot save from selling a facility (income and reserve below the upkeep) comes before mood and study:
      --  coin takes a step from study, then from mood, until the bill is covered or coin is at its cap
      loop
         --  v0.29.2: and a side whose income is under the bill keeps coin up until its reserve holds six turns of the bill (mood above 60 per cent had
         --  sides running a deficit until the reserve was gone and a facility was sold)
         exit when G.Side (Slot).Coin_Pct + Budget_Step > Cap
           or else (G.Side (Slot).Energy + Income_Of (G, Slot) >= Bill + 1
                    and then (Income_Of (G, Slot) >= Bill or else G.Side (Slot).Energy >= 6 * Bill));
         if 100 - G.Side (Slot).Coin_Pct - G.Side (Slot).Mood_Pct >= Budget_Step then
            Set_Shares (G, Slot, G.Side (Slot).Coin_Pct + Budget_Step, G.Side (Slot).Mood_Pct);
         elsif G.Side (Slot).Mood_Pct >= Budget_Step then
            Set_Shares (G, Slot, G.Side (Slot).Coin_Pct + Budget_Step, G.Side (Slot).Mood_Pct - Budget_Step);
         else
            exit;
         end if;
      end loop;
      Refresh_Yields (G);
   end Plan_Budget;

   --  v0.28.4 the AI's workers. A worker with no job looks (within Worker_Reach of itself, on its land mass) for the best job its side's bases
   --  want and no other worker of the side stands on: class 0 clear blight (cleanse) and growth round a base, class 1 field and mine
   --  works, class 2 a Timber Belt at a base that pollutes, class 3 a Beacon Mast where growth lies near a base, class 4 a road along a
   --  greedy line from each base to the next one (the later base of the pair). It walks there (round beasts), starts the job and
   --  keeps to it. With none for Worker_Rest_Turns turns it stands down (Ev_Stood). TESTING BASELINE, retune before release.
   --  v0.29.4 (TFM-24, AIB-06): the reach is counted in steps of a walk round water, stones, beasts and foreign bases (a search over the
   --  tiles within Worker_Reach), so a worker never stalls behind an obstacle; the jobs are wider: blight within two steps of a base, growth
   --  and plots on every tile next to it (class 4 after the worked tile), a road to every base of the side within Road_Link; a goal another
   --  worker of the side walks to is taken. A worker with no job stands down only while its side has more than Workers_Keep; otherwise it
   --  waits at the nearest base of its side.
   Worker_Reach : constant := 16;
   Mast_Growth  : constant := 2;    --  growth tiles round a base (within 3) that call for a Beacon Mast

   type Goal_Rec is record
      Tile : Integer := -1;
      Job  : Natural := 0;
      Cls  : Natural := 99;
      D    : Natural := 0;
   end record;

   --  another worker of the side stands on the tile
   --  v0.29.1 the machine brain (our own design, section 22 of the design doc): one chooser for Auto, every machine side, a base's own
   --  pick and Pick for me. Options are scored (see ac-game-brain.adb); the best score wins and a tie goes to the lower option.
   --  v0.29.6: a free site at least Spacing from every base within Site_Look steps of X, Y: on open sea (Sea) or on land of the
   --  same land mass as X, Y
   Site_Look : constant := 6;
   function Site_Within (G : State; X, Y : Integer; Sea : Boolean) return Boolean is
      Home : constant Integer := Tile (G, X, Y);
      T : Integer;
   begin
      for DY0 in -Site_Look .. Site_Look loop
         for DX0 in -2 * Site_Look .. 2 * Site_Look loop
            if (DX0 + DY0) mod 2 = 0 and then Dist (G, X, Y, X + DX0, Y + DY0) <= Site_Look then
               T := Tile (G, X + DX0, Y + DY0);
               if T >= 0 and then G.Base_At (T) = 0
                 and then (if Sea then Sea_Open (G, X + DX0, Y + DY0)
                           else G.Is_Land (T) and then not G.Stone (T) and then Home >= 0 and then G.Mass (T) = G.Mass (Home))
                 and then Min_Base_Dist (G, X + DX0, Y + DY0) >= Spacing
               then
                  return True;
               end if;
            end if;
         end loop;
      end loop;
      return False;
   end Site_Within;

   package Brain is
      type Build_Table is array (Build_Kind) of Integer;
      type Adv_Table is array (Advance) of Integer;
      function Build_Table_Of (G : State; Bi : Base_Index) return Build_Table;
      function Adv_Table_Of (G : State; Slot : Faction_Index) return Adv_Table;
      function Job_Score (Cls, D : Natural; Job : Integer) return Integer;
      function Keep_Reserve (G : State; Slot : Faction_Index) return Natural;
   end Brain;
   package body Brain is separate;

   function Build_Score (G : State; Bi : Base_Index; K : Build_Kind) return Integer is (Brain.Build_Table_Of (G, Bi) (K));

   function Best_Build (G : State; Bi : Base_Index) return Build_Kind is
      T : constant Brain.Build_Table := Brain.Build_Table_Of (G, Bi);
      Best : Build_Kind := (if Base_Can_Make (G, Bi, Kind_Pod) then Kind_Pod else Kind_Works);   --  v0.29.6: a sea base falls back on field works
   begin
      for K in Build_Kind loop
         if T (K) > T (Best) then
            Best := K;
         end if;
      end loop;
      return Best;
   end Best_Build;

   function Research_Score (G : State; Slot : Faction_Index; A : Advance) return Integer is (Brain.Adv_Table_Of (G, Slot) (A));

   function Best_Research (G : State; Slot : Faction_Index) return Integer is
      T : constant Brain.Adv_Table := Brain.Adv_Table_Of (G, Slot);
      Best : Integer := -1;
   begin
      for A in Advance loop
         if T (A) > Integer'First and then (Best < 0 or else T (A) > T (Best)) then
            Best := A;
         end if;
      end loop;
      return Best;
   end Best_Research;

   function Claimed (G : State; Uix : Unit_Index; T : Integer; Goals : Boolean := False) return Boolean is
   begin
      for K in 1 .. G.U_N loop
         if K /= Uix and then G.U (K).Alive and then G.U (K).Kind = Kind_Worker and then G.U (K).Faction = G.U (Uix).Faction
           and then (Tile (G, G.U (K).X, G.U (K).Y) = T or else (Goals and then G.U (K).Left > 0 and then (G.U (K).Left - 1) / 8 = T))
         then
            return True;
         end if;
      end loop;
      return False;
   end Claimed;

   --  v0.29.4 the walk: a breadth-first search from the worker over the tiles within Worker_Reach (a window round it; the map wraps east
   --  to west) that it may enter on its own land mass: no standing stone, no beast within Pod_Keep_Off, no foreign base, and no armed unit
   --  of a side at war with it within Worker_Foe_Keep (its own bases excepted: there it shelters). v0.30.1: Avoid_Growth (the go-to of a
   --  unit; the workers keep the default) also leaves out native growth
   Worker_Foe_Keep : constant := 2;   --  (TESTING BASELINE)
   Foe_Max : constant := 32;          --  the armed foes near a worker it keeps track of
   type Foe_Array is array (1 .. Foe_Max) of Integer;
   Walk_R : constant := Worker_Reach;
   Walk_W : constant := 4 * Walk_R + 1;
   Walk_H : constant := 2 * Walk_R + 1;
   subtype Walk_Index is Natural range 0 .. Walk_W * Walk_H - 1;
   Unwalked : constant Natural := Natural'Last;
   type Walk_Steps_Array is array (Walk_Index) of Natural;
   type Walk_Prev_Array is array (Walk_Index) of Integer;
   type Walk_Rec is record
      OX, OY : Integer := 0;
      Steps  : Walk_Steps_Array := [others => Unwalked];
      Prev   : Walk_Prev_Array := [others => -1];
      Foe_N  : Natural := 0;
      Foe_X, Foe_Y : Foe_Array := [others => 0];
   end record;

   function Foe_Near (G : State; W : Walk_Rec; X, Y : Integer; R : Natural) return Boolean is
   begin
      for F in 1 .. W.Foe_N loop
         if Dist (G, X, Y, W.Foe_X (F), W.Foe_Y (F)) <= R then
            return True;
         end if;
      end loop;
      return False;
   end Foe_Near;

   function Own_Base_At (G : State; Slot : Faction_Index; T : Integer) return Boolean is
     (T >= 0 and then G.Base_At (T) /= 0 and then G.B (G.Base_At (T)).Faction = Slot);

   --  the window index of (X, Y), -1 outside the window
   function Walk_Ix (G : State; W : Walk_Rec; X, Y : Integer) return Integer is
      Wd : constant Integer := Integer'Max (1, G.Width);
      DX0 : Integer := ((X - W.OX) mod Wd + Wd) mod Wd;
      DY0 : constant Integer := Y - W.OY;
   begin
      if DX0 > Wd / 2 then
         DX0 := DX0 - Wd;
      end if;
      if abs DX0 > 2 * Walk_R or else abs DY0 > Walk_R then
         return -1;
      end if;
      return (DY0 + Walk_R) * Walk_W + (DX0 + 2 * Walk_R);
   end Walk_Ix;

   procedure Walk_From (G : State; Uix : Unit_Index; W : out Walk_Rec; Avoid_Growth : Boolean := False) is
      type Queue_Array is array (Walk_Index) of Walk_Index;
      Q : Queue_Array := [others => 0];
      Head, Tail : Natural := 0;
      Me : constant Integer := Tile (G, G.U (Uix).X, G.U (Uix).Y);
      Ix, Cx, Cy, Nx, Ny, Nt, Ni : Integer;
   begin
      W := (OX => G.U (Uix).X, OY => G.U (Uix).Y, others => <>);
      if Me < 0 then
         return;
      end if;
      for K in 1 .. G.U_N loop
         if G.U (K).Alive and then Armed (G.U (K).Kind) and then At_War (G, G.U (Uix).Faction, G.U (K).Faction)
           and then Dist (G, W.OX, W.OY, G.U (K).X, G.U (K).Y) <= Worker_Reach + Worker_Foe_Keep and then W.Foe_N < Foe_Max
         then
            W.Foe_N := W.Foe_N + 1;
            W.Foe_X (W.Foe_N) := G.U (K).X;
            W.Foe_Y (W.Foe_N) := G.U (K).Y;
         end if;
      end loop;
      Ix := Walk_Ix (G, W, W.OX, W.OY);
      W.Steps (Ix) := 0;
      Q (Tail) := Ix;
      Tail := Tail + 1;
      while Head < Tail loop
         Ix := Q (Head);
         Head := Head + 1;
         exit when W.Steps (Ix) >= Worker_Reach;
         Cx := W.OX + Ix mod Walk_W - 2 * Walk_R;
         Cy := W.OY + Ix / Walk_W - Walk_R;
         for D in 0 .. 7 loop
            Nx := Cx + DX (D);
            Ny := Cy + DY (D);
            Nt := Tile (G, Nx, Ny);
            Ni := Walk_Ix (G, W, Nx, Ny);
            if Nt >= 0 and then Ni >= 0 and then W.Steps (Ni) = Unwalked and then G.Is_Land (Nt) and then G.Mass (Nt) = G.Mass (Me)
              and then not G.Stone (Nt) and then not (Avoid_Growth and then G.Fungus (Nt)) and then Can_Enter (G, G.U (Uix).Faction, Nx, Ny) and then not Beast_Within (G, Nx, Ny, Pod_Keep_Off)
              and then (Own_Base_At (G, G.U (Uix).Faction, Nt) or else not Foe_Near (G, W, Nx, Ny, Worker_Foe_Keep))
              and then Tail <= Walk_Index'Last
            then
               W.Steps (Ni) := W.Steps (Ix) + 1;
               W.Prev (Ni) := Ix;
               Q (Tail) := Ni;
               Tail := Tail + 1;
            end if;
         end loop;
      end loop;
   end Walk_From;

   --  the steps of the walk to tile T (Unwalked: out of reach)
   function Walk_To (G : State; W : Walk_Rec; T : Integer) return Natural is
      Ix : constant Integer := (if T < 0 then -1 else Walk_Ix (G, W, Tile_X (G, T), Tile_Y (G, T)));
   begin
      return (if Ix < 0 then Unwalked else W.Steps (Ix));
   end Walk_To;

   --  the first step of the walk to tile T (the worker's own tile when T is out of reach or under it)
   procedure Walk_Next (G : State; W : Walk_Rec; T : Integer; NX, NY : out Integer) is
      Ix : Integer := (if T < 0 then -1 else Walk_Ix (G, W, Tile_X (G, T), Tile_Y (G, T)));
   begin
      NX := W.OX;
      NY := W.OY;
      if Ix < 0 or else W.Steps (Ix) = Unwalked or else W.Steps (Ix) = 0 then
         return;
      end if;
      while W.Steps (Ix) > 1 loop
         Ix := W.Prev (Ix);
      end loop;
      NX := Wrap_X (G, W.OX + Ix mod Walk_W - 2 * Walk_R);
      NY := W.OY + Ix / Walk_W - Walk_R;
   end Walk_Next;

   procedure Goto_Plan (G : State; Id : Natural; X, Y : Integer; Steps, NX, NY : out Integer) is
      K : constant Natural := Unit_Slot (G, Id);
      T : constant Integer := Tile (G, X, Y);
      W : Walk_Rec;
      D : Natural;
   begin
      Steps := -1;
      NX := -1;
      NY := -1;
      if K = 0 or else T < 0 or else G.U (K).Kind = Kind_Sea_Pod or else G.U (K).Kind = Kind_Sea_Scout or else not G.Is_Land (T) then
         return;
      end if;
      Walk_From (G, K, W, Avoid_Growth => True);   --  native growth bites and wakes creatures: a unit's walk goes round it
      D := Walk_To (G, W, T);
      if D /= Unwalked and then D <= Worker_Reach then
         Steps := D;
         Walk_Next (G, W, T, NX, NY);
      end if;
   end Goto_Plan;

   procedure Consider (G : State; Uix : Unit_Index; W : Walk_Rec; T, Job, Cls : Integer; Best : in out Goal_Rec) is
      D : Natural;
   begin
      if T < 0 or else not G.Is_Land (T) then
         return;
      end if;
      D := Walk_To (G, W, T);
      if D > Worker_Reach then
         return;
      end if;
      if Claimed (G, Uix, T, Goals => True) then
         return;
      end if;
      if Brain.Job_Score (Cls, D, Job) > Brain.Job_Score (Best.Cls, Best.D, Best.Job)
        or else (Brain.Job_Score (Cls, D, Job) = Brain.Job_Score (Best.Cls, Best.D, Best.Job) and then T < Best.Tile)
      then
         Best := (Tile => T, Job => Job, Cls => Cls, D => D);
      end if;
   end Consider;

   function Mast_Within (G : State; X, Y : Integer; R : Natural) return Boolean is
   begin
      for DY0 in -Integer (R) .. Integer (R) loop
         for DX0 in -(2 * Integer (R)) .. 2 * Integer (R) loop
            if Dist (G, X, Y, X + DX0, Y + DY0) <= R then
               declare
                  Q : constant Integer := Tile (G, X + DX0, Y + DY0);
               begin
                  if Q >= 0 and then G.Is_Land (Q) and then (G.Terr (Q) / Terr_Mast) mod 2 = 1 then
                     return True;
                  end if;
               end;
            end if;
         end loop;
      end loop;
      return False;
   end Mast_Within;

   function Growth_Round (G : State; X, Y : Integer; R : Natural) return Natural is
      N : Natural := 0;
   begin
      for DY0 in -Integer (R) .. Integer (R) loop
         for DX0 in -(2 * Integer (R)) .. 2 * Integer (R) loop
            if Dist (G, X, Y, X + DX0, Y + DY0) <= R then
               declare
                  Q : constant Integer := Tile (G, X + DX0, Y + DY0);
               begin
                  if Q >= 0 and then G.Is_Land (Q) and then G.Fungus (Q) then
                     N := N + 1;
                  end if;
               end;
            end if;
         end loop;
      end loop;
      return N;
   end Growth_Round;

   procedure Pick_Job (G : State; Uix : Unit_Index; W : Walk_Rec; Best : out Goal_Rec) is
      Slot : constant Faction_Index := G.U (Uix).Faction;
      T, Q, V, Low, LowT, CX, CY, Nx, Ny, BestD, BestV, Hops : Integer;
   begin
      Best := (others => <>);
      for Bi in 1 .. G.B_N loop
         if G.B (Bi).Faction = Slot then
            --  class 0 and 1: what the base's own field works would do
            T := Works_Tile (G, Bi);
            if T >= 0 then
               if G.Blight (T) and then not G.Fungus (T) then
                  Consider (G, Uix, W, T, 0, 0, Best);
               elsif G.Fungus (T) then
                  Consider (G, Uix, W, T, T_Clear, 0, Best);
               elsif G.Farmed (T) then
                  Consider (G, Uix, W, T, T_Mine, 1, Best);
               else
                  Consider (G, Uix, W, T, T_Field, 1, Best);
               end if;
            end if;
            --  v0.29.4 class 0: blight within two steps of the base (any land tile), growth next to it; class 4: plots and stone cuts on every
            --  tile next to it
            for DY0 in -2 .. 2 loop
               for DX0 in -4 .. 4 loop
                  if Dist (G, G.B (Bi).X, G.B (Bi).Y, G.B (Bi).X + DX0, G.B (Bi).Y + DY0) in 1 .. 2 then
                     Q := Tile (G, G.B (Bi).X + DX0, G.B (Bi).Y + DY0);
                     if Q >= 0 and then G.Is_Land (Q) and then G.Blight (Q) and then not G.Fungus (Q) then
                        Consider (G, Uix, W, Q, 0, 0, Best);
                     end if;
                  end if;
               end loop;
            end loop;
            for D in 0 .. 7 loop
               Q := Tile (G, G.B (Bi).X + DX (D), G.B (Bi).Y + DY (D));
               if Q >= 0 and then G.Is_Land (Q) and then G.Fungus (Q) and then Tile_Job_Ok (G, Slot, Q, T_Clear) then
                  Consider (G, Uix, W, Q, T_Clear, 0, Best);
               elsif Tile_Job_Ok (G, Slot, Q, T_Field) then
                  Consider (G, Uix, W, Q, T_Field, 4, Best);
               elsif Tile_Job_Ok (G, Slot, Q, T_Mine) then
                  Consider (G, Uix, W, Q, T_Mine, 4, Best);
               end if;
            end loop;
            --  class 2: a Timber Belt on the base's poorest free neighbour tile
            if Pollution_Chance (G, Bi) >= Pollute_Care then
               LowT := -1;
               Low := 1000;
               for D in 0 .. 7 loop
                  Q := Tile (G, G.B (Bi).X + DX (D), G.B (Bi).Y + DY (D));
                  if Tile_Job_Ok (G, Slot, Q, T_Timber) then
                     V := 3 * G.Yld (Q).N + 2 * G.Yld (Q).M + G.Yld (Q).E;
                     if V < Low then
                        Low := V;
                        LowT := Q;
                     end if;
                  end if;
               end loop;
               Consider (G, Uix, W, LowT, T_Timber, 2, Best);
            end if;
            --  class 3: a Beacon Mast next to a base with growth about it and no mast near
            if G.Life > 0 and then Growth_Round (G, G.B (Bi).X, G.B (Bi).Y, 3) >= Mast_Growth
              and then not Mast_Within (G, G.B (Bi).X, G.B (Bi).Y, Mast_Reach)
            then
               for D in 0 .. 7 loop
                  Q := Tile (G, G.B (Bi).X + DX (D), G.B (Bi).Y + DY (D));
                  if Tile_Job_Ok (G, Slot, Q, T_Mast) then
                     Consider (G, Uix, W, Q, T_Mast, 3, Best);
                     exit;
                  end if;
               end loop;
            end if;
            --  class 1 roads (v0.29.4: to every later base of the side on the same land mass within Road_Link, not only the nearest one)
            for Bj in Bi + 1 .. G.B_N loop
               if G.B (Bj).Faction = Slot
                 and then G.Mass (Tile (G, G.B (Bj).X, G.B (Bj).Y)) = G.Mass (Tile (G, G.B (Bi).X, G.B (Bi).Y))
                 and then Dist (G, G.B (Bi).X, G.B (Bi).Y, G.B (Bj).X, G.B (Bj).Y) <= Road_Link
               then
                  CX := G.B (Bi).X;
                  CY := G.B (Bi).Y;
                  Hops := 0;
                  while Hops <= Road_Link loop
                     Hops := Hops + 1;
                     BestD := Dist (G, CX, CY, G.B (Bj).X, G.B (Bj).Y);
                     exit when BestD <= 1;
                     Nx := -1;
                     Ny := -1;
                     BestV := BestD;
                     for D in 0 .. 7 loop
                        Q := Tile (G, CX + DX (D), CY + DY (D));
                        if Q >= 0 and then G.Is_Land (Q) and then not G.Fungus (Q) and then not G.Stone (Q) and then G.Base_At (Q) = 0
                          and then Dist (G, CX + DX (D), CY + DY (D), G.B (Bj).X, G.B (Bj).Y) < BestV
                        then
                           BestV := Dist (G, CX + DX (D), CY + DY (D), G.B (Bj).X, G.B (Bj).Y);
                           Nx := CX + DX (D);
                           Ny := CY + DY (D);
                        end if;
                     end loop;
                     exit when Nx < 0;
                     CX := Nx;
                     CY := Ny;
                     Q := Tile (G, CX, CY);
                     if Tile_Job_Ok (G, Slot, Q, T_Road) then
                        Consider (G, Uix, W, Q, T_Road, 1, Best);
                        exit;
                     end if;
                  end loop;
               end if;
            end loop;
         end if;
      end loop;
   end Pick_Job;

   procedure Worker_Turn (G : in out State; Uix : Unit_Index; Acts : in out Natural) is
      Best : Goal_Rec;
      R : Result_Code;
      NX, NY, Goal, Home_T : Integer;
      Moved : Boolean := False;
      W : Walk_Rec;
      Slot : constant Faction_Index := G.U (Uix).Faction;
      procedure Stand is
      begin
         G.U (Uix).Alive := False;
         G.Side (Slot).Idled := G.Turn;
         Push_Event (G, Ev_Stood, G.U (Uix).Home, Kind_Worker);
         Acts := Acts + 1;
      end Stand;
      --  v0.29.4: a worker with no job stands down only while its side has more than it keeps
      function Surplus return Boolean is (Workers_Alive (G, Slot) > Workers_Keep (G, Slot));
   begin
      Walk_From (G, Uix, W);
      --  v0.29.4: an armed foe close by: the worker drops its job and heads for shelter at the nearest base (it is unarmed)
      if not Own_Base_At (G, Slot, Tile (G, G.U (Uix).X, G.U (Uix).Y)) and then Foe_Near (G, W, G.U (Uix).X, G.U (Uix).Y, Worker_Foe_Keep) then
         G.U (Uix).Job := 0;
         G.U (Uix).Left := 0;
         G.U (Uix).Rest := 0;
         Best := (others => <>);
         Goal := -1;
         for J in 1 .. G.B_N loop
            if G.B (J).Faction = Slot then
               Home_T := Tile (G, G.B (J).X, G.B (J).Y);
               if Walk_To (G, W, Home_T) /= Unwalked and then (Goal < 0 or else Walk_To (G, W, Home_T) < Walk_To (G, W, Goal)) then
                  Goal := Home_T;
               end if;
            end if;
         end loop;
         for Step in 1 .. G.U (Uix).Max / Steps_Per_Move loop
            exit when G.U (Uix).Moves = 0 or else Goal < 0 or else Tile (G, G.U (Uix).X, G.U (Uix).Y) = Goal;
            if Step > 1 then
               Walk_From (G, Uix, W);
            end if;
            Walk_Next (G, W, Goal, NX, NY);
            exit when NX = G.U (Uix).X and then NY = G.U (Uix).Y;
            exit when not Can_Step (G, Uix, NX, NY);
            Do_Move (G, Uix, NX, NY, R, Quiet => True);
            exit when R /= OK;
            Acts := Acts + 1;
         end loop;
         return;
      end if;
      if G.U (Uix).Job /= 0 then
         return;   --  at work: Work_Turn carries it on
      end if;
      --  a goal chosen on an earlier turn (kept in Left as 1 + 8 * tile + job) is kept while it is still open, free and in reach
      if G.U (Uix).Left > 0 then
         Best.Tile := (G.U (Uix).Left - 1) / 8;
         Best.Job := (G.U (Uix).Left - 1) mod 8;
         if Claimed (G, Uix, Best.Tile) or else Walk_To (G, W, Best.Tile) > Worker_Reach
           or else (if Best.Job = 0 then not (G.Blight (Best.Tile) and then not G.Fungus (Best.Tile))
                    else not Tile_Job_Ok (G, Slot, Best.Tile, Best.Job))
         then
            Best := (others => <>);
            G.U (Uix).Left := 0;
         end if;
      end if;
      if Best.Tile < 0 then
         Pick_Job (G, Uix, W, Best);
         G.U (Uix).Left := (if Best.Tile >= 0 then 1 + 8 * Best.Tile + Best.Job else 0);
      end if;
      if Best.Tile < 0 then
         if G.U (Uix).Rest >= Worker_Rest_Turns and then Surplus then
            Stand;
            return;
         end if;
         --  nothing to do: wait at the nearest base of the side (by the walk)
         Home_T := -1;
         for J in 1 .. G.B_N loop
            if G.B (J).Faction = Slot then
               Goal := Tile (G, G.B (J).X, G.B (J).Y);
               if Walk_To (G, W, Goal) /= Unwalked and then (Home_T < 0 or else Walk_To (G, W, Goal) < Walk_To (G, W, Home_T)) then
                  Home_T := Goal;
               end if;
            end if;
         end loop;
         Goal := Home_T;
      else
         Goal := Best.Tile;
      end if;
      for Step in 1 .. G.U (Uix).Max / Steps_Per_Move loop
         exit when G.U (Uix).Moves = 0 or else Goal < 0 or else Tile (G, G.U (Uix).X, G.U (Uix).Y) = Goal;
         if Step > 1 then
            Walk_From (G, Uix, W);
         end if;
         Walk_Next (G, W, Goal, NX, NY);
         exit when NX = G.U (Uix).X and then NY = G.U (Uix).Y;
         exit when not Can_Step (G, Uix, NX, NY);
         Do_Move (G, Uix, NX, NY, R, Quiet => True);
         exit when R /= OK;
         Acts := Acts + 1;
         Moved := True;
         if Best.Tile >= 0 then
            G.U (Uix).Rest := 0;   --  a worker on its way to a job is not idle
         end if;
      end loop;
      if Best.Tile >= 0 and then G.U (Uix).Alive and then Tile (G, G.U (Uix).X, G.U (Uix).Y) = Best.Tile then
         if Best.Job = 0 then
            if G.U (Uix).Moves > 0 then
               Do_Cleanse (G, Uix, R);
               if R = OK then
                  Acts := Acts + 1;
               end if;
            end if;
         elsif not Beast_Within (G, G.U (Uix).X, G.U (Uix).Y, 1) and then Job_Open (G, Uix, Best.Job) then
            Do_Work (G, Uix, Best.Job, R);
            if R = OK then
               Acts := Acts + 1;
            end if;
         end if;
      end if;
      --  no job started and no step made for Worker_Rest_Turns turns (blocked, or a job it cannot start): it stands down if its side has more
      --  than it keeps, and drops the goal so the next turn looks again
      if G.U (Uix).Alive and then G.U (Uix).Job = 0 and then not Moved and then G.U (Uix).Rest >= Worker_Rest_Turns then
         if Surplus then
            Stand;
         else
            G.U (Uix).Left := 0;
         end if;
      end if;
   end Worker_Turn;

   procedure AI_Side (G : in out State; Slot : Faction_Index) is
      R : Result_Code;
      Acts : Natural := 0;
      Dir, NX, NY, Pick, Best, Best_Dir, Here_D, V, T : Integer;
      Seen_Near : Boolean;
      Bs_Near : Natural;
      Goal : Pod_Goal;
      Plan_Dir : Integer;
      Esc : Boolean;
   begin
      if G.Side (Slot).Current < 0 then
         G.Side (Slot).Current := Best_Research (G, Slot);
      end if;
      Plan_Budget (G, Slot);   --  v0.28.3
      --  v0.27.5: a base whose supported units take all its production lets its oldest unit that is not a pod go, one a turn
      for I in 1 .. G.B_N loop
         if G.B (I).Faction = Slot and then Supported (G, I) > Free_Of (G, I) and then Prod_Rate (G, I) = 0 then
            Disband_One (G, I, True);
         end if;
      end loop;
      --  v0.27.8: a side with no scout left and land unseen nearby puts one on a base's build now (a build the player chose stays)
      V := Scout_Base (G, Slot);
      if V /= 0 and then G.B (V).Build /= Kind_Scout and then G.B (V).Build /= Kind_Rover then
         G.B (V).Build := Best_Build (G, V);
      end if;
      --  v0.26.5: the AI buys a build when it keeps a reserve (v0.29.1: of 50 energy or one turn's upkeep bill, whichever is more:
      --  a reserve under the bill sells a facility) and the price is at most 40
      for I in 1 .. G.B_N loop
         if G.B (I).Faction = Slot and then Buy_Price (G, I) in 1 .. 40
           and then G.Side (Slot).Energy >= Buy_Price (G, I) + Brain.Keep_Reserve (G, Slot)
         then
            Do_Buy (G, I);
         elsif G.B (I).Faction = Slot and then G.B (I).Build = Fac_Hall and then Buy_Price (G, I) > 0
           and then G.Side (Slot).Energy >= Buy_Price (G, I) and then Riots_Now (G, I)
         then
            Do_Buy (G, I);   --  v0.27.4: a rioting base adds no production, so its Lantern Hall is bought whatever the reserve
         end if;
      end loop;
      for I in 1 .. G.U_N loop
         if G.U (I).Alive and then G.U (I).Faction = Slot then
            T := Tile (G, G.U (I).X, G.U (I).Y);
            Goal := Goal_None;
            Plan_Dir := -1;
            Esc := False;
            if G.U (I).Kind = Kind_Pod then
               Esc := Escorted (G, I);
               if G.U (I).Age >= Pod_Patience_Turns then
                  Pod_Plan (G, I, Goal, Plan_Dir);   --  v0.27.8
               end if;
            end if;
            if G.U (I).Kind = Kind_Sea_Pod then
               Sea_Pod_Turn (G, I, Acts);   --  v0.29.6
            elsif G.U (I).Kind = Kind_Pod and then T >= 0 and then G.Blight (T) and then G.U (I).Moves > 0
              and then Min_Base_Dist (G, G.U (I).X, G.U (I).Y) < Spacing
            then
               Do_Cleanse (G, I, R);   --  v0.27.6: a pod on blight in a base's reach clears it first
            elsif G.U (I).Kind = Kind_Pod and then Goal /= Goal_None then
               --  v0.27.8: a pod that has roamed its patience out founds, clears blight or joins a base
               if Plan_Dir < 0 then
                  case Goal is
                     when Goal_Found => Do_Found (G, I, R);
                     when Goal_Cleanse => Do_Cleanse (G, I, R);
                     when others => Do_Join (G, I, R);
                  end case;
               elsif G.U (I).Moves > 0 then
                  Do_Move (G, I, G.U (I).X + DX (Plan_Dir), G.U (I).Y + DY (Plan_Dir), R, Quiet => True);
               else
                  R := Err_No_Moves;
               end if;
               if R = OK then
                  Acts := Acts + 1;
               elsif G.U (I).Age > Pod_Stand_Turns then
                  Do_Stand (G, I);   --  v0.27.8: a late pod whose last step failed (bogged, blocked) stands down
                  Acts := Acts + 1;
               end if;
            elsif G.U (I).Kind = Kind_Pod and then G.U (I).Age >= Pod_Stand_Turns then
               Do_Stand (G, I);   --  v0.27.8: nowhere to found, clean or join
               Acts := Acts + 1;
            elsif G.U (I).Kind = Kind_Pod then
               Here_D := Min_Base_Dist (G, G.U (I).X, G.U (I).Y);
               if Here_D >= Spacing and then T >= 0 and then G.Base_At (T) = 0 and then not G.Stone (T) then
                  --  v0.27.3: on a site that would not feed a new base the pod looks for a better one within 2 steps first
                  --  (the best site by Site_Food, the nearer on a tie) and steps towards it
                  Best := -1000;
                  Best_Dir := -1;
                  declare
                     Here_F : constant Integer := Site_Food (G, G.U (I).X, G.U (I).Y);
                     TX, TY, TD, TF, Q, Dn : Integer := -1;
                  begin
                     if Here_F < 10 * Food_Margin then
                        TF := Here_F;
                        for DY0 in -2 .. 2 loop
                           for DX0 in -4 .. 4 loop
                              Q := Tile (G, G.U (I).X + DX0, G.U (I).Y + DY0);
                              Dn := Dist (G, G.U (I).X, G.U (I).Y, G.U (I).X + DX0, G.U (I).Y + DY0);
                              if Q >= 0 and then Dn in 1 .. 2 and then G.Is_Land (Q) and then G.Base_At (Q) = 0
                                and then not G.Stone (Q) and then not G.Fungus (Q)
                                and then Min_Base_Dist (G, G.U (I).X + DX0, G.U (I).Y + DY0) >= Spacing
                              then
                                 V := Site_Food (G, G.U (I).X + DX0, G.U (I).Y + DY0);
                                 if V > TF or else (V = TF and then TX >= 0 and then Dn < TD) then
                                    TF := V;
                                    TX := G.U (I).X + DX0;
                                    TY := G.U (I).Y + DY0;
                                    TD := Dn;
                                 end if;
                              end if;
                           end loop;
                        end loop;
                        if TX >= 0 then
                           Best := Dist (G, G.U (I).X, G.U (I).Y, TX, TY);
                           for Dir0 in 0 .. 7 loop
                              NX := G.U (I).X + DX (Dir0);
                              NY := G.U (I).Y + DY (Dir0);
                              if Can_Step (G, I, NX, NY) and then not G.Stone (Tile (G, NX, NY)) and then not Growth_At (G, NX, NY)
                                and then not Beast_Within (G, NX, NY, Pod_Keep_Off)
                                and then Dist (G, NX, NY, TX, TY) < Best
                              then
                                 Best := Dist (G, NX, NY, TX, TY);
                                 Best_Dir := Dir0;
                              end if;
                           end loop;
                        end if;
                     end if;
                  end;
                  if Best_Dir >= 0 then
                     if G.U (I).Moves > 0 then
                        Do_Move (G, I, G.U (I).X + DX (Best_Dir), G.U (I).Y + DY (Best_Dir), R, Quiet => True);
                        if R = OK then
                           Acts := Acts + 1;
                        end if;
                     end if;
                  else
                     Do_Found (G, I, R);
                     if R = OK then
                        Acts := Acts + 1;
                     end if;
                  end if;
               elsif G.U (I).Moves > 0 then
                  AC.Random.Below (G.Rng, 8, Pick);
                  Best := -1000;
                  Best_Dir := -1;
                  for S in 0 .. 7 loop
                     Dir := (Pick + S) mod 8;
                     NX := G.U (I).X + DX (Dir);
                     NY := G.U (I).Y + DY (Dir);
                     if Can_Step (G, I, NX, NY) and then not G.Stone (Tile (G, NX, NY))
                       and then not Beast_Within (G, NX, NY, Pod_Keep_Off)   --  v0.27.7: pods keep clear of beasts (v0.27.8: two tiles)
                       and then (Esc or else not Growth_At (G, NX, NY) or else not Beast_Within (G, NX, NY, Pod_Growth_Off))
                     then
                        V := Pod_Score (G, NX, NY, Here_D);   --  v0.27.1: growth weighs 3
                        if V > Best then
                           Best := V;
                           Best_Dir := Dir;
                        end if;
                     end if;
                  end loop;
                  if Best_Dir >= 0 and then (Best > 0 or else Here_D < Min_Found_Dist or else (T >= 0 and then G.Stone (T))) then
                     Do_Move (G, I, G.U (I).X + DX (Best_Dir), G.U (I).Y + DY (Best_Dir), R, Quiet => True);
                     if R = OK then
                        Acts := Acts + 1;
                     end if;
                  elsif T >= 0 and then G.Base_At (T) = 0 and then Here_D >= Min_Found_Dist and then not G.Stone (T) then
                     Do_Found (G, I, R);   --  nowhere better to go: found here (if the tile is far enough from every base)
                     if R = OK then
                        Acts := Acts + 1;
                     end if;
                  end if;
               end if;
            elsif G.U (I).Kind = Kind_Worker then
               Worker_Turn (G, I, Acts);   --  v0.28.4
            else
               --  a scout steps once, a rover (v0.24.9) up to twice
               for Step in 1 .. G.U (I).Max / Steps_Per_Move loop
                  exit when G.U (I).Moves = 0 or else not G.U (I).Alive;
                  --  v0.27.7: a wild beast next to it: strike it at Wild_Fight_Min % or better; else a unit on its own base
                  --  holds, one elsewhere backs off
                  Bs_Near := 0;
                  for D in 0 .. 7 loop
                     if Bs_Near = 0 then
                        Bs_Near := Beast_At (G, G.U (I).X + DX (D), G.U (I).Y + DY (D));
                     end if;
                  end loop;
                  if Bs_Near /= 0 then
                     if Beast_Pct (G, I, Bs_Near, True) >= Wild_Fight_Min then
                        Do_Move (G, I, G.Beast (Bs_Near).X, G.Beast (Bs_Near).Y, R, Quiet => True);
                        exit when R /= OK;
                        Acts := Acts + 1;
                        goto Next_Step;
                     end if;
                     V := Tile (G, G.U (I).X, G.U (I).Y);
                     exit when V >= 0 and then G.Base_At (V) /= 0 and then G.B (G.Base_At (V)).Faction = Slot;
                     AC.Random.Below (G.Rng, 8, Pick);
                     Best_Dir := -1;
                     for S in 0 .. 7 loop
                        Dir := (Pick + S) mod 8;
                        NX := G.U (I).X + DX (Dir);
                        NY := G.U (I).Y + DY (Dir);
                        if Best_Dir < 0 and then Can_Step (G, I, NX, NY) and then not Growth_At (G, NX, NY)
                          and then not Beast_Within (G, NX, NY, 1)
                        then
                           Best_Dir := Dir;
                        end if;
                     end loop;
                     exit when Best_Dir < 0;
                     Do_Move (G, I, G.U (I).X + DX (Best_Dir), G.U (I).Y + DY (Best_Dir), R, Quiet => True);
                     exit when R /= OK;
                     Acts := Acts + 1;
                     goto Next_Step;
                  end if;
                  --  v0.27.7: the only armed unit at a base with a beast close stays to guard it
                  V := Tile (G, G.U (I).X, G.U (I).Y);
                  exit when V >= 0 and then G.Base_At (V) /= 0 and then G.B (G.Base_At (V)).Faction = Slot
                    and then Armed_Home (G, G.Base_At (V)) = 1
                    and then Sees_Beast (G, Slot, G.U (I).X, G.U (I).Y, Wild_Guard_Reach);
                  --  v0.27.8: a settler pod of its side with a wild beast close and no armed unit with it: go to it and stay on its tile
                  Pick := 0;
                  Best := Escort_Reach + 1;
                  for P in 1 .. G.U_N loop
                     if G.U (P).Alive and then G.U (P).Faction = Slot and then G.U (P).Kind = Kind_Pod
                       and then Dist (G, G.U (I).X, G.U (I).Y, G.U (P).X, G.U (P).Y) < Best
                       and then Sees_Beast (G, Slot, G.U (P).X, G.U (P).Y, Escort_Beast)
                       and then not Escorted (G, P)
                     then
                        Pick := P;
                        Best := Dist (G, G.U (I).X, G.U (I).Y, G.U (P).X, G.U (P).Y);
                     end if;
                  end loop;
                  if Pick /= 0 then
                     Best_Dir := -1;
                     for D in 0 .. 7 loop
                        NX := G.U (I).X + DX (D);
                        NY := G.U (I).Y + DY (D);
                        if Can_Step (G, I, NX, NY) and then Dist (G, NX, NY, G.U (Pick).X, G.U (Pick).Y) < Best then
                           Best := Dist (G, NX, NY, G.U (Pick).X, G.U (Pick).Y);
                           Best_Dir := D;
                        end if;
                     end loop;
                     if Best_Dir >= 0 then
                        Do_Move (G, I, G.U (I).X + DX (Best_Dir), G.U (I).Y + DY (Best_Dir), R, Quiet => True);
                        exit when R /= OK;
                        G.Side (Slot).Escorts := G.Side (Slot).Escorts + 1;
                        Acts := Acts + 1;
                        goto Next_Step;
                     end if;
                  end if;
                  --  v0.25.3: a rival unit at war next to it that is no stronger, or an
                  --  undefended rival base at war next to it, is attacked first
                  Best_Dir := -1;
                  for D in 0 .. 7 loop
                     NX := G.U (I).X + DX (D);
                     NY := G.U (I).Y + DY (D);
                     T := Rival_At (G, Slot, NX, NY);
                     if T /= 0 and then G.U (I).Kind = Kind_Rover
                       and then Defence (G, T) <= Strength (G, I)
                     then
                        Best_Dir := D;
                        exit;
                     end if;
                     V := Tile (G, NX, NY);
                     if T = 0 and then V >= 0 and then G.Base_At (V) /= 0
                       and then G.U (I).Kind = Kind_Rover
                       and then (Raidable (G, Slot, G.Base_At (V)) or else Takeable (G, Slot, G.Base_At (V)))
                     then
                        Best_Dir := D;
                        exit;
                     end if;
                  end loop;
                  if Best_Dir >= 0 then
                     Do_Move (G, I, G.U (I).X + DX (Best_Dir), G.U (I).Y + DY (Best_Dir), R, Quiet => True);
                     exit when R /= OK;
                     Acts := Acts + 1;
                     goto Next_Step;
                  end if;
                  AC.Random.Below (G.Rng, 8, Pick);
                  Best := -1;
                  Best_Dir := -1;
                  Seen_Near := False;
                  for S in 0 .. 7 loop
                     Dir := (Pick + S) mod 8;
                     NX := G.U (I).X + DX (Dir);
                     NY := G.U (I).Y + DY (Dir);
                     if Can_Step (G, I, NX, NY) then
                        T := Unexplored_Near (G, Slot, NX, NY);
                        Seen_Near := Seen_Near or else T > 0;
                        V := Step_Weight (G, NX, NY) * (T + 1);   --  v0.27.1: growth weighs 3
                        if V > Best then
                           Best := V;
                           Best_Dir := Dir;
                        end if;
                     end if;
                  end loop;
                  if not Seen_Near and then Best_Dir >= 0 then   --  v0.27.8: nothing unseen about it, so go where there is some
                     T := Explore_Dir (G, I);
                     if T < 0 then
                        T := Explore_Dir (G, I, Through => True);   --  v0.28.5: a wall of growth (a land bridge gone to it) is crossed when nothing else is left
                     end if;
                     if T >= 0 then
                        Best_Dir := T;
                     end if;
                  end if;
                  --  v0.25.3: a rover, or a scout with nothing left to explore
                  --  nearby, heads for the nearest rival base at war within 24 steps
                  --  (v0.25.5: only one that can be raided now, so raiders move on)
                  if G.U (I).Kind = Kind_Rover then
                     declare
                        Goal : Natural := 0;
                        GD : Natural := 25;
                        Here : Natural;
                     begin
                        for B in 1 .. G.B_N loop
                           if (Raidable (G, Slot, B) or else Takeable (G, Slot, B))
                             and then Dist (G, G.U (I).X, G.U (I).Y, G.B (B).X, G.B (B).Y) < GD
                           then
                              Goal := B;
                              GD := Dist (G, G.U (I).X, G.U (I).Y, G.B (B).X, G.B (B).Y);
                           end if;
                        end loop;
                        if Goal /= 0 then
                           Here := GD;
                           for D in 0 .. 7 loop
                              NX := G.U (I).X + DX (D);
                              NY := G.U (I).Y + DY (D);
                              if Can_Step (G, I, NX, NY) and then not Growth_At (G, NX, NY)   --  v0.27.1: not through growth
                                and then Dist (G, NX, NY, G.B (Goal).X, G.B (Goal).Y) < Here
                              then
                                 Here := Dist (G, NX, NY, G.B (Goal).X, G.B (Goal).Y);
                                 Best_Dir := D;
                              end if;
                           end loop;
                        end if;
                     end;
                  end if;
                  exit when Best_Dir < 0;
                  Do_Move (G, I, G.U (I).X + DX (Best_Dir), G.U (I).Y + DY (Best_Dir), R, Quiet => True);
                  exit when R /= OK;
                  Acts := Acts + 1;
                  <<Next_Step>>
               end loop;
            end if;
         end if;
      end loop;
      --  v0.27.4: the governor turns the citizens that would riot into specialists
      for I in 1 .. G.B_N loop
         if G.B (I).Faction = Slot then
            G.B (I).Spec := Governor_Spec (G, I);
         end if;
      end loop;
      Push_Event (G, Ev_AI_Turn, Slot, Acts);
   end AI_Side;

   --  Every base at the end of a turn: food (grow by one when the store is
   --  full), then production (finish the unit when the build store is full;
   --  a pod waits for size 2 and takes one size).
   procedure Base_Turn (G : in out State) is
      Cost : Natural;
      Placed : Boolean;
      Kind : Build_Kind;
      Rate : Integer;
      Riot : Boolean;
   begin
      for I in 1 .. G.B_N loop
         Fix_Support (G, I);   --  v0.27.5
         --  v0.27.4: the unrest of the base as it stands (before it grows)
         Riot := Riots_Now (G, I);
         if Riot then
            G.Side (G.B (I).Faction).Riots := G.Side (G.B (I).Faction).Riots + 1;
            G.B (I).Riot_Run := G.B (I).Riot_Run + 1;
            if not G.B (I).Rioting then
               G.B (I).Rioting := True;
               Push_Event (G, Ev_Riot, G.B (I).Id, Restless_Of (G, I));
            end if;
         elsif G.B (I).Rioting then
            Push_Event (G, Ev_Calm, G.B (I).Id, G.B (I).Riot_Run);
            G.B (I).Rioting := False;
            G.B (I).Riot_Run := 0;
         end if;
         Rate := Food_Rate (G, I);
         if G.B (I).Food + Rate < 0 then
            --  v0.27.3: the store ran out; the base shrinks by one (a size 1 base stays)
            G.B (I).Food := 0;
            if G.B (I).Size > 1 then
               G.B (I).Size := G.B (I).Size - 1;
               Push_Event (G, Ev_Starved, G.B (I).Id, G.B (I).Size);
            end if;
         else
            G.B (I).Food := G.B (I).Food + Rate;
            if G.B (I).Size < Pop_Limit (G, I) then
               if G.B (I).Food >= Grow_At (G.B (I).Size) then
                  G.B (I).Size := G.B (I).Size + 1;
                  G.B (I).Food := 0;
                  Push_Event (G, Ev_Grew, G.B (I).Id, G.B (I).Size);
               end if;
            else
               G.B (I).Food := Natural'Min (G.B (I).Food, Grow_At (G.B (I).Size));
               --  v0.26.9: once per size limit, tell what lifts it
               if G.B (I).Cap_Seen /= Pop_Limit (G, I) then
                  G.B (I).Cap_Seen := Pop_Limit (G, I);
                  Push_Event (G, Ev_Capped, G.B (I).Id, (if Has_Fac (G.B (I), Fac_Ring) then Fac_Terraces else Fac_Ring));
               end if;
            end if;
         end if;
         --  v0.27.3: a base that is not told what to build and would not feed itself, or never grow, turns from a pod
         --  (which waits for size 2) to the field works that feed it
         if not G.B (I).Chosen and then G.B (I).Build = Kind_Pod and then Food_Rate (G, I) < Food_Margin
           and then Works_Tile (G, I) >= 0
         then
            G.B (I).Build := Kind_Works;
         end if;
         if Riot then
            goto Next_Base;   --  a rioting base adds no production
         end if;
         Kind := G.B (I).Build;
         Cost := Cost_Of (G, I);
         G.B (I).Prod := Natural'Min (G.B (I).Prod + Prod_Rate (G, I), Cost);
         if G.B (I).Prod = Cost and then Kind = Kind_Works then
            --  v0.25.8: field works improve one tile; a kept choice goes on while
            --  there is a tile left, else the AI chooses
            G.B (I).Prod := 0;
            declare
               T : constant Integer := Works_Tile (G, I);
            begin
               if T >= 0 and then G.Blight (T) and then not G.Fungus (T) then
                  --  v0.27.6: field works clear blight (the whole job)
                  G.Blight (T) := False;
                  G.Side (G.B (I).Faction).Cleansed := G.Side (G.B (I).Faction).Cleansed + 1;
                  Push_Event (G, Ev_Cleansed, G.B (I).Faction, T);
               elsif T >= 0 and then G.Fungus (T) then
                  --  v0.27.1: field works on native growth clear it first: the tile goes back to the yield under it, no bonus
                  G.Fungus (T) := False;
                  G.Yld (T) := G.Under (T);
                  Push_Event (G, Ev_Cleared, G.B (I).Id, T);
               elsif T >= 0 and then not G.Farmed (T) then
                  G.Farmed (T) := True;
                  G.Yld (T).N := G.Yld (T).N + 1;
               elsif T >= 0 then
                  G.Mined (T) := True;
                  G.Yld (T).M := G.Yld (T).M + 1;
               end if;
            end;
            Push_Event (G, Ev_Built, G.B (I).Id, Kind);
            if not G.B (I).Chosen or else Works_Tile (G, I) < 0 then
               G.B (I).Chosen := False;
               G.B (I).Build := Best_Build (G, I);
            end if;
         elsif G.B (I).Prod = Cost and then Is_Fac (Kind) then
            --  v0.25.2: a facility is built into the base once; then the next build
            G.B (I).Prod := 0;
            if not Has_Fac (G.B (I), Kind) then
               G.B (I).Facs := G.B (I).Facs + Fac_Bit (Kind);
               if Kind = Fac_Marsh and then G.Side (G.B (I).Faction).Blooms >= 1 then   --  v0.27.6: a marsh after the first backlash raises the allowance
                  G.Side (G.B (I).Faction).Clean_Extra := G.Side (G.B (I).Faction).Clean_Extra + 1;
               end if;
            end if;
            Push_Event (G, Ev_Built, G.B (I).Id, Kind);
            G.B (I).Chosen := False;
            G.B (I).Build := Best_Build (G, I);
         elsif G.B (I).Prod = Cost
           and then ((Kind /= Kind_Pod and then Kind /= Kind_Sea_Pod)
                     or else (G.B (I).Size >= 2 and then G.B_N < Max_Bases
                              --  v0.27.4: a base nobody told to build settlers holds the pod back once its side is well past the sprawl limit
                              --  (v0.29.6: not a sea pod: the sea is new room, and the pod price rises with every base anyway)
                              and then (G.B (I).Chosen or else Kind = Kind_Sea_Pod
                                        or else Sprawl_Excess (G, G.B (I).Faction) < Sprawl_Brake)))
         then
            Place_Unit (G, G.B (I).Faction, Kind, G.B (I).X, G.B (I).Y, Placed, G.B (I).Id);
            if Placed then
               if Armed (Kind) and then Has_Fac (G.B (I), Fac_Drill) then   --  v0.28.6: a Drill Yard turns out veterans
                  for U in 1 .. G.U_N loop
                     if G.U (U).Alive and then G.U (U).Id = G.Next_Id - 1 then
                        G.U (U).Wins := 1;
                     end if;
                  end loop;
               end if;
               G.B (I).Prod := 0;
               if Kind = Kind_Pod or else Kind = Kind_Sea_Pod then
                  G.B (I).Size := G.B (I).Size - 1;
               elsif Kind = Kind_Worker then
                  G.Side (G.B (I).Faction).Wk_Built := G.Side (G.B (I).Faction).Wk_Built + 1;
               end if;
               Push_Event (G, Ev_Built, G.B (I).Id, Kind);
               if not G.B (I).Chosen then
                  G.B (I).Build := Best_Build (G, I);
               end if;
            end if;
         end if;
         <<Next_Base>>
      end loop;
      Refresh_Yields (G);
   end Base_Turn;

   --  Research at the end of a turn (v0.24.9): each side adds its labs; with
   --  an advance chosen and enough points it learns it, and an AI side picks
   --  its next one. Points wait while the player has not chosen.
   procedure Research_Turn (G : in out State) is
      C : Natural;
   begin
      for S in 0 .. G.Side_N - 1 loop
         declare
            F : Faction_Rec renames G.Side (S);
         begin
            if F.Progress <= Natural'Last - F.Labs then
               F.Progress := F.Progress + F.Labs;
            end if;
            if F.Current < 0 and then S /= G.Player then
               F.Current := Best_Research (G, S);
            end if;
            C := Adv_Cost (G, S);
            if F.Current >= 0 and then F.Progress >= C then
               F.Progress := F.Progress - C;
               F.Known := F.Known + 2 ** F.Current;
               Push_Event (G, Ev_Learned, S, F.Current);
               F.Current := (if S /= G.Player then Best_Research (G, S) else -1);
            end if;
         end;
      end loop;
   end Research_Turn;

   --  Two sides meet the first time one of them stands within sight of the
   --  other (units and bases).
   procedure Check_Met (G : in out State) is
      type Spot is record
         S : Faction_Index := 0;
         X, Y : Natural := 0;
      end record;
      type Spot_Array is array (1 .. Max_Units + Max_Bases) of Spot;
      P : Spot_Array;
      N : Natural := 0;
      A, B : Faction_Index;
   begin
      for I in 1 .. G.U_N loop
         if G.U (I).Alive then
            N := N + 1;
            P (N) := (G.U (I).Faction, G.U (I).X, G.U (I).Y);
         end if;
      end loop;
      for I in 1 .. G.B_N loop
         N := N + 1;
         P (N) := (G.B (I).Faction, G.B (I).X, G.B (I).Y);
      end loop;
      for I in 1 .. N loop
         for J in I + 1 .. N loop
            A := Faction_Index'Min (P (I).S, P (J).S);
            B := Faction_Index'Max (P (I).S, P (J).S);
            if A /= B and then (G.Side (A).Met / 2 ** B) mod 2 = 0
              and then Dist (G, P (I).X, P (I).Y, P (J).X, P (J).Y) <= Sight_Unit
            then
               G.Side (A).Met := G.Side (A).Met + 2 ** B;
               G.Side (B).Met := G.Side (B).Met + 2 ** A;
               G.Side (A).Met_At (B) := G.Turn;
               G.Side (B).Met_At (A) := G.Turn;
               Push_Event (G, Ev_Met, A, B);
            end if;
         end loop;
      end loop;
   end Check_Met;

   --  v0.25.4: at most one planet event per turn, our own rule
   procedure Planet_Turn (G : in out State) is
      Roll, Kind, Pick : Natural;
   begin
      if G.B_N = 0 then
         return;
      end if;
      AC.Random.Below (G.Rng, Planet_Chance, Roll);
      if Roll /= 0 then
         return;
      end if;
      AC.Random.Below (G.Rng, 2, Kind);   --  v0.27.6: a seam or a glow (the spore bloom went when pollution brought the backlash)
      Kind := (if Kind = 0 then Pl_Seam else Pl_Glow);
      AC.Random.Below (G.Rng, G.B_N, Pick);
      declare
         B : Base_Rec renames G.B (Pick + 1);
      begin
         case Kind is
            when Pl_Seam =>
               B.Prod := Natural'Min (B.Prod + 8, Cost_Of (G, Pick + 1));
            when Pl_Bloom =>
               B.Food := B.Food / 2;
            when others =>
               G.Side (B.Faction).Progress := G.Side (B.Faction).Progress + 5;
         end case;
         G.Side (B.Faction).Planets := G.Side (B.Faction).Planets + 1;
         Push_Event (G, Ev_Planet, Kind, B.Id);
      end;
   end Planet_Turn;

   --  v0.27.5: the facilities' upkeep comes out of the reserve after the income; a reserve that cannot pay sells a facility of the
   --  side, chosen at random, for half its cost, until it can
   --  v0.29.1: a sale passes over a Dwelling Ring or High Terraces that holds the base's size (the base would stand past its limit
   --  without it) while any other facility of the side can go; only when nothing else is left may such a facility be sold
   function Holds_Size (G : State; Bi : Base_Index; K : Natural) return Boolean is
     ((K = Fac_Terraces and then G.B (Bi).Size > Base_Limit - G.Side (G.B (Bi).Faction).Cut + (if Has_Fac (G.B (Bi), Fac_Ring) then Ring_Add else 0))
      or else (K = Fac_Ring and then not Has_Fac (G.B (Bi), Fac_Terraces) and then G.B (Bi).Size > Base_Limit - G.Side (G.B (Bi).Faction).Cut));

   procedure Upkeep_Turn (G : in out State) is
      Count, Pick, Seen : Natural;
      Done, Free : Boolean;
   begin
      for S in 0 .. G.Side_N - 1 loop
         while Upkeep_Bill (G, S) > G.Side (S).Energy loop
            Count := 0;
            Free := False;
            for I in 1 .. G.B_N loop
               if G.B (I).Faction = S then
                  for K in Fac_Greenhouse .. Fac_Drill loop
                     if Is_Fac (K) and then Has_Fac (G.B (I), K) and then not Holds_Size (G, I, K) then
                        Free := True;
                     end if;
                  end loop;
               end if;
            end loop;
            for I in 1 .. G.B_N loop
               if G.B (I).Faction = S then
                  for K in Fac_Greenhouse .. Fac_Drill loop
                     if Is_Fac (K) and then Has_Fac (G.B (I), K) and then (not Free or else not Holds_Size (G, I, K)) then
                        Count := Count + 1;
                     end if;
                  end loop;
               end if;
            end loop;
            exit when Count = 0;
            AC.Random.Below (G.Rng, Count, Pick);
            Seen := 0;
            Done := False;
            for I in 1 .. G.B_N loop
               if G.B (I).Faction = S and then not Done then
                  for K in Fac_Greenhouse .. Fac_Drill loop
                     if not Done and then Is_Fac (K) and then Has_Fac (G.B (I), K) and then (not Free or else not Holds_Size (G, I, K)) then
                        if Seen = Pick then
                           G.B (I).Facs := G.B (I).Facs - Fac_Bit (K);
                           G.Side (S).Energy := G.Side (S).Energy + Build_Cost (K) / Sale_Div;
                           G.Side (S).Sold := G.Side (S).Sold + 1;
                           Push_Event (G, Ev_Sold, G.B (I).Id, K);
                           Done := True;
                        end if;
                        Seen := Seen + 1;
                     end if;
                  end loop;
               end if;
            end loop;
         end loop;
         G.Side (S).Energy := G.Side (S).Energy - Upkeep_Bill (G, S);
      end loop;
   end Upkeep_Turn;

   --  v0.27.6: each base rolls its pollution chance once a turn
   procedure Pollution_Turn (G : in out State) is
   begin
      for I in 1 .. G.B_N loop
         if Roll_Pollution (G, I) then
            Pollute (G, I);
         end if;
      end loop;
   end Pollution_Turn;

   --  v0.28.1 victory and end of term

   function Over (G : State) return Boolean is (G.Over);
   function End_Reason (G : State) return Natural is (G.Why);
   function Winner (G : State) return Integer is (G.Won_By);
   function Term_Year (G : State) return Positive is (G.Term_Year);
   procedure Set_Term_Year (G : in out State; Year : Integer) is
   begin
      G.Term_Year := Integer'Max (1, Integer'Min (1000, Year));
   end Set_Term_Year;

   function Bases_Of (G : State; Slot : Faction_Index) return Natural is
      N : Natural := 0;
   begin
      for I in 1 .. G.B_N loop
         if G.B (I).Faction = Slot then
            N := N + 1;
         end if;
      end loop;
      return N;
   end Bases_Of;

   function Eliminated (G : State; Slot : Faction_Index) return Boolean is
   begin
      if Bases_Of (G, Slot) > 0 then
         return False;
      end if;
      for I in 1 .. G.U_N loop
         if G.U (I).Alive and then G.U (I).Faction = Slot and then G.U (I).Kind = Kind_Pod then
            return False;
         end if;
      end loop;
      return True;
   end Eliminated;

   function Raw_Score (G : State; Slot : Faction_Index; F : Score_Field) return Natural is
      N : Natural := 0;
   begin
      case F is
         when 1 =>
            for I in 1 .. G.B_N loop
               if G.B (I).Faction = Slot then
                  N := N + G.B (I).Size;
               end if;
            end loop;
         when 2 =>
            N := Known_Count (G.Side (Slot).Known);
         when 3 =>
            for I in 1 .. G.B_N loop
               if G.B (I).Faction = Slot then
                  N := N + Known_Count (G.B (I).Facs);
               end if;
            end loop;
         when 4 =>
            N := G.Side (Slot).Energy / 20;
         when 6 =>
            N := Bases_Of (G, Slot);
         when 7 =>
            N := (if Eliminated (G, Slot) then 0 else 1);
         when others =>
            null;
      end case;
      return N;
   end Raw_Score;

   function Score_Without_Bonus (G : State; Slot : Faction_Index) return Natural is
     (Raw_Score (G, Slot, 1) + 2 * Raw_Score (G, Slot, 2) + 3 * Raw_Score (G, Slot, 3) + Raw_Score (G, Slot, 4));

   function Score (G : State; Slot : Faction_Index; F : Score_Field) return Natural is
      Bonus : Natural := 0;
   begin
      if G.Over and then G.Won_By = Slot then
         Bonus := 50 + Natural'Max (0, G.Term_Year - G.Turn) / 2;   --  v0.29.9: only a conquest crowns a side; TESTING BASELINE, retune before release
      end if;
      case F is
         when 0 => return Score_Without_Bonus (G, Slot) + Bonus;
         when 5 => return Bonus;
         when others => return Raw_Score (G, Slot, F);
      end case;
   end Score;

   --  After the turn's work: decide whether the term ends now
   procedure Victory_Check (G : in out State) is
      Alive : Natural := 0;
      Holder : Integer := -1;
      Beaten : Boolean;
   begin
      if G.Over or else not G.Ready or else G.Side_N = 0 then
         return;
      end if;
      for S in 0 .. G.Side_N - 1 loop
         if not Eliminated (G, S) then
            Alive := Alive + 1;
         end if;
      end loop;
      if Alive = 0 then
         G.Over := True; G.Why := End_Extinct; G.Won_By := -1;
      elsif AC.Setup.Conquest_Active (G.Rules) and then G.Side_N > 1 then
         --  one side holds the bases; every other side lost its bases (it had some) or is eliminated
         for S in 0 .. G.Side_N - 1 loop
            if Bases_Of (G, S) > 0 then
               Beaten := True;
               for O in 0 .. G.Side_N - 1 loop
                  if O /= S and then (Bases_Of (G, O) > 0 or else (G.Side (O).Found = 0 and then not Eliminated (G, O))) then
                     Beaten := False;
                  end if;
               end loop;
               if Beaten then
                  Holder := S;
               end if;
            end if;
         end loop;
         if Holder >= 0 then
            G.Over := True; G.Why := End_Conquest; G.Won_By := Holder;
         end if;
      end if;
      if not G.Over and then G.Turn >= G.Term_Year then   --  v0.28.8: one colony year a turn
         --  v0.29.9: the retire year ends the term and counts the scores; it crowns nobody, no win switch being met
         G.Over := True; G.Why := End_Term; G.Won_By := -1;
      end if;
      if G.Over then
         Push_Event (G, Ev_Game_Over, G.Won_By, G.Why);
      end if;
   end Victory_Check;

   procedure Do_End_Turn (G : in out State; Result : out Result_Code) is
      S : Faction_Index;
   begin
      if G.Turn = Turn_Number'Last then
         Result := Err_Turn_Limit;
         return;
      end if;
      if G.Ready then
         for J in 1 .. G.Side_N loop
            S := (G.Player + J) mod G.Side_N;
            if S /= G.Player then
               AI_Side (G, S);
            end if;
         end loop;
         Work_Turn (G);   --  v0.28.4
         Base_Turn (G);
         Research_Turn (G);
         Planet_Turn (G);
         Refresh_Fog (G);
         Check_Met (G);
         for S2 in 0 .. G.Side_N - 1 loop
            if G.Side (S2).Energy <= Natural'Last - G.Side (S2).Econ then
               G.Side (S2).Energy := G.Side (S2).Energy + G.Side (S2).Econ;
            end if;
         end loop;
         Upkeep_Turn (G);   --  v0.27.5
         Pollution_Turn (G);   --  v0.27.6
      Wild_Turn (G);   --  v0.27.7
         Reset_Moves (G);
         for I in 1 .. G.U_N loop   --  v0.27.8: units grow older; v0.28.7: at the end of the turn, so that the player's Auto step (which runs
                                      --  before the turn ends) and the AI sides (which run inside it) see the same ages
            if G.U (I).Alive then
               G.U (I).Age := G.U (I).Age + 1;
               if G.U (I).Kind = Kind_Worker then   --  v0.28.4: turns with no job
                  G.U (I).Rest := (if G.U (I).Job = 0 then G.U (I).Rest + 1 else 0);
               end if;
            end if;
         end loop;
         Victory_Check (G);   --  v0.28.1
      end if;
      if not G.Over then   --  v0.28.1: at the end of the term the turn stays the last one played
         G.Turn := G.Turn + 1;
         Push_Event (G, Ev_Turn_Ended, G.Turn, 0);
      end if;
      Result := OK;
   end Do_End_Turn;

   procedure Act
     (G : in out State; Code, A, B, C : Integer; Result : out Result_Code) is
      At_Turn : constant Turn_Number := G.Turn;
      Uix : Natural;
   begin
      if G.Log_Used = Log_Capacity then
         Result := Err_Log_Full;
         Push_Event (G, Ev_Action_Refused, Code, Result);
         return;
      end if;
      if G.Over then   --  v0.28.1
         Result := Err_Game_Over;
      else
      case Code is
         when Act_End_Turn =>
            if A /= 0 or else B /= 0 or else C /= 0 then
               Result := Err_Bad_Argument;
            else
               Do_End_Turn (G, Result);
            end if;
         when Act_Move =>
            if not G.Ready then
               Result := Err_Not_Ready;
            else
               Uix := Find_Unit (G, A);
               if Uix = 0 or else not G.U (Uix).Alive then
                  Result := Err_No_Unit;
               elsif G.U (Uix).Faction /= G.Player then
                  Result := Err_No_Unit;
               else
                  Do_Move (G, Uix, B, C, Result);
               end if;
            end if;
         when Act_Work =>
            --  v0.28.4: the player's own worker starts (B = 1 .. 6) or stops (B = 0) a tile job where it stands
            if not G.Ready then
               Result := Err_Not_Ready;
            elsif C /= 0 or else B < T_None or else B > T_Mast then
               Result := Err_Bad_Argument;
            else
               Uix := Find_Unit (G, A);
               if Uix = 0 or else not G.U (Uix).Alive or else G.U (Uix).Faction /= G.Player then
                  Result := Err_No_Unit;
               else
                  Do_Work (G, Uix, B, Result);
               end if;
            end if;
         when Act_Auto_Side =>
            if not G.Ready then
               Result := Err_Not_Ready;
            elsif A /= 0 or else B /= 0 or else C /= 0 then
               Result := Err_Bad_Argument;
            else
               --  v0.25.1: Auto plays the whole side, so it chooses the builds again
               for I in 1 .. G.B_N loop
                  if G.B (I).Faction = G.Player and then G.B (I).Chosen then
                     G.B (I).Chosen := False;
                     G.B (I).Build := Best_Build (G, I);
                  end if;
               end loop;
               AI_Side (G, G.Player);
               Result := OK;
            end if;
         when Act_Build =>
            declare
               Bi : Natural := 0;
            begin
               if G.Ready then
                  for I in 1 .. G.B_N loop
                     if G.B (I).Id = A then
                        Bi := I;
                     end if;
                  end loop;
               end if;
               if not G.Ready then
                  Result := Err_Not_Ready;
               elsif C /= 0 or else Bi = 0 or else G.B (Bi).Faction /= G.Player
                 or else B < -1 or else B > Kind_Sea_Pod
                 or else (B >= 0 and then not Base_Can_Make (G, Bi, B))
                 or else (B = Kind_Worker and then not Bit_Set (G.Side (G.Player).Known, Adv_Works))
                 or else (B = Kind_Rover and then not Bit_Set (G.Side (G.Player).Known, Adv_Rover))
                 or else (Is_Fac (B) and then not Can_Fac (G, Bi, B))
                 or else (B = Kind_Works and then Works_Tile (G, Bi) < 0)
               then
                  Result := Err_Bad_Argument;
               elsif B = -1 then
                  G.B (Bi).Chosen := False;
                  G.B (Bi).Build := Best_Build (G, Bi);
                  Result := OK;
               else
                  --  the stored production is kept (up to the new cost)
                  G.B (Bi).Chosen := True;
                  G.B (Bi).Build := B;
                  G.B (Bi).Prod := Natural'Min (G.B (Bi).Prod, Cost_Of (G, Bi));
                  Result := OK;
               end if;
            end;
         when Act_Specialists =>
            --  v0.27.4: the player's own base: B citizens leave the tiles (0 .. its size)
            declare
               Bi : Integer := 0;
            begin
               for I in 1 .. G.B_N loop
                  if G.B (I).Id = A then
                     Bi := I;
                  end if;
               end loop;
               if not G.Ready then
                  Result := Err_Not_Ready;
               elsif C /= 0 or else Bi = 0 or else G.B (Bi).Faction /= G.Player or else B < 0 or else B > G.B (Bi).Size then
                  Result := Err_Bad_Argument;
               else
                  G.B (Bi).Spec := B;
                  Result := OK;
               end if;
            end;
         when Act_Budget =>
            --  v0.28.3: the player's side splits its energy: A per cent coin, B per cent mood, the rest study
            if not G.Ready then
               Result := Err_Not_Ready;
            elsif C /= 0 then
               Result := Err_Bad_Argument;
            elsif A < 0 or else B < 0 or else A > 100 or else B > 100 or else A mod Budget_Step /= 0 or else B mod Budget_Step /= 0
              or else A + B > 100 or else A > G.Side (G.Player).Cap_Pct or else B > G.Side (G.Player).Cap_Pct
              or else 100 - A - B > G.Side (G.Player).Cap_Pct
            then
               Result := Err_Budget;
            else
               G.Side (G.Player).Coin_Pct := A;
               G.Side (G.Player).Mood_Pct := B;
               Refresh_Yields (G);
               Result := OK;
            end if;
         when Act_Buy =>
            declare
               Bi : Natural := 0;
            begin
               if G.Ready then
                  for I in 1 .. G.B_N loop
                     if G.B (I).Id = A then
                        Bi := I;
                     end if;
                  end loop;
               end if;
               if not G.Ready then
                  Result := Err_Not_Ready;
               elsif B /= 0 or else C /= 0 or else Bi = 0 or else G.B (Bi).Faction /= G.Player
                 or else Buy_Price (G, Bi) <= 0
                 or else G.Side (G.Player).Energy < Buy_Price (G, Bi)
               then
                  Result := Err_Bad_Argument;
               else
                  Do_Buy (G, Bi);
                  Result := OK;
               end if;
            end;
         when Act_Research =>
            if not G.Ready then
               Result := Err_Not_Ready;
            elsif B /= 0 or else C /= 0 or else A < -1 or else A >= Advance_Count then
               Result := Err_Bad_Argument;
            elsif A = -1 then
               if Best_Research (G, G.Player) < 0 then
                  Result := Err_Bad_Argument;
               else
                  G.Side (G.Player).Current := Best_Research (G, G.Player);
                  Result := OK;
               end if;
            elsif not Is_Open (G.Side (G.Player).Known, A) then
               Result := Err_Bad_Argument;
            else
               G.Side (G.Player).Current := A;
               Result := OK;
            end if;
         when Act_Cleanse =>
            if not G.Ready then
               Result := Err_Not_Ready;
            elsif B /= 0 or else C /= 0 then
               Result := Err_Bad_Argument;
            else
               Uix := Find_Unit (G, A);
               if Uix = 0 or else not G.U (Uix).Alive or else G.U (Uix).Faction /= G.Player then
                  Result := Err_No_Unit;
               else
                  Do_Cleanse (G, Uix, Result);
               end if;
            end if;
         when Act_Found =>
            if not G.Ready then
               Result := Err_Not_Ready;
            elsif B /= 0 or else C /= 0 then
               Result := Err_Bad_Argument;
            else
               Uix := Find_Unit (G, A);
               if Uix = 0 or else not G.U (Uix).Alive then
                  Result := Err_No_Unit;
               elsif G.U (Uix).Faction /= G.Player then
                  Result := Err_No_Unit;
               else
                  Do_Found (G, Uix, Result);
               end if;
            end if;
         when others =>
            Result := Err_Unknown_Code;
      end case;
      end if;
      if Result /= OK then
         Push_Event (G, Ev_Action_Refused, Code, Result);
      end if;
      G.Log_Used := G.Log_Used + 1;
      G.Log (G.Log_Used) :=
        (Turn => At_Turn, Code => Code, A => A, B => B, C => C, Result => Result);
   end Act;

   function Turn (G : State) return Turn_Number is (G.Turn);
   function Seed_Of (G : State) return Integer is (G.Seed);
   function Start_Seed_Of (G : State) return Integer is (G.Start_Seed);
   procedure Set_Start_Seed (G : in out State; Seed : Integer) is
   begin
      G.Start_Seed := Seed;
   end Set_Start_Seed;
   function Offworld (G : State; Slot : Faction_Index) return Boolean is (Slot < G.Side_N and then (G.Offworld_Mask / 2 ** Slot) mod 2 = 1);
   procedure Set_Offworld (G : in out State; Slot : Faction_Index; On : Boolean) is
   begin
      G.Offworld_Mask := G.Offworld_Mask - (if Offworld (G, Slot) then 2 ** Slot else 0) + (if On then 2 ** Slot else 0);
   end Set_Offworld;
   procedure Set_Legacy_Tail (G : in out State) is
   begin
      G.Start_Seed := G.Seed;
      G.Offworld_Mask := 0;
   end Set_Legacy_Tail;
   function Steps_Between (G : State; X1, Y1, X2, Y2 : Integer) return Natural is (Dist (G, X1, Y1, X2, Y2));
   function Rules_Of (G : State) return AC.Setup.Rule_Bits is (G.Rules);
   function Rng_State (G : State) return U32 is (G.Rng.State);
   function Actions (G : State) return Log_Count is (G.Log_Used);

   function Log_Value (G : State; I : Log_Index; F : Log_Field) return Integer is
      E : constant Log_Entry := G.Log (I);
   begin
      case F is
         when Field_Turn   => return E.Turn;
         when Field_Code   => return E.Code;
         when Field_A      => return E.A;
         when Field_B      => return E.B;
         when Field_C      => return E.C;
         when Field_Result => return E.Result;
      end case;
   end Log_Value;

   function Events (G : State) return Event_Count is (G.Ev_Used);
   function Events_Dropped (G : State) return Natural is (G.Ev_Dropped);

   function Event_Value (G : State; I : Event_Index; F : Event_Field) return Integer is
      E : constant Event_Entry := G.Ev (I);
   begin
      case F is
         when 0 => return E.Turn;
         when 1 => return E.Kind;
         when 2 => return E.A;
         when 3 => return E.B;
      end case;
   end Event_Value;

   procedure Clear_Events (G : in out State) is
   begin
      G.Ev_Used := 0;
   end Clear_Events;

   function Landed (G : State) return Boolean is (G.Ready);
   function Factions (G : State) return Faction_Count is (G.Side_N);
   function Player_Of (G : State) return Faction_Index is (G.Player);
   function Faction_Kind (G : State; Slot : Faction_Index) return Faction_Id is
     (G.Side (Slot).Kind);
   function Stock (G : State; Slot : Faction_Index; F : Stock_Field) return Natural is
     (case F is
         when S_Energy => G.Side (Slot).Energy,
         when S_Econ   => G.Side (Slot).Econ,
         when S_Psych  => G.Side (Slot).Psych,
         when S_Labs   => G.Side (Slot).Labs,
         when S_Upkeep => Upkeep_Bill (G, Slot),
         when S_Coin_Pct  => G.Side (Slot).Coin_Pct,
         when S_Mood_Pct  => G.Side (Slot).Mood_Pct,
         when S_Study_Pct => 100 - G.Side (Slot).Coin_Pct - G.Side (Slot).Mood_Pct,
         when S_Cap       => G.Side (Slot).Cap_Pct,
         when S_Workers   => Workers_Alive (G, Slot),
         when S_Wk_Built  => G.Side (Slot).Wk_Built,
         when S_Tasks     => G.Side (Slot).Jobs,
         when S_Roads     => G.Side (Slot).Roads,
         when S_Start_Rate => G.Side (Slot).Start_Rate,
         when S_Start_Help => G.Side (Slot).Help);

   function Research (G : State; Slot : Faction_Index; F : Research_Field) return Integer is
      S : Faction_Rec renames G.Side (Slot);
   begin
      case F is
         when R_Known    => return S.Known;
         when R_Current  => return S.Current;
         when R_Progress => return S.Progress;
         when R_Cost     => return Adv_Cost (G, Slot);
         when R_Count    => return Known_Count (S.Known);
         when R_Turns    =>
            if S.Current < 0 or else S.Labs = 0 or else Known_Count (S.Known) >= Advance_Count then
               return -1;
            end if;
            return Integer'Max (1, (Integer'Max (0, Adv_Cost (G, Slot) - S.Progress) + S.Labs - 1) / S.Labs);
         when R_Scale    => return Adv_Scale (G, Slot);
         when R_Study_Rating => return S.Study;
      end case;
   end Research;

   function War (G : State; Slot : Faction_Index; F : War_Field) return Integer is
      S : Faction_Rec renames G.Side (Slot);
      K : Integer;
   begin
      case F is
         when W_Won   => return S.Won;
         when W_Lost  => return S.Lost;
         when W_Raids => return S.Raids;
         when W_Met   => return S.Met;
         when W_Planet => return S.Planets;
         when W_Taken => return S.Taken;
         when W_Bought => return S.Bought;
         when W_Ruins => return S.Ruins;
         when W_Riots => return S.Riots;
         when W_Sold => return S.Sold;
         when W_Disband => return S.Disbanded;
         when W_Pollute => return S.Polluted;
         when W_Backlash => return S.Blooms;
         when W_Cleansed => return S.Cleansed;
         when W_Spread => return S.Spread;
         when W_Driven => return S.Driven;
         when W_Beast_Lost => return S.Beast_Lost;
         when W_Hurt => return S.Hurt;
         when W_Glow => return S.Glow;
         when W_Joined => return S.Joined;
         when W_Stood => return S.Stood;
         when W_Escort => return S.Escorts;
         when others =>
            K := F - W_Truce;
            if K >= G.Side_N or else K = Slot or else (S.Met / 2 ** K) mod 2 = 0 then
               return -1;
            end if;
            return Integer'Max (0, S.Met_At (K) + Truce_Turns - G.Turn);
      end case;
   end War;

   function Knows (G : State; Slot : Faction_Index; A : Advance) return Boolean is
     (Bit_Set (G.Side (Slot).Known, A));

   function Open (G : State; Slot : Faction_Index; A : Advance) return Boolean is
     (Is_Open (G.Side (Slot).Known, A));

   function Units (G : State) return Unit_Count is (G.U_N);

   function Unit_Value (G : State; I : Unit_Index; F : Unit_Field) return Integer is
      U : constant Unit_Rec := G.U (I);
   begin
      case F is
         when U_Id      => return U.Id;
         when U_Faction => return U.Faction;
         when U_Kind    => return U.Kind;
         when U_X       => return U.X;
         when U_Y       => return U.Y;
         when U_Moves   => return (U.Moves + Steps_Per_Move - 1) / Steps_Per_Move;
         when U_Max     => return U.Max / Steps_Per_Move;
         when U_Steps   => return U.Moves;
         when U_Steps_Max => return U.Max;
         when U_Alive   => return (if U.Alive then 1 else 0);
         when U_Vet     => return (if U.Wins >= 1 then 1 else 0);
         when U_Home    => return U.Home;
         when U_Age     => return U.Age;
         when U_Task    => return U.Job;
         when U_Left    => return U.Left;
         when U_Rest    => return U.Rest;
      end case;
   end Unit_Value;

   function Size_Cut (G : State; Slot : Faction_Index) return Integer is (G.Side (Slot).Cut);

   function Difficulty (G : State) return Natural is (G.Level);
   procedure Set_Difficulty (G : in out State; Level : Integer) is
   begin
      G.Level := Integer'Max (0, Integer'Min (5, Level));
   end Set_Difficulty;

   function Unrest_Trait (G : State; Slot : Faction_Index; Which : Natural) return Natural is
     (case Which is when 0 => G.Side (Slot).Drone_Per, when 1 => G.Side (Slot).Talent_Per, when others => G.Side (Slot).Calm_Trait);
   procedure Set_Unrest_Trait (G : in out State; Slot : Faction_Index; Which : Natural; Value : Integer) is
   begin
      case Which is
         when 0 => G.Side (Slot).Drone_Per := Integer'Max (0, Integer'Min (99, Value));
         when 1 => G.Side (Slot).Talent_Per := Integer'Max (0, Integer'Min (99, Value));
         when others => G.Side (Slot).Calm_Trait := Integer'Max (0, Integer'Min (9, Value));
      end case;
   end Set_Unrest_Trait;

   procedure Set_Size_Cut (G : in out State; Slot : Faction_Index; Value : Integer) is
   begin
      G.Side (Slot).Cut := Integer'Max (-Max_Cut, Integer'Min (Max_Cut, Value));
   end Set_Size_Cut;

   function Bases (G : State) return Base_Count is (G.B_N);

   function Stone_At (G : State; X, Y : Integer) return Boolean is
     (Tile (G, X, Y) >= 0 and then G.Stone (Tile (G, X, Y)));

   procedure Place_For_Test (G : in out State; Slot : Faction_Index; X, Y : Natural; Placed : out Boolean;
                             Kind : Unit_Kind := Kind_Pod; Home : Natural := 0) is
   begin
      Place_Unit (G, Slot, Kind, X, Y, Placed, Home);
   end Place_For_Test;

   procedure Set_Owner_For_Test (G : in out State; Bi : Base_Index; Slot : Faction_Index) is
      Old : constant Faction_Index := G.B (Bi).Faction;
   begin
      G.B (Bi).Faction := Slot;
      Rehome (G, Bi, Old);
   end Set_Owner_For_Test;

   procedure Capture_For_Test (G : in out State; Bi : Base_Index; Slot : Faction_Index) is
   begin
      Change_Hands (G, Bi, Slot);
   end Capture_For_Test;

   procedure Set_Budget_Cap (G : in out State; Slot : Faction_Index; Cap : Integer) is
   begin
      G.Side (Slot).Cap_Pct := Integer'Max (Cap_Floor, Integer'Min (100, Cap)) / Budget_Step * Budget_Step;
      Fit_Budget (G.Side (Slot));
      Refresh_Yields (G);
   end Set_Budget_Cap;

   procedure Set_Energy_For_Test (G : in out State; Slot : Faction_Index; Energy : Natural) is
   begin
      G.Side (Slot).Energy := Energy;
   end Set_Energy_For_Test;

   function Growth_At (G : State; X, Y : Integer) return Boolean is
     (Tile (G, X, Y) >= 0 and then G.Fungus (Tile (G, X, Y)));

   function Growth_Tile (G : State; Tile : Integer) return Boolean is
     (Tile in 0 .. G.Tiles - 1 and then G.Fungus (Tile));

   procedure Set_Unit_For_Test (G : in out State; Id : Natural; X, Y : Natural; Steps : Natural) is
      Ix : constant Natural := Find_Unit (G, Id);
   begin
      if Ix /= 0 then
         G.U (Ix).X := X;
         G.U (Ix).Y := Y;
         G.U (Ix).Moves := Steps;
         G.U (Ix).Alive := True;
      end if;
   end Set_Unit_For_Test;

   procedure Set_Base_For_Test (G : in out State; Bi : Base_Index; Size : Positive; Food : Natural) is
   begin
      G.B (Bi).Size := Size;
      G.B (Bi).Food := Food;
   end Set_Base_For_Test;

   procedure Set_Yield_For_Test (G : in out State; Tile : Integer; N, M, E : Natural) is
   begin
      if Tile in 0 .. G.Tiles - 1 then
         G.Yld (Tile) := (N => N, M => M, E => E);
         G.Under (Tile) := (N => N, M => M, E => E);
      end if;
   end Set_Yield_For_Test;

   procedure Set_Facs_For_Test (G : in out State; Bi : Base_Index; Facs : Natural) is
   begin
      G.B (Bi).Facs := Facs;
   end Set_Facs_For_Test;

   --  v0.28.6: a raid on a base by a rover of another side, as the turn does it (the rover is placed and spent)
   procedure Raid_For_Test (G : in out State; Bi : Base_Index) is
      Placed : Boolean;
      Att : Natural := 0;
      Slot : constant Faction_Index := (if G.B (Bi).Faction = 0 then 1 else 0);
   begin
      Place_Unit (G, Slot, Kind_Rover, G.B (Bi).X, G.B (Bi).Y, Placed);
      for U in 1 .. G.U_N loop
         if G.U (U).Alive and then G.U (U).Id = G.Next_Id - 1 then
            Att := U;
         end if;
      end loop;
      if Placed and then Att > 0 then
         Raid (G, Att, Bi);
         G.U (Att).Alive := False;
      end if;
   end Raid_For_Test;

   procedure Hurt_For_Test (G : in out State; Bi : Base_Index) is
   begin
      Hurt_Base (G, Bi);
   end Hurt_For_Test;

   --  v0.30.2 sea start (our own rule). The sea site: open sea off the polar rows with at least Sea_Open_Min open sea tiles within two
   --  steps, land within Sea_Coast steps (the island its bases will ring) and food for a base (Site_Food); of those the one that scores most: three points for each
   --  step from the nearest unit or base of another side (at most Sea_Iso_Cap steps count) plus the site rating, the first tile on a tie.
   --  A first pass wants Sea_Gap_Want steps from every other side and Sea_Mins_Min minerals (Site_Mins); with no such site a second pass
   --  drops the minerals, a third the room too.
   Sea_Pole_Keep : constant := 3;
   Sea_Open_Min  : constant := 10;
   Sea_Mins_Min  : constant := 3;     --  minerals the site must gather (Site_Mins)
   Sea_Coast     : constant := 3;
   Sea_Gap_Want  : constant := 8;
   Sea_Iso_Cap   : constant := 24;

   function Sea_Site_Ok (G : State; X, Y : Integer; Mins : Boolean) return Boolean is
      Open : Natural := 0;
      Shore : Boolean := False;
   begin
      if not Sea_Open (G, X, Y) or else Y < Sea_Pole_Keep or else Y > G.Rows - 1 - Sea_Pole_Keep then
         return False;
      end if;
      for DY0 in -Sea_Coast .. Sea_Coast loop
         for DX0 in -2 * Sea_Coast .. 2 * Sea_Coast loop
            if Dist (G, X, Y, X + DX0, Y + DY0) <= Sea_Coast then
               if On_Land (G, X + DX0, Y + DY0) then
                  Shore := True;
               elsif Dist (G, X, Y, X + DX0, Y + DY0) <= 2 and then Sea_Open (G, X + DX0, Y + DY0) then
                  Open := Open + 1;
               end if;
            end if;
         end loop;
      end loop;
      --  and the site feeds a base (a size 1 base would gain at least Food_Margin, as a land pod's site must): a base that never grows
      --  never builds its first sea pod
      return Shore and then Open >= Sea_Open_Min and then Site_Food (G, X, Y) >= 10 * Food_Margin
        and then (not Mins or else Site_Mins (G, X, Y) >= Sea_Mins_Min);
   end Sea_Site_Ok;

   --  steps from (X, Y) to the nearest unit or base of a side other than Slot (Sea_Iso_Cap at most)
   function Sea_Gap (G : State; Slot : Faction_Index; X, Y : Integer) return Natural is
      Gap : Natural := Sea_Iso_Cap;
   begin
      for I in 1 .. G.U_N loop
         if G.U (I).Alive and then G.U (I).Faction /= Slot then
            Gap := Natural'Min (Gap, Dist (G, X, Y, G.U (I).X, G.U (I).Y));
         end if;
      end loop;
      for I in 1 .. G.B_N loop
         if G.B (I).Faction /= Slot then
            Gap := Natural'Min (Gap, Dist (G, X, Y, G.B (I).X, G.B (I).Y));
         end if;
      end loop;
      return Gap;
   end Sea_Gap;

   procedure Sea_Start (G : in out State; Slot : Faction_Index; Result : out Result_Code) is
      Units : Natural := 0;
      Best, Score : Integer := -1;
      Best_X, Best_Y, X, Y, NX, NY : Integer := 0;
      Gap : Natural;
   begin
      for I in 1 .. G.B_N loop
         if G.B (I).Faction = Slot then
            Result := Err_Bad_Argument;
            return;
         end if;
      end loop;
      for I in 1 .. G.U_N loop
         if G.U (I).Alive and then G.U (I).Faction = Slot and then G.U (I).Kind in Kind_Pod | Kind_Scout then
            Units := Units + 1;
         end if;
      end loop;
      if Units = 0 then
         Result := Err_Not_Land;
         return;
      end if;
      for Pass in 1 .. 3 loop   --  1: room and minerals, 2: room, 3: any site that feeds
         exit when Best >= 0;
         for T in 0 .. G.Tiles - 1 loop
            Tile_XY (G, T, X, Y);
            if Sea_Site_Ok (G, X, Y, Pass = 1) then
               Gap := Sea_Gap (G, Slot, X, Y);
               if Pass = 3 or else Gap >= Sea_Gap_Want then
                  Score := 3 * Gap + Site_Rating (G, X, Y);
                  if Score > Best then
                     Best := Score;
                     Best_X := X;
                     Best_Y := Y;
                  end if;
               end if;
            end if;
         end loop;
      end loop;
      if Best < 0 then
         Result := Err_Not_Land;
         return;
      end if;
      --  the pods go to the site, the scout to the first open sea tile beside it (the site itself when none)
      NX := Best_X;
      NY := Best_Y;
      for D in 0 .. 7 loop
         if NX = Best_X and then NY = Best_Y and then Sea_Open (G, Best_X + DX (D), Best_Y + DY (D)) then
            NX := Wrap_X (G, Best_X + DX (D));
            NY := Best_Y + DY (D);
         end if;
      end loop;
      for I in 1 .. G.U_N loop
         if G.U (I).Alive and then G.U (I).Faction = Slot then
            if G.U (I).Kind = Kind_Pod then
               G.U (I).Kind := Kind_Sea_Pod;
               G.U (I).X := Best_X;
               G.U (I).Y := Best_Y;
            elsif G.U (I).Kind = Kind_Scout then
               G.U (I).Kind := Kind_Sea_Scout;
               G.U (I).X := NX;
               G.U (I).Y := NY;
            end if;
            G.U (I).Moves := Kind_Moves (G.U (I).Kind) * Steps_Per_Move;
            G.U (I).Max := Kind_Moves (G.U (I).Kind) * Steps_Per_Move;
         end if;
      end loop;
      G.Side (Slot).Start_Rate := Site_Rating (G, Best_X, Best_Y);
      G.Fog (Slot) := [others => 0];
      Refresh_Fog (G);
      Result := OK;
   end Sea_Start;

   procedure Set_Rate (G : in out State; Rate : Integer) is
   begin
      G.Rate := Integer'Max (10, Integer'Min (400, Rate));
   end Set_Rate;

   procedure Grant_Advance (G : in out State; Slot : Faction_Index; A : Advance) is
   begin
      if not Bit_Set (G.Side (Slot).Known, A) then
         G.Side (Slot).Known := G.Side (Slot).Known + 2 ** A;
         G.Side (Slot).Free := Natural'Min (Advance_Count, G.Side (Slot).Free + 1);   --  v0.30.0: a start advance, not a find
      end if;
      if G.Side (Slot).Current = A then
         G.Side (Slot).Current := (if Slot /= G.Player then Best_Research (G, Slot) else -1);
      end if;
   end Grant_Advance;

   procedure Set_Known_For_Test (G : in out State; Slot : Faction_Index; Known : Natural) is
   begin
      G.Side (Slot).Known := Known;
      G.Side (Slot).Free := 0;   --  v0.30.0: every advance set here counts as found
   end Set_Known_For_Test;

   procedure Duel_For_Test (G : in out State; AX, AY, DX, DY : Natural; Att_Won : out Boolean) is
      Placed : Boolean;
      A, D : Natural;
   begin
      Att_Won := False;
      Place_Unit (G, 0, Kind_Scout, AX, AY, Placed);
      A := G.U_N;
      for I in 1 .. G.U_N loop   --  the unit just placed: the highest id
         if G.U (I).Alive and then G.U (I).Id = G.Next_Id - 1 then
            A := I;
         end if;
      end loop;
      Place_Unit (G, 1, Kind_Scout, DX, DY, Placed);
      D := G.U_N;
      for I in 1 .. G.U_N loop
         if G.U (I).Alive and then G.U (I).Id = G.Next_Id - 1 then
            D := I;
         end if;
      end loop;
      Fight (G, A, D);
      Att_Won := not G.U (D).Alive;
      G.U (A).Alive := False;
      G.U (D).Alive := False;
   end Duel_For_Test;

   --  v0.27.7 wild life: the declarations are here; the rules come with the implementation
   function Idle_Pods (G : State; Min_Age : Natural) return Natural is
      N : Natural := 0;
   begin
      for I in 1 .. G.U_N loop
         if G.U (I).Alive and then G.U (I).Kind = Kind_Pod and then G.U (I).Age >= Min_Age then
            N := N + 1;
         end if;
      end loop;
      return N;
   end Idle_Pods;

   function Beasts (G : State) return Beast_Count is (G.Beast_N);
   function Beast_Value (G : State; I : Beast_Index; F : Beast_Field) return Integer is
      B : constant Beast_Rec := G.Beast (I);
   begin
      case F is
         when BF_Id => return B.Id;
         when BF_X => return B.X;
         when BF_Y => return B.Y;
         when BF_Level => return B.Level;
         when BF_Alive => return (if B.Alive then 1 else 0);
         when BF_Sea => return (if B.Sea then 1 else 0);
      end case;
   end Beast_Value;
   function Beasts_Alive (G : State) return Natural is
      N : Natural := 0;
   begin
      for I in 1 .. G.Beast_N loop
         if G.Beast (I).Alive then
            N := N + 1;
         end if;
      end loop;
      return N;
   end Beasts_Alive;
   function Wild_Spawned (G : State) return Natural is (G.Spawned);
   --  v0.27.8: the cap rises with the turn (sides + life + turn / 20) up to the old 4 + 2 x life + sides; it sat at the top by turn 51
   function Wild_Cap (G : State) return Natural is
     (Natural'Min (4 + 2 * G.Life + G.Side_N, G.Side_N + G.Life + G.Turn / Wild_Cap_Turns));
   function Life_Of (G : State) return Natural is (G.Life);
   procedure Set_Life_For_Test (G : in out State; Life : Natural) is
   begin
      G.Life := Natural'Min (2, Life);
   end Set_Life_For_Test;
   procedure Set_Turn_For_Test (G : in out State; Turn : Turn_Number) is
   begin
      G.Turn := Turn;
   end Set_Turn_For_Test;
   procedure Set_Sites_For_Test (G : in out State; On : Boolean) is
   begin
      G.Sites_Open := On;
   end Set_Sites_For_Test;

   procedure Set_Unit_Age_For_Test (G : in out State; Id : Natural; Age : Natural) is
      Ix : constant Natural := Find_Unit (G, Id);
   begin
      if Ix /= 0 then
         G.U (Ix).Age := Age;
      end if;
   end Set_Unit_Age_For_Test;

   procedure Kill_Unit_For_Test (G : in out State; Id : Natural) is
      Ix : constant Natural := Find_Unit (G, Id);
   begin
      if Ix /= 0 then
         G.U (Ix).Alive := False;
      end if;
   end Kill_Unit_For_Test;

   function Pod_Patience return Natural is (Pod_Patience_Turns);

   procedure Set_Terrain_For_Test (G : in out State; X, Y : Integer; Bits : Natural) is
      I : constant Integer := Tile (G, X, Y);
   begin
      if I >= 0 and then G.Is_Land (I) and then Bits <= 31 then
         G.Terr (I) := Bits;
         G.Masts := 0;
         for K in 0 .. G.Tiles - 1 loop
            if (G.Terr (K) / Terr_Mast) mod 2 = 1 then
               G.Masts := G.Masts + 1;
            end if;
         end loop;
      end if;
   end Set_Terrain_For_Test;

   procedure Set_Growth_For_Test (G : in out State; X, Y : Integer; On : Boolean) is
      I : constant Integer := Tile (G, X, Y);
   begin
      if I >= 0 and then G.Is_Land (I) then
         G.Fungus (I) := On;
      end if;
   end Set_Growth_For_Test;

   procedure Set_Entry_Spawn_For_Test (G : in out State; On : Boolean) is
   begin
      G.Entry_Spawn := On;
   end Set_Entry_Spawn_For_Test;
   procedure Place_Beast_For_Test (G : in out State; X, Y : Natural; Level : Natural; Slot : out Natural) is
      T : constant Integer := Tile (G, X, Y);
   begin
      Slot := 0;
      if T < 0 then
         return;
      end if;
      for I in 1 .. Max_Beasts loop
         if not G.Beast (I).Alive then
            G.Beast (I) := (Id => G.Next_Beast, Alive => True, Sea => not G.Is_Land (T), X => Wrap_X (G, X), Y => Y,
                            Level => Natural'Min (6, Level));
            G.Next_Beast := G.Next_Beast + 1;
            G.Beast_N := Natural'Max (G.Beast_N, I);
            Slot := I;
            return;
         end if;
      end loop;
   end Place_Beast_For_Test;
   procedure Kill_Beast_For_Test (G : in out State; Slot : Beast_Index) is
   begin
      G.Beast (Slot).Alive := False;
   end Kill_Beast_For_Test;
   function Roll_Beast_Fight_For_Test (G : in out State; Unit_Id : Natural; Slot : Natural; Unit_Attacks : Boolean) return Boolean is
      Uix : constant Natural := Unit_Ix (G, Unit_Id);
   begin
      return Uix /= 0 and then Slot in 1 .. G.Beast_N and then G.Beast (Slot).Alive
        and then Beast_Roll (G, Uix, Slot, Unit_Attacks);
   end Roll_Beast_Fight_For_Test;

   function Farmed (G : State; Tile : Integer) return Boolean is
     (Tile in 0 .. G.Tiles - 1 and then G.Farmed (Tile));

   function Mined (G : State; Tile : Integer) return Boolean is
     (Tile in 0 .. G.Tiles - 1 and then G.Mined (Tile));

   function Ruin (G : State; Tile : Integer) return Boolean is
     (Tile in 0 .. G.Tiles - 1 and then G.Ruin (Tile));

   function Base_Value (G : State; I : Base_Index; F : Base_Field) return Integer is
      B : constant Base_Rec := G.B (I);
   begin
      case F is
         when B_Id      => return B.Id;
         when B_Faction => return B.Faction;
         when B_X       => return B.X;
         when B_Y       => return B.Y;
         when B_Name    => return B.Name;
         when B_Size    => return B.Size;
         when B_Food    => return B.Food;
         when B_Prod    => return B.Prod;
         when B_Build   => return B.Build;
         when B_Food_Rate => return Food_Rate (G, I);
         when B_Prod_Rate => return Prod_Rate (G, I);
         when B_Grow_At   => return Grow_At (B.Size);
         when B_Cost      => return Cost_Of (G, I);
         when B_Worked    => return Worked_Mask (G, I);
         when B_Labs_Rate => return Labs_Rate (G, I);
         when B_Chosen    => return Boolean'Pos (B.Chosen);
         when B_Facs      => return B.Facs;
         when B_Hits      => return B.Hits;
         when B_Works     => return Works_Tile (G, I);
         when B_Buy       => return Buy_Price (G, I);
         when B_Limit     => return Pop_Limit (G, I);
         when B_Restless  => return Restless_Of (G, I);
         when B_Inspired  => return Inspired_Of (G, I);
         when B_Riot      => return Boolean'Pos (Riots_Now (G, I));
         when B_Spec      => return Spec_Of (B);
         when B_Calm      => return Calm_Of (G, I);
         when B_Riot_Run  => return B.Riot_Run;
         when B_Supports  => return Supported (G, I);
         when B_Free      => return Free_Of (G, I);
         when B_Support_Cost => return Support_Cost (G, I);
         when B_Upkeep    => return Base_Upkeep (B);
         when B_Pollution => return Pollution_Chance (G, I);
         when B_Blight    => return Blighted_Around (G, I);
         when B_Pool      => return Pool_Of (G, I);
         when B_Coin_E    => return Coin_E_Of (G, I);
         when B_Trade     => return Trade_Of (G, I);
         when B_Forge     => return Forge_Of (G, I);
         when B_Founded   => return B.Founded;
         when B_Sea_Pod   => return Boolean'Pos (Base_Can_Make (G, I, Kind_Sea_Pod));
         when B_Sea       => return (if Tile (G, B.X, B.Y) >= 0 and then not G.Is_Land (Tile (G, B.X, B.Y)) then 1 else 0);
         when B_Mood_E    => return Mood_E_Of (G, I);
         when B_Study_E   => return Study_E_Of (G, I);
         when B_Mood_Calm => return Mood_Calm_Of (G, I);
         when B_Mood_Insp => return Mood_Insp_Of (G, I);
      end case;
   end Base_Value;

   function Fog_Count (G : State; Slot : Faction_Index) return Natural is
      N : Natural := 0;
   begin
      for I in 0 .. G.Tiles - 1 loop
         if Fog_On (G, Slot, I) then
            N := N + 1;
         end if;
      end loop;
      return N;
   end Fog_Count;

   function Visible (G : State; Slot : Faction_Index; Tile : Integer) return Boolean is
      X, Y : Integer;
   begin
      if Tile < 0 or else Tile >= G.Tiles then
         return False;
      end if;
      Tile_XY (G, Tile, X, Y);
      for I in 1 .. G.U_N loop
         if G.U (I).Alive and then G.U (I).Faction = Slot
           and then Dist (G, G.U (I).X, G.U (I).Y, X, Y) <= Sight_Unit
         then
            return True;
         end if;
      end loop;
      for I in 1 .. G.B_N loop
         if G.B (I).Faction = Slot
           and then Dist (G, G.B (I).X, G.B (I).Y, X, Y) <= Sight_Base
         then
            return True;
         end if;
      end loop;
      return False;
   end Visible;

   function Fog (G : State; Slot : Faction_Index; Tile : Integer) return Integer is
   begin
      if Tile < 0 or else Tile >= G.Tiles or else not Fog_On (G, Slot, Tile) then
         return 0;
      end if;
      if Visible (G, Slot, Tile) then
         return 2;
      end if;
      return 1;
   end Fog;

   function Hash (G : State) return U32 is
      H : U32 := AC.Hash.Offset_Basis;
   begin
      AC.Hash.Add_Char (H, '[');
      AC.Hash.Add_U32 (H, G.Rng.State);
      AC.Hash.Add_Char (H, ',');
      AC.Hash.Add_Int (H, G.Turn);
      AC.Hash.Add_Char (H, ',');
      AC.Hash.Add_Int (H, G.Log_Used);
      AC.Hash.Add_Char (H, ',');
      AC.Hash.Add_Int (H, G.Rules);
      if G.Start_Seed /= G.Seed then   --  v0.29.4
         AC.Hash.Add_Char (H, 's');
         AC.Hash.Add_Int (H, G.Start_Seed);
      end if;
      AC.Hash.Add_Char (H, ',');
      AC.Hash.Add_Int (H, G.Side_N);
      AC.Hash.Add_Char (H, ',');
      AC.Hash.Add_Int (H, G.U_N);
      AC.Hash.Add_Char (H, ',');
      AC.Hash.Add_Int (H, G.B_N);
      if G.Beasts_Due /= 0 then   --  v0.27.6
         AC.Hash.Add_Char (H, 'w');
         AC.Hash.Add_Int (H, G.Beasts_Due);
      end if;
      if G.Level /= Default_Level then   --  v0.27.4
         AC.Hash.Add_Char (H, 'L');
         AC.Hash.Add_Int (H, G.Level);
      end if;
      if G.Term_Year /= Default_Term_Year then   --  v0.28.1
         AC.Hash.Add_Char (H, 'T');
         AC.Hash.Add_Int (H, G.Term_Year);
      end if;
      if G.Over then
         AC.Hash.Add_Char (H, 'V');
         AC.Hash.Add_Int (H, G.Won_By + 1);
         AC.Hash.Add_Int (H, G.Why);
      end if;
      for S in 0 .. G.Side_N - 1 loop
         AC.Hash.Add_Char (H, ',');
         AC.Hash.Add_Int (H, G.Side (S).Kind);
         if G.Side (S).Drone_Per /= 0 or else G.Side (S).Talent_Per /= 0 or else G.Side (S).Calm_Trait /= 0 then   --  v0.27.4
            AC.Hash.Add_Char (H, 'u');
            AC.Hash.Add_Int (H, G.Side (S).Drone_Per);
            AC.Hash.Add_Int (H, G.Side (S).Talent_Per);
            AC.Hash.Add_Int (H, G.Side (S).Calm_Trait);
         end if;
         AC.Hash.Add_Int (H, G.Side (S).Riots);
         if G.Rate /= 100 or else G.Side (S).Free /= 0 then   --  v0.30.0
            AC.Hash.Add_Char (H, 'z');
            AC.Hash.Add_Int (H, G.Rate);
            AC.Hash.Add_Int (H, G.Side (S).Free);
         end if;
         if G.Side (S).Study /= 0 then   --  v0.28.5
            AC.Hash.Add_Char (H, 'y');
            AC.Hash.Add_Int (H, G.Side (S).Study);
         end if;
         if G.Side (S).Planet /= 0 or else G.Side (S).Polluted /= 0 or else G.Side (S).Blooms /= 0 or else G.Side (S).Clean_Extra /= 0
           or else G.Side (S).Cleansed /= 0 or else G.Side (S).Spread /= 0 or else G.Side (S).Last_Backlash /= 0   --  v0.27.6
         then
            AC.Hash.Add_Char (H, 'p');
            AC.Hash.Add_Int (H, G.Side (S).Planet);
            AC.Hash.Add_Int (H, G.Side (S).Polluted);
            AC.Hash.Add_Int (H, G.Side (S).Blooms);
            AC.Hash.Add_Int (H, G.Side (S).Clean_Extra);
            AC.Hash.Add_Int (H, G.Side (S).Cleansed);
            AC.Hash.Add_Int (H, G.Side (S).Spread);
            AC.Hash.Add_Int (H, G.Side (S).Last_Backlash);
         end if;
         if G.Side (S).Support /= 0 or else G.Side (S).Sold /= 0 or else G.Side (S).Disbanded /= 0 then   --  v0.27.5
            AC.Hash.Add_Char (H, 's');
            AC.Hash.Add_Int (H, G.Side (S).Support);
            AC.Hash.Add_Int (H, G.Side (S).Sold);
            AC.Hash.Add_Int (H, G.Side (S).Disbanded);
         end if;
         if G.Side (S).Driven /= 0 or else G.Side (S).Beast_Lost /= 0 or else G.Side (S).Hurt /= 0 or else G.Side (S).Glow /= 0 then   --  v0.27.7
            AC.Hash.Add_Char (H, 'w');
            AC.Hash.Add_Int (H, G.Side (S).Driven);
            AC.Hash.Add_Int (H, G.Side (S).Beast_Lost);
            AC.Hash.Add_Int (H, G.Side (S).Hurt);
            AC.Hash.Add_Int (H, G.Side (S).Glow);
         end if;
         if G.Side (S).Joined /= 0 or else G.Side (S).Idled /= 0 or else G.Side (S).Escorts /= 0 then   --  v0.27.8
            AC.Hash.Add_Char (H, 'j');
            AC.Hash.Add_Int (H, G.Side (S).Joined);
            AC.Hash.Add_Int (H, G.Side (S).Idled);
            AC.Hash.Add_Int (H, G.Side (S).Escorts);
            AC.Hash.Add_Int (H, G.Side (S).Gave_Up);
         end if;
         if G.Side (S).Help /= 0 or else G.Side (S).Start_Rate /= 0 then   --  v0.28.7
            AC.Hash.Add_Char (H, 'h');
            AC.Hash.Add_Int (H, G.Side (S).Start_Rate);
            AC.Hash.Add_Int (H, G.Side (S).Help);
         end if;
         if G.Side (S).Coin_Pct /= 50 or else G.Side (S).Mood_Pct /= 0 or else G.Side (S).Cap_Pct /= Cap_Start then   --  v0.28.3
            AC.Hash.Add_Char (H, 'u');
            AC.Hash.Add_Int (H, G.Side (S).Coin_Pct);
            AC.Hash.Add_Int (H, G.Side (S).Mood_Pct);
            AC.Hash.Add_Int (H, G.Side (S).Cap_Pct);
         end if;
         if G.Side (S).Wk_Built /= 0 or else G.Side (S).Jobs /= 0 or else G.Side (S).Roads /= 0 or else G.Side (S).Idled /= 0 then   --  v0.28.4
            AC.Hash.Add_Char (H, 'k');
            AC.Hash.Add_Int (H, G.Side (S).Wk_Built);
            AC.Hash.Add_Int (H, G.Side (S).Jobs);
            AC.Hash.Add_Int (H, G.Side (S).Roads);
            AC.Hash.Add_Int (H, G.Side (S).Idled);
         end if;
         if G.Side (S).Cut /= 0 then   --  v0.27.2
            AC.Hash.Add_Char (H, 'c');
            AC.Hash.Add_Int (H, G.Side (S).Cut);
         end if;
         AC.Hash.Add_Char (H, ',');
         AC.Hash.Add_Int (H, G.Side (S).Energy);
         AC.Hash.Add_Char (H, ',');
         AC.Hash.Add_Int (H, G.Side (S).Econ);
         AC.Hash.Add_Char (H, ',');
         AC.Hash.Add_Int (H, G.Side (S).Psych);
         AC.Hash.Add_Char (H, ',');
         AC.Hash.Add_Int (H, G.Side (S).Labs);
         AC.Hash.Add_Char (H, ',');
         AC.Hash.Add_Int (H, G.Side (S).Met);
         AC.Hash.Add_Char (H, ',');
         AC.Hash.Add_Int (H, G.Side (S).Known);
         AC.Hash.Add_Char (H, ',');
         AC.Hash.Add_Int (H, G.Side (S).Current);
         AC.Hash.Add_Char (H, ',');
         AC.Hash.Add_Int (H, G.Side (S).Progress);
         AC.Hash.Add_Char (H, ',');
         AC.Hash.Add_Int (H, G.Side (S).Won);
         AC.Hash.Add_Char (H, ',');
         AC.Hash.Add_Int (H, G.Side (S).Lost);
         AC.Hash.Add_Char (H, ',');
         AC.Hash.Add_Int (H, G.Side (S).Raids);
         AC.Hash.Add_Int (H, G.Side (S).Planets);
         AC.Hash.Add_Int (H, G.Side (S).Taken);
         if Offworld (G, S) then   --  v0.29.4
            AC.Hash.Add_Char (H, 'o');
         end if;
         AC.Hash.Add_Int (H, G.Side (S).Bought);
         AC.Hash.Add_Int (H, G.Side (S).Ruins);
         AC.Hash.Add_Int (H, G.Side (S).Last_Raid);
         for K in 0 .. G.Side_N - 1 loop
            AC.Hash.Add_Char (H, ',');
            AC.Hash.Add_Int (H, G.Side (S).Met_At (K));
         end loop;
      end loop;
      for I in 1 .. G.U_N loop
         if G.U (I).Alive then
            AC.Hash.Add_Char (H, ',');
            AC.Hash.Add_Int (H, G.U (I).Id);
            AC.Hash.Add_Char (H, ',');
            AC.Hash.Add_Int (H, G.U (I).Faction);
            AC.Hash.Add_Char (H, ',');
            AC.Hash.Add_Int (H, G.U (I).Kind);
            AC.Hash.Add_Char (H, ',');
            AC.Hash.Add_Int (H, G.U (I).X);
            AC.Hash.Add_Char (H, ',');
            AC.Hash.Add_Int (H, G.U (I).Y);
            AC.Hash.Add_Char (H, ',');
            AC.Hash.Add_Int (H, G.U (I).Moves);
            if G.U (I).Home /= 0 then   --  v0.27.5
               AC.Hash.Add_Char (H, 'h');
               AC.Hash.Add_Int (H, G.U (I).Home);
            end if;
            if G.U (I).Age > 0 then   --  v0.27.8
               AC.Hash.Add_Char (H, 'a');
               AC.Hash.Add_Int (H, G.U (I).Age);
            end if;
            if G.U (I).Job /= 0 or else G.U (I).Rest /= 0 or else G.U (I).Left /= 0 then   --  v0.28.4
               AC.Hash.Add_Char (H, 'k');
               AC.Hash.Add_Int (H, G.U (I).Job);
               AC.Hash.Add_Int (H, G.U (I).Left);
               AC.Hash.Add_Int (H, G.U (I).Rest);
            end if;
            if G.U (I).Wins > 0 then   --  v0.26.4
               AC.Hash.Add_Char (H, 'v');
               AC.Hash.Add_Int (H, G.U (I).Wins);
            end if;
         end if;
      end loop;
      for I in 1 .. G.B_N loop
         AC.Hash.Add_Char (H, ',');
         AC.Hash.Add_Int (H, G.B (I).Id);
         AC.Hash.Add_Char (H, ',');
         AC.Hash.Add_Int (H, G.B (I).Faction);
         AC.Hash.Add_Char (H, ',');
         AC.Hash.Add_Int (H, G.B (I).X);
         AC.Hash.Add_Char (H, ',');
         AC.Hash.Add_Int (H, G.B (I).Y);
         AC.Hash.Add_Char (H, ',');
         AC.Hash.Add_Int (H, G.B (I).Name);
         AC.Hash.Add_Char (H, ',');
         AC.Hash.Add_Int (H, G.B (I).Size);
         AC.Hash.Add_Char (H, ',');
         AC.Hash.Add_Int (H, G.B (I).Food);
         AC.Hash.Add_Char (H, ',');
         AC.Hash.Add_Int (H, G.B (I).Prod);
         AC.Hash.Add_Char (H, ',');
         AC.Hash.Add_Int (H, G.B (I).Build);
         AC.Hash.Add_Char (H, (if G.B (I).Chosen then 'c' else 'a'));
         AC.Hash.Add_Int (H, G.B (I).Facs);
         AC.Hash.Add_Int (H, G.B (I).Raided);
         AC.Hash.Add_Int (H, G.B (I).Hits);
         AC.Hash.Add_Int (H, G.B (I).Spec);   --  v0.27.4
         AC.Hash.Add_Int (H, G.B (I).Riot_Run);
         if G.B (I).Wild_At /= 0 then   --  v0.27.7
            AC.Hash.Add_Char (H, 'w');
            AC.Hash.Add_Int (H, G.B (I).Wild_At);
         end if;
      end loop;
      declare
         NF : Natural := 0;   --  v0.25.8: improved tiles (where, through the yields below)
      begin
         for I in 0 .. G.Tiles - 1 loop
            if G.Farmed (I) then
               NF := NF + 1;
               AC.Hash.Add_Int (H, I);
            end if;
            if G.Mined (I) then   --  v0.26.0
               NF := NF + 1;
               AC.Hash.Add_Int (H, -1 - I);
            end if;
            if G.Ruin (I) then   --  v0.26.6
               NF := NF + 1;
               AC.Hash.Add_Int (H, 100_000 + I);
            end if;
            if G.Fungus (I) then   --  v0.27.1
               NF := NF + 1;
               AC.Hash.Add_Int (H, 200_000 + I);
            end if;
            if G.Blight (I) then   --  v0.27.6
               NF := NF + 1;
               AC.Hash.Add_Int (H, 300_000 + I);
            end if;
            if G.Terr (I) >= 4 then   --  v0.28.4: roads, Timber Belts and Beacon Masts
               NF := NF + 1;
               AC.Hash.Add_Int (H, 400_000 + 8 * I + G.Terr (I) / 4);
            end if;
         end loop;
         AC.Hash.Add_Int (H, NF);
      end;
      if G.Spawned /= 0 then   --  v0.27.7: the wild life (the beasts now alive, and how many have woken)
         AC.Hash.Add_Char (H, ',');
         AC.Hash.Add_Char (H, 'b');
         AC.Hash.Add_Int (H, G.Spawned);
         for I in 1 .. G.Beast_N loop
            if G.Beast (I).Alive then
               AC.Hash.Add_Char (H, ',');
               AC.Hash.Add_Int (H, G.Beast (I).X);
               AC.Hash.Add_Int (H, G.Beast (I).Y);
               AC.Hash.Add_Int (H, G.Beast (I).Level);
            end if;
         end loop;
      end if;
      if G.Ready then
         AC.Hash.Add_Char (H, ',');
         AC.Hash.Add_Char (H, 'f');
         for S in 0 .. G.Side_N - 1 loop
            AC.Hash.Add_Char (H, ',');
            AC.Hash.Add_Int (H, Fog_Count (G, S));
            for I in 0 .. G.Tiles - 1 loop
               if Fog_On (G, S, I) then
                  AC.Hash.Add_Char (H, ',');
                  AC.Hash.Add_Int (H, I);
               end if;
            end loop;
         end loop;
      end if;
      AC.Hash.Add_Char (H, ']');
      return H;
   end Hash;

end AC.Game;
