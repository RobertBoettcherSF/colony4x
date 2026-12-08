with AC.Hash;
with AC.Random;

package body AC.Map is

   use AC.Rules;
   use type U32;

   Std_Tiles : constant := 3200;  --  a standard planet, 40 * 80
   Blank     : constant Tile := (others => <>);

   type Int_Field is array (Tile_Index) of Integer;

   --  The eight neighbours on the diamond grid: N, S, E, W, NE, NW, SE, SW.
   type Dir is range 0 .. 7;
   DX : constant array (Dir) of Integer := [0, 0, 2, -2, 1, -1, 1, -1];
   DY : constant array (Dir) of Integer := [-2, 2, 0, 0, -1, -1, 1, 1];

   function X_Of (M : Map_State; I : Tile_Index) return Natural is
     (2 * (I mod (M.Width / 2)) + (I / (M.Width / 2)) mod 2);

   function Y_Of (M : Map_State; I : Tile_Index) return Natural is
     (I / (M.Width / 2));

   function Index_Of (M : Map_State; X, Y : Integer) return Integer is
      Xw : Integer;
   begin
      if M.Width = 0 or else Y < 0 or else Y >= M.Rows then
         return -1;
      end if;
      Xw := X mod M.Width;
      if (Xw + Y) mod 2 /= 0 then
         return -1;
      end if;
      return Y * (M.Width / 2) + Xw / 2;
   end Index_Of;

   procedure Clear (M : out Map_State) is
   begin
      --  Field by field: no map-sized temporary on the (wasm) stack.
      M.Width := 0;
      M.Rows := 0;
      M.Count := 0;
      M.Seed := 0;
      M.Size := 0;
      M.Ocean := 1;
      M.Erosion := 1;
      M.Life := 1;
      M.Clouds := 1;
      for J in Tile_Index loop
         M.Tiles (J) := Blank;
      end loop;
      M.Source := Source_Generated;
      for K in M.Labels'Range loop
         M.Labels (K) := (others => <>);
      end loop;
      M.Label_Count := 0;
      for K in M.Warnings'Range loop
         M.Warnings (K) := (others => <>);
      end loop;
      M.Warn_Count := 0;
      M.Warn_Dropped := 0;
   end Clear;

   procedure Add_Warning (M : in out Map_State; Code, Pos, Value : Integer) is
   begin
      if M.Warn_Count < Max_Warnings then
         M.Warn_Count := M.Warn_Count + 1;
         M.Warnings (M.Warn_Count) := (Code => Code, Pos => Pos, Value => Value);
      elsif M.Warn_Dropped < Integer'Last then
         M.Warn_Dropped := M.Warn_Dropped + 1;
      end if;
   end Add_Warning;

   function Next_To (M : Map_State; I : Tile_Index; D : Dir) return Integer
   is (Index_Of (M, X_Of (M, I) + DX (D), Y_Of (M, I) + DY (D)))
   with Pre => Valid (M) and then I < M.Count and then M.Width > 0,
        Post => Next_To'Result in -1 .. M.Count - 1;

   ------------------------------------------------------------------
   --  #WORLDBUILDER and #WORLDSIZE, with the standard numbers as the
   --  fallback when a row is missing.

   type WB_Defaults is array (0 .. 26) of Integer;
   WB_Default : constant WB_Defaults :=
     [420, 230, 10, 26, 2, 2, 5, 6, 10, 10, 12, 16, 9, 7, 6, 4, 4, 2,
      18, 8, 12, 12, 12, 30, 2, 12, 30];
   Size_Default : constant array (0 .. 4, 1 .. 2) of Integer :=
     [[22, 44], [30, 60], [38, 76], [46, 92], [60, 120]];

   --  Value K (1-based) of world-builder row Row (0-based).
   function WB (R : Rule_Set; Row : Natural; K : Positive := 1) return Integer
   with Pre => Well_Formed (R)
   is
   begin
      if Row < R.Rows (Sec_World_Builder) and then K <= 6
        and then K <= R.Cells (Sec_World_Builder, Row + 1, 1)
        and then R.Cells (Sec_World_Builder, Row + 1, 2) = 0
      then
         return R.Cells (Sec_World_Builder, Row + 1, 2 + K);
      elsif Row <= WB_Default'Last then
         return WB_Default (Row);
      else
         return 0;
      end if;
   end WB;

   --  Keep a rule number in a sane range for the generator.
   function Clamp (V, Lo, Hi : Integer) return Integer is
     (if V < Lo then Lo elsif V > Hi then Hi else V);

   ------------------------------------------------------------------

   procedure Generate
     (M      : out Map_State;
      R      : AC.Rules.Rule_Set;
      Seed   : Integer;
      Size   : Integer;
      Ocean, Erosion, Life, Clouds : Integer;
      Result : out Integer)
   is
      G     : AC.Random.Generator;
      A, B  : Integer := 0;
      N     : Tile_Count;
      H     : Int_Field := [others => 0];
      Dist  : Int_Field := [others => 0];
      Acc   : Int_Field := [others => 0];
      Queue : Int_Field := [others => 0];

      procedure Roll (Bound : Positive; V : out Natural)
      with Post => V < Bound
      is
      begin
         AC.Random.Below (G, Integer'Min (Bound, AC.Random.Max_Below), V);
      end Roll;

      function Scaled (V : Integer) return Integer is
        (V * N / Std_Tiles);

      procedure Pick_Tile (I : out Tile_Index) is
         V : Natural;
      begin
         Roll (N, V);
         I := V;
      end Pick_Tile;

      procedure Step (I : in out Tile_Index) is
         D : Natural;
         J : Integer;
      begin
         Roll (8, D);
         J := Next_To (M, I, Dir (D));
         if J >= 0 then
            I := J;
         end if;
      end Step;

      procedure Raise_At (I : Tile_Index; Centre, Ring : Integer) is
         J : Integer;
      begin
         H (I) := Clamp (H (I) + Centre, -50_000, 50_000);
         for D in Dir loop
            J := Next_To (M, I, D);
            if J >= 0 then
               H (J) := Clamp (H (J) + Ring, -50_000, 50_000);
            end if;
         end loop;
      end Raise_At;

      --  Threshold T so that about Want of the tiles in Pick have H >= T
      --  (a histogram over the height range: integer, no sorting).
      Buckets : constant := 4096;
      type Hist is array (0 .. Buckets - 1) of Natural;

      function Threshold (Want : Natural; Land_Only : Boolean;
                          Floor : Integer) return Integer is
         Lo, Hi : Integer := 0;
         First  : Boolean := True;
         Bin    : Hist := [others => 0];
         W, K, Sum : Natural;
         Take   : Boolean;
      begin
         for I in 0 .. N - 1 loop
            Take := (not Land_Only) or else H (I) >= Floor;
            if Take then
               if First then
                  Lo := H (I); Hi := H (I); First := False;
               else
                  Lo := Integer'Min (Lo, H (I));
                  Hi := Integer'Max (Hi, H (I));
               end if;
            end if;
         end loop;
         if First then
            return Floor;
         end if;
         W := (Hi - Lo) / Buckets + 1;
         for I in 0 .. N - 1 loop
            if (not Land_Only) or else H (I) >= Floor then
               K := (H (I) - Lo) / W;
               Bin (K) := Bin (K) + 1;
            end if;
         end loop;
         Sum := 0;
         for J in reverse Bin'Range loop
            Sum := Sum + Bin (J);
            if Sum >= Want then
               return Lo + J * W;
            end if;
         end loop;
         return Lo;
      end Threshold;

      Land_Sel, Budget, Cont_Size, Seeds, Islands, Majors : Integer;
      Ratio : Integer;
      V, V2 : Natural;
      I, C  : Tile_Index;
      type Centre_List is array (0 .. 5) of Tile_Index;
      Centres : Centre_List := [others => 0];
      Land_Target, Sea, T1, T2, T3, Top : Integer;
      S1, S2, S3, Land_Count : Integer;

      ------------------------------------------------------------------
      --  Landmarks and named regions (item 3b).

      procedure Add_Label (I : Tile_Index; K : Label_Kind; Nr : Natural) is
      begin
         if M.Label_Count < Max_Labels then
            M.Label_Count := M.Label_Count + 1;
            M.Labels (M.Label_Count) :=
              (X => X_Of (M, I), Y => Y_Of (M, I), Kind => K, Name_Off => Nr, Name_Len => 0);
         end if;
      end Add_Label;

      --  v0.29.5: a landmark lies where its kind belongs. The crater needs low or middle ground, the jungle lowland, uranium and
      --  dunes low ground; a seat for the first tile is the best-scoring one of the tries (see Score), and no two landmarks start
      --  closer than Label_Gap tiles (either axis; the planet wraps in x).
      Label_Gap : constant := 4;
      Basin_Floor : Integer := 0;   --  the elevation of the crater's floor, set when it is marked

      function Fits (I : Tile_Index; K : Landmark_Kind) return Boolean is
         T  : constant Tile := M.Tiles (I);
         Yy : constant Natural := Y_Of (M, I);
      begin
         if T.Landmarks /= 0 or else Yy < 2 or else Yy + 2 >= M.Rows then
            return False;
         end if;
         return (case K is
                    when Mk_Weed_Sea | Mk_Spring => T.Elev in -1999 .. -1,
                    when Mk_Hot_Rock => T.Elev in -999 .. -1,
                    when Mk_Basin => T.Elev in 0 .. 1800 and then (T.Features and F_Monolith) = 0,
                    when Mk_Thicket => T.Elev in 0 .. 1100 and then (T.Features and F_Monolith) = 0,
                    when Mk_Rich_Ore | Mk_Sand => T.Elev in 0 .. 1500 and then (T.Features and F_Monolith) = 0,
                    when others => T.Elev >= 0
                                   and then (T.Features and F_Monolith) = 0);
      end Fits;

      function Apart (I : Tile_Index) return Boolean is
         Dx, Dy : Integer;
      begin
         for L in 1 .. M.Label_Count loop
            Dx := abs (X_Of (M, I) - M.Labels (L).X);
            Dx := Integer'Min (Dx, M.Width - Dx);
            Dy := abs (Y_Of (M, I) - M.Labels (L).Y);
            if Integer'Max (Dx, Dy) < Label_Gap then
               return False;
            end if;
         end loop;
         return True;
      end Apart;

      function Scored (K : Landmark_Kind) return Boolean is
        (K in Mk_Basin | Mk_Thicket | Mk_Rich_Ore | Mk_Sand);

      --  How well the tile and its eight neighbours suit the kind (higher is better): the crater and uranium want even ground,
      --  the jungle wet low ground, dunes dry even ground.
      function Score (I : Tile_Index; K : Landmark_Kind) return Integer is
         Lo : Integer := M.Tiles (I).Elev;
         Hi : Integer := Lo;
         Wet : Integer := M.Tiles (I).Rain;
         J : Integer;
      begin
         for E in Dir loop
            J := Next_To (M, I, E);
            if J >= 0 then
               Lo := Integer'Min (Lo, M.Tiles (J).Elev);
               Hi := Integer'Max (Hi, M.Tiles (J).Elev);
               Wet := Wet + M.Tiles (J).Rain;
            end if;
         end loop;
         return (case K is
                    when Mk_Basin | Mk_Rich_Ore => -(Hi - Lo),
                    when Mk_Thicket => 100 * Wet - M.Tiles (I).Elev / 10,
                    when Mk_Sand => -100 * Wet - (Hi - Lo) / 10,
                    when others => 0);
      end Score;

      procedure Mark (I : Tile_Index; K : Landmark_Kind; First : Boolean) is
         T : Tile renames M.Tiles (I);
      begin
         T.Landmarks := T.Landmarks or U32 (2 ** K);
         T.Features := T.Features or F_Landmark;
         case K is
            when Mk_Basin =>
               --  A rocky rim at least 700 m above a flat floor (v0.29.5: above the floor, not above the slope it stood on).
               T.Rock := (if First then 0 else 2);
               if First then
                  Basin_Floor := T.Elev;
               else
                  T.Elev := Clamp (Integer'Max (T.Elev, Basin_Floor + 700), 0, 3500);
               end if;
               T.Features := T.Features and not F_Fungus;
            when Mk_Vent =>
               T.Elev := (if First then 3400 else Integer'Max (T.Elev, 2200));
               T.Rock := 2;
               T.Features := T.Features and not F_Fungus;
            when Mk_Relics =>
               if not First then
                  T.Features := (T.Features or F_Monolith)
                    and not (F_Fungus or F_Bonus_Nutrient or F_Bonus_Mineral or F_Bonus_Energy);
               end if;
            when Mk_Thicket =>
               T.Rain := 2;
               if T.Rock = 2 then
                  T.Rock := 1;
               end if;
               T.Features := T.Features and not F_Fungus;
            when Mk_Rich_Ore | Mk_Sand =>
               T.Rain := 0;
               T.Rock := 0;
               T.Features := T.Features and not F_Fungus;
            when Mk_Weed_Sea =>
               T.Features := T.Features or F_Fungus;
            when Mk_Plateau =>
               T.Elev := Integer'Max (T.Elev, 1200);
               T.Rock := 0;
            when Mk_Crest =>
               T.Elev := Integer'Max (T.Elev, 1600);
               T.Rock := 1;
            when Mk_Bones =>
               T.Elev := Integer'Max (T.Elev, 1100);
               T.Rock := 1;
            when Mk_Shaft =>
               T.Improvements := T.Improvements or U32 (2 ** Imp_Borehole);
               T.Features := T.Features and not F_Fungus;
            when Mk_Wreck | Mk_Hub =>
               T.Features := T.Features and not F_Fungus;
            when Mk_Spring | Mk_Hot_Rock | Mk_Gorge =>
               null;
         end case;
      end Mark;

      --  One landmark: a fitting start tile, then a ring (crater, volcano,
      --  ruins), a straight line (ridge, fossil ridge) or a random walk
      --  over fitting tiles.
      procedure Place (K : Landmark_Kind; Size : Positive) is
         Start : Tile_Index := 0;
         Found : Boolean := False;
         Cur   : Tile_Index;
         J     : Integer;
         Done  : Natural := 1;
         D     : Natural;
      begin
         declare
            Cand  : Tile_Index := 0;
            Best  : Integer := Integer'First;
            Room  : Boolean;
            Value : Integer;
         begin
            for Try in 1 .. 600 loop
               pragma Unreferenced (Try);
               Pick_Tile (Cand);
               if Fits (Cand, K) and then Apart (Cand) then
                  Room := True;
                  for E in Dir loop   --  room round it
                     J := Next_To (M, Cand, E);
                     if J < 0 or else not Fits (J, K) then
                        Room := False;
                     end if;
                  end loop;
                  if Room then
                     Value := (if Scored (K) then Score (Cand, K) else 0);
                     if not Found or else Value > Best then
                        Found := True;
                        Best := Value;
                        Start := Cand;
                     end if;
                  end if;
               end if;
               exit when Found and then not Scored (K);   --  the others take the first seat that fits
            end loop;
         end;
         if not Found then
            return;
         end if;
         Mark (Start, K, True);
         Add_Label (Start, K, 0);
         case K is
            when Mk_Basin | Mk_Vent | Mk_Relics =>
               for E in Dir loop
                  J := Next_To (M, Start, E);
                  if J >= 0 then
                     Mark (J, K, False);
                  end if;
               end loop;
            when Mk_Crest | Mk_Bones =>
               Roll (8, D);
               Cur := Start;
               for Step_Nr in 2 .. Size loop
                  pragma Unreferenced (Step_Nr);
                  J := Next_To (M, Cur, Dir (D));
                  exit when J < 0 or else not Fits (J, K);
                  Cur := J;
                  Mark (Cur, K, False);
               end loop;
            when others =>
               Cur := Start;
               for Try in 1 .. Size * 8 loop
                  pragma Unreferenced (Try);
                  exit when Done >= Size;
                  Roll (8, D);
                  J := Next_To (M, Cur, Dir (D));
                  if J >= 0 and then (Fits (J, K)
                                      or else (M.Tiles (J).Landmarks and U32 (2 ** K)) /= 0)
                  then
                     Cur := J;
                     if (M.Tiles (Cur).Landmarks and U32 (2 ** K)) = 0 then
                        Mark (Cur, K, False);
                        Done := Done + 1;
                        if K in Mk_Weed_Sea | Mk_Wreck and then Done mod 4 = 0 then
                           M.Tiles (Cur).Features := M.Tiles (Cur).Features or F_Pod;
                        end if;
                     end if;
                  end if;
               end loop;
         end case;
      end Place;

   begin
      Clear (M);
      M.Seed := Seed;
      Result := Map_OK;

      if Ocean not in Setting or else Erosion not in Setting
        or else Life not in Setting or else Clouds not in Setting
      then
         Result := Map_Bad_Setting;
         return;
      end if;

      --  #WORLDSIZE row Size: "A, B" -> Rows = 2 * A, Width = B.
      if Size >= 0 and then Size < R.Rows (Sec_World_Size) then
         A := R.Cells (Sec_World_Size, Size + 1, 1);
         B := R.Cells (Sec_World_Size, Size + 1, 2);
      elsif R.Rows (Sec_World_Size) = 0 and then Size in 0 .. 4 then
         A := Size_Default (Size, 1);
         B := Size_Default (Size, 2);
      else
         Result := Map_Bad_Size;
         return;
      end if;
      if A < 4 or else B < 8 or else B mod 2 /= 0
        or else 2 * A > Max_Rows or else B > Max_Width
        or else A * B > Max_Tiles
      then
         Result := Map_Bad_Size;
         return;
      end if;

      M.Width := B;
      M.Rows := 2 * A;
      M.Count := A * B;
      M.Size := Size;
      M.Ocean := Ocean;
      M.Erosion := Erosion;
      M.Life := Life;
      M.Clouds := Clouds;
      N := M.Count;
      AC.Random.Reset (G, Seed);

      --  1. A deep sea with a little noise.
      for J in 0 .. N - 1 loop
         Roll (301, V);
         H (J) := -1800 + V;
      end loop;

      --  2. Seeded land. Land base + modifier x LAND (WB 0, 1) is the
      --  seeded land of a standard world, scaled by tiles / 3200. LAND is
      --  the inverse of the ocean setting. Continent base + modifier x
      --  LAND (WB 2, 3), times the size's continent ratio (WB 25) over
      --  the standard ratio, is the size of one land seed; the seeds
      --  gather round 3 to 5 continent centres. Islands (WB 26) adds
      --  single raised tiles.
      Land_Sel := 2 - Ocean;
      Budget := Scaled (Clamp (WB (R, 0), 0, 5000) + Clamp (WB (R, 1), 0, 5000) * Land_Sel);
      Ratio := (if Size in 0 .. 5 then Clamp (WB (R, 25, Size + 1), 1, 100) else 12);
      if Ratio = 0 then
         Ratio := 12;
      end if;
      Cont_Size := Integer'Max
        (4, (Clamp (WB (R, 2), 0, 500) + Clamp (WB (R, 3), 0, 500) * Land_Sel) * Ratio / 12);
      Seeds := Clamp (Budget / Cont_Size, 1, 400);
      Islands := Clamp (Scaled (Clamp (WB (R, 26), 0, 500)) / 3, 0, 400);
      Roll (3, V);
      Majors := 3 + V;
      for K in 0 .. Majors - 1 loop
         loop
            Pick_Tile (C);
            exit when Y_Of (M, C) in M.Rows / 6 .. M.Rows - 1 - M.Rows / 6;
         end loop;
         Centres (K) := C;
      end loop;
      for S in 1 .. Seeds loop
         pragma Unreferenced (S);
         Roll (Majors, V);
         I := Centres (V);
         Roll (Integer'Max (1, Cont_Size), V2);   --  drift from the centre
         for D in 1 .. V2 / 2 + 1 loop
            pragma Unreferenced (D);
            Step (I);
         end loop;
         for K in 1 .. Cont_Size loop
            pragma Unreferenced (K);
            Raise_At (I, 350, 120);
            Step (I);
         end loop;
      end loop;
      for K in 1 .. Islands loop
         pragma Unreferenced (K);
         Pick_Tile (I);
         Raise_At (I, 2500, 300);
      end loop;

      --  3. Roughness, then two smoothing passes.
      for J in 0 .. N - 1 loop
         Roll (401, V);
         H (J) := Clamp (H (J) + V - 200, -50_000, 50_000);
      end loop;
      for Pass in 1 .. 2 loop
         pragma Unreferenced (Pass);
         for J in 0 .. N - 1 loop
            declare
               Sum : Integer := 2 * H (J);
               Cnt : Integer := 2;
               K   : Integer;
            begin
               for D in Dir loop
                  K := Next_To (M, J, D);
                  if K >= 0 then
                     Sum := Sum + H (K);
                     Cnt := Cnt + 1;
                  end if;
               end loop;
               Acc (J) := Sum / Cnt;
            end;
         end loop;
         H := Acc;
      end loop;
      Acc := [others => 0];

      --  4. Sea level: land is twice the seeded land (so the three ocean
      --  settings give about 76 %, 60 % and 44 % ocean on a standard
      --  world, inside AC's 70-90 / 50-70 / 30-50 % bands).
      Land_Target := Clamp (2 * Budget, N / 20, N * 9 / 10);
      Sea := Threshold (Land_Target, False, 0);

      --  Heights of land: shares of the land at 1000 m and up use Plains
      --  and Hills (WB 20, 22); 2000 m and up use Hills base and modifier
      --  x erosion setting (WB 4, 5); 3000 m uses Peaks (WB 23).
      S1 := Clamp (25 + WB (R, 22) - WB (R, 20) / 3, 5, 80);
      S2 := Clamp (5 + WB (R, 4) + WB (R, 5) * Erosion + WB (R, 22) / 2, 2, S1);
      S3 := Clamp (WB (R, 23) / 5 + Erosion, 1, S2);
      Land_Count := 0;
      for J in 0 .. N - 1 loop
         if H (J) >= Sea then
            Land_Count := Land_Count + 1;
         end if;
      end loop;
      T1 := Threshold (Land_Count * S1 / 100, True, Sea);
      T2 := Threshold (Land_Count * S2 / 100, True, Sea);
      T3 := Threshold (Land_Count * S3 / 100, True, Sea);
      T1 := Integer'Max (T1, Sea + 1);
      T2 := Integer'Max (T2, T1 + 1);
      T3 := Integer'Max (T3, T2 + 1);
      Top := T3 + 1;
      for J in 0 .. N - 1 loop
         Top := Integer'Max (Top, H (J));
      end loop;
      for J in 0 .. N - 1 loop
         declare
            E : Integer;
         begin
            if H (J) < Sea then
               E := -1500;
            elsif H (J) < T1 then
               E := (H (J) - Sea) * 999 / (T1 - Sea);
            elsif H (J) < T2 then
               E := 1000 + (H (J) - T1) * 999 / (T2 - T1);
            elsif H (J) < T3 then
               E := 2000 + (H (J) - T2) * 999 / (T3 - T2);
            else
               E := 3000 + (H (J) - T3) * 500 / (Top - T3 + 1);
            end if;
            M.Tiles (J).Elev := Clamp (E, -3000, 3500);
         end;
      end loop;

      --  5. Ocean depth by distance from land: Shelf and Beach (WB 19,
      --  21) set the shelf width, Deep water (WB 18) how far out the
      --  trenches start.
      declare
         Head, Tail : Natural := 0;
         K : Integer;
         Shelf_W : constant Integer := Clamp ((WB (R, 19) + WB (R, 21)) / 10, 1, 6);
         Deep_At : constant Integer := Shelf_W + 1 + Clamp (WB (R, 18) / 3, 1, 20);
      begin
         for J in 0 .. N - 1 loop
            if M.Tiles (J).Elev >= 0 then
               Dist (J) := 0;
               Queue (Tail) := J;
               Tail := Tail + 1;
            else
               Dist (J) := Integer'Last;
            end if;
         end loop;
         while Head < Tail loop
            for D in Dir loop
               K := Next_To (M, Queue (Head), D);
               if K >= 0 and then Dist (K) = Integer'Last and then Tail < N then
                  Dist (K) := Dist (Queue (Head)) + 1;
                  Queue (Tail) := K;
                  Tail := Tail + 1;
               end if;
            end loop;
            Head := Head + 1;
         end loop;
         for J in 0 .. N - 1 loop
            if M.Tiles (J).Elev < 0 then
               Roll (300, V);
               if Dist (J) <= Shelf_W then
                  M.Tiles (J).Elev := Clamp (-150 - Dist (J) * 250 - V, -999, -1);
               elsif Dist (J) < Deep_At then
                  M.Tiles (J).Elev := -1000 - Clamp ((Dist (J) - Shelf_W) * 120, 0, 600) - V;
               else
                  M.Tiles (J).Elev := Clamp (-2000 - (Dist (J) - Deep_At) * 150 - V, -3000, -2000);
               end if;
            end if;
         end loop;
      end;

      --  6. Rainfall. Each row carries a cloud mass eastwards (twice
      --  round, the first pass only to settle it): it gathers over sea
      --  and rains on land; hills and peaks trap Cloudmass hills / peaks
      --  (WB 16, 15). Rainfall coefficient (WB 17) adds latitude belts:
      --  wet at the equator and in the temperate bands.
      declare
         Half  : constant Positive := M.Width / 2;
         Cloud, Cmax, Trap, Drop, Lat, Belt, K : Integer;
         Lv : Level;
      begin
         Cmax := 5 + 2 * Clouds;
         for Y in 0 .. M.Rows - 1 loop
            Cloud := 2 + Clouds;
            for Pass in 1 .. 2 loop
               for Col in 0 .. Half - 1 loop
                  K := Y * Half + Col;
                  Lv := Level_Of (M.Tiles (K).Elev);
                  if Lv < 0 then
                     Cloud := Integer'Min (Cloud + 2, Cmax);
                  else
                     Trap := 1 + (if Lv >= Level_2000 then Clamp (WB (R, 15), 0, 20)
                                  elsif Lv = Level_1000 then Clamp (WB (R, 16), 0, 20)
                                  else 0);
                     Drop := Integer'Min (Cloud, Trap);
                     if Pass = 2 then
                        Acc (K) := Acc (K) + Drop;
                     end if;
                     Cloud := Cloud - Drop;
                  end if;
               end loop;
            end loop;
            Lat := abs (2 * Y - (M.Rows - 1)) * 100 / Integer'Max (1, M.Rows - 1);
            Belt := (if Lat < 15 then 2 elsif Lat < 35 then -1
                     elsif Lat < 65 then 1 else 0) * Clamp (WB (R, 17), 0, 5);
            for Col in 0 .. Half - 1 loop
               K := Y * Half + Col;
               if M.Tiles (K).Elev >= 0 then
                  Roll (2, V);
                  Acc (K) := Acc (K) + Belt + V;
                  M.Tiles (K).Rain := (if Acc (K) <= 0 then 0 elsif Acc (K) <= 2 then 1 else 2);
               else
                  M.Tiles (K).Rain := 1;
               end if;
            end loop;
         end loop;
      end;

      --  7. Rockiness from slope and height; strong erosion (setting 0)
      --  smooths, weak erosion (2) roughens.
      for J in 0 .. N - 1 loop
         if M.Tiles (J).Elev >= 0 then
            declare
               Slope, Score, K, E : Integer := 0;
            begin
               for D in Dir loop
                  K := Next_To (M, J, D);
                  if K >= 0 then
                     E := Integer'Max (0, M.Tiles (K).Elev);
                     Slope := Integer'Max (Slope, abs (M.Tiles (J).Elev - E));
                  end if;
               end loop;
               Roll (400, V);
               Score := Slope / 2 + Level_Of (M.Tiles (J).Elev) * 150 + V + Erosion * 100 - 100;
               M.Tiles (J).Rock := (if Score >= 820 then 2 elsif Score >= 420 then 1 else 0);
            end;
         end if;
      end loop;

      --  8. Rivers: Rivers base + rain modifier x cloud setting (WB 8,
      --  9), scaled. Each starts on high, wet land and runs downhill to
      --  the sea, a river it joins, or a hollow.
      declare
         Rivers : constant Integer :=
           Clamp (Scaled (2 * Clamp (WB (R, 8), 0, 200) + Clamp (WB (R, 9), 0, 200) * Clouds), 0, 500);
         Cur, Best, K : Integer;
      begin
         for Rv in 1 .. Rivers loop
            pragma Unreferenced (Rv);
            for Try in 1 .. 30 loop
               pragma Unreferenced (Try);
               Pick_Tile (I);
               exit when M.Tiles (I).Elev >= 500 and then M.Tiles (I).Rain >= 1
                 and then (M.Tiles (I).Features and F_River) = 0;
            end loop;
            if M.Tiles (I).Elev >= 500 and then (M.Tiles (I).Features and F_River) = 0 then
               Cur := I;
               for Len in 1 .. 128 loop
                  pragma Unreferenced (Len);
                  M.Tiles (Cur).Features := M.Tiles (Cur).Features or F_River;
                  Best := -1;
                  for D in Dir loop
                     K := Next_To (M, Cur, D);
                     if K >= 0 and then (Best < 0 or else M.Tiles (K).Elev < M.Tiles (Best).Elev) then
                        Best := K;
                     end if;
                  end loop;
                  exit when Best < 0 or else M.Tiles (Best).Elev >= M.Tiles (Cur).Elev
                    or else M.Tiles (Best).Elev < 0;
                  exit when (M.Tiles (Best).Features and F_River) /= 0;
                  Cur := Best;
               end loop;
            end if;
         end loop;
      end;

      --  9. Fungus patches on land and sea: Fungus (WB 24) x native life
      --  setting, scaled (twice the patches of our first reading, which
      --  left too little fungus). Arid land takes fungus less often.
      declare
         Patches : constant Integer :=
           Clamp (Scaled ((12 + 12 * Life) * Clamp (WB (R, 24), 0, 10)), 0, 2000);
         Len : Natural;
      begin
         for P in 1 .. Patches loop
            pragma Unreferenced (P);
            Pick_Tile (I);
            Roll (12 + 8 * Life, Len);
            for K in 0 .. 8 + Len loop
               pragma Unreferenced (K);
               Roll (2, V);
               if M.Tiles (I).Elev < 0 or else M.Tiles (I).Rain > 0 or else V = 0 then
                  M.Tiles (I).Features := M.Tiles (I).Features or F_Fungus;
               end if;
               Step (I);
            end loop;
         end loop;
      end;

      --  10. Monoliths: one per 320 tiles, on clear land, at least six
      --  half-columns or rows from each other.
      declare
         Want : constant Integer := Clamp (N / 320, 1, 64);
         type Spots is array (1 .. 64) of Tile_Index;
         Placed : Spots := [others => 0];
         Got : Natural := 0;
         Ok  : Boolean;
         Dx  : Integer;
      begin
         for Try in 1 .. Want * 40 loop
            pragma Unreferenced (Try);
            exit when Got >= Want;
            Pick_Tile (I);
            Ok := M.Tiles (I).Elev >= 0 and then M.Tiles (I).Rock < 2
              and then (M.Tiles (I).Features and (F_Fungus or F_River)) = 0;
            for P in 1 .. Got loop
               exit when not Ok;
               Dx := abs (X_Of (M, I) - X_Of (M, Placed (P)));
               Dx := Integer'Min (Dx, M.Width - Dx);
               if Dx < 6 and then abs (Y_Of (M, I) - Y_Of (M, Placed (P))) < 6 then
                  Ok := False;
               end if;
            end loop;
            if Ok then
               Got := Got + 1;
               Placed (Got) := I;
               M.Tiles (I).Features := M.Tiles (I).Features or F_Monolith;
            end if;
         end loop;
      end;

      --  11. Bonus squares: one per 40 tiles, on land without fungus or a
      --  monolith. Rocky land favours minerals, rainy land nutrients.
      for K in 1 .. N / 40 loop
         pragma Unreferenced (K);
         Pick_Tile (I);
         if M.Tiles (I).Elev >= 0
           and then (M.Tiles (I).Features and (F_Fungus or F_Monolith)) = 0
         then
            Roll (3, V);
            if M.Tiles (I).Rock = 2 and then V > 0 then
               V := 1;
            elsif M.Tiles (I).Rain = 2 and then V > 0 then
               V := 0;
            end if;
            M.Tiles (I).Features := M.Tiles (I).Features
              or (case V is when 0 => F_Bonus_Nutrient, when 1 => F_Bonus_Mineral,
                            when others => F_Bonus_Energy);
         end if;
      end loop;

      --  12. Landmarks, the AC way: one of each kind the AC generator
      --  places (the canyon only comes from map files), in a fixed order
      --  so the same seed gives the same places. A random map names only its
      --  landmarks (AC labels no seas or regions there).
      Place (Mk_Vent, 9);
      Place (Mk_Basin, 9);
      Place (Mk_Relics, 9);
      Place (Mk_Thicket, 24);
      Place (Mk_Rich_Ore, 16);
      Place (Mk_Sand, 20);
      Place (Mk_Plateau, 9);
      Place (Mk_Crest, 10);
      Place (Mk_Bones, 8);
      Place (Mk_Shaft, 3);
      Place (Mk_Hub, 4);
      Place (Mk_Wreck, 4);
      Place (Mk_Weed_Sea, 30);
      Place (Mk_Spring, 16);
      Place (Mk_Hot_Rock, 12);
   end Generate;

   ------------------------------------------------------------------

   function Resource (R : Rule_Set; Row : Natural; K : Yield_Kind;
                      Default : Natural) return Natural
   with Pre => Well_Formed (R)
   is
      V : Integer;
   begin
      if Row < R.Rows (Sec_Resources) then
         V := R.Cells (Sec_Resources, Row + 1, K + 1);
         return (if V in 0 .. 9 then V else 0);
      end if;
      return Default;
   end Resource;

   --  #RESOURCEINFO rows: 0 ocean, 2 bonus, 7 monolith (AC file order).
   --  Land: nutrients by rainfall (rocky land none), minerals 1 on
   --  rolling or rocky land, energy 1 on a river. Fungus yields nothing
   --  before the fungus techs. Until the "allow 3" techs (#RULES), a
   --  square gives at most 2 of each.
   function Yield (M : Map_State; R : Rule_Set; I : Tile_Index;
                   K : Yield_Kind; Cleared : Boolean := False) return Natural
   is
      T : constant Tile :=
        (if Cleared then (M.Tiles (I) with delta Features => M.Tiles (I).Features and not F_Fungus) else M.Tiles (I));
      V : Natural := 0;
      Bonus : constant U32 :=
        (case K is when 0 => F_Bonus_Nutrient, when 1 => F_Bonus_Mineral,
                   when others => F_Bonus_Energy);
   begin
      if (T.Features and F_Monolith) /= 0 then
         return Resource (R, 7, K, 2);
      elsif (T.Features and F_Fungus) /= 0 then
         return 0;
      elsif T.Elev < 0 then
         V := Resource (R, 0, K, (if K = 0 then 1 else 0));
      else
         case K is
            when 0 => V := (if T.Rock = 2 then 0 else T.Rain);
            when 1 => V := (if T.Rock > 0 then 1 else 0);
            when 2 => V := (if (T.Features and F_River) /= 0 then 1 else 0);
         end case;
      end if;
      if (T.Features and Bonus) /= 0 then
         V := V + Resource (R, 2, K, 2);
      end if;
      V := Natural'Min (V, 2);
      --  Landmark bonuses come on top of the limit of 2 (our reading).
      declare
         function Has (L : Landmark_Kind) return Boolean is
           ((T.Landmarks and U32 (2 ** L)) /= 0);
      begin
         case K is
            when 0 =>
               V := V + Boolean'Pos (Has (Mk_Thicket))
                      + Boolean'Pos (Has (Mk_Spring) and then T.Elev < 0);
            when 1 =>
               V := V + Boolean'Pos (Has (Mk_Basin)) + Boolean'Pos (Has (Mk_Vent))
                      + Boolean'Pos (Has (Mk_Gorge)) + Boolean'Pos (Has (Mk_Bones));
            when 2 =>
               V := V + Boolean'Pos (Has (Mk_Vent)) + Boolean'Pos (Has (Mk_Rich_Ore))
                      + Boolean'Pos (Has (Mk_Hot_Rock)) + Boolean'Pos (Has (Mk_Crest));
         end case;
      end;
      return V;
   end Yield;

   function Count_Of (M : Map_State; C : Count_Class) return Tile_Count is
      N : Tile_Count := 0;
      Lv : Level;
      Land : Boolean;
      Hit : Boolean;
   begin
      for I in 0 .. M.Count - 1 loop
         declare
            T : constant Tile := M.Tiles (I);
         begin
            Lv := Level_Of (T.Elev);
            Land := Lv >= 0;
            Hit :=
              (case C is
                  when C_Trench => Lv = Level_Trench,
                  when C_Ocean  => Lv = Level_Ocean,
                  when C_Shelf  => Lv = Level_Shelf,
                  when C_Low    => Lv = Level_Low,
                  when C_1000   => Lv = Level_1000,
                  when C_2000   => Lv = Level_2000,
                  when C_3000   => Lv = Level_3000,
                  when C_Arid   => Land and then T.Rain = 0,
                  when C_Moist  => Land and then T.Rain = 1,
                  when C_Rainy  => Land and then T.Rain = 2,
                  when C_Flat   => Land and then T.Rock = 0,
                  when C_Rolling => Land and then T.Rock = 1,
                  when C_Rocky  => Land and then T.Rock = 2,
                  when C_River  => (T.Features and F_River) /= 0,
                  when C_Fungus_Land => Land and then (T.Features and F_Fungus) /= 0,
                  when C_Fungus_Sea  => not Land and then (T.Features and F_Fungus) /= 0,
                  when C_Monolith    => (T.Features and F_Monolith) /= 0,
                  when C_Bonus_Nutrient => (T.Features and F_Bonus_Nutrient) /= 0,
                  when C_Bonus_Mineral  => (T.Features and F_Bonus_Mineral) /= 0,
                  when C_Bonus_Energy   => (T.Features and F_Bonus_Energy) /= 0,
                  when C_Pod      => (T.Features and F_Pod) /= 0,
                  when C_Forest   => (T.Features and F_Forest) /= 0,
                  when C_Landmark => T.Landmarks /= 0);
            if Hit then
               N := N + 1;
            end if;
         end;
      end loop;
      return N;
   end Count_Of;

   procedure Drop_Pods (M : in out Map_State; Removed : out Natural) is
   begin
      Removed := 0;
      if M.Source /= Source_Generated then
         return;
      end if;
      for I in 0 .. M.Count - 1 loop
         if (M.Tiles (I).Features and F_Pod) /= 0 then
            M.Tiles (I).Features := M.Tiles (I).Features and not U32 (F_Pod);
            if Removed < Natural'Last then
               Removed := Removed + 1;
            end if;
         end if;
         pragma Loop_Invariant (Valid (M) and then M.Count = M.Count'Loop_Entry);
      end loop;
   end Drop_Pods;

   function Hash (M : Map_State) return U32 is
      H : U32 := AC.Hash.Offset_Basis;
   begin
      AC.Hash.Add_Int (H, M.Width);
      AC.Hash.Add_Int (H, M.Rows);
      AC.Hash.Add_Int (H, M.Seed);
      AC.Hash.Add_Int (H, M.Size);
      for I in 0 .. M.Count - 1 loop
         AC.Hash.Add_Int (H, M.Tiles (I).Elev);
         AC.Hash.Add_Int (H, M.Tiles (I).Rain);
         AC.Hash.Add_Int (H, M.Tiles (I).Rock);
         AC.Hash.Add_U32 (H, M.Tiles (I).Features);
         AC.Hash.Add_U32 (H, M.Tiles (I).Improvements);
         AC.Hash.Add_U32 (H, M.Tiles (I).Landmarks);
      end loop;
      AC.Hash.Add_Int (H, M.Source);
      for K in 1 .. M.Label_Count loop
         AC.Hash.Add_Int (H, M.Labels (K).X);
         AC.Hash.Add_Int (H, M.Labels (K).Y);
         AC.Hash.Add_Int (H, M.Labels (K).Kind);
         AC.Hash.Add_Int (H, M.Labels (K).Name_Off);
         AC.Hash.Add_Int (H, M.Labels (K).Name_Len);
      end loop;
      return H;
   end Hash;

end AC.Map;
