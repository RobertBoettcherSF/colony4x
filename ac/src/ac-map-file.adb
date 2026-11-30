package body AC.Map.File is

   use type U32;
   use type U8;

   Magic : constant array (0 .. 10) of U8 :=
     [84, 69, 82, 82, 65, 78, 77, 65, 80, 0, 26];   --  "TERRANMAP", 0, 26

   --  Item bits of a map-file tile (see docs/MP-FORMAT.md).
   B_Road     : constant U32 := 16#4#;
   B_Magtube  : constant U32 := 16#8#;
   B_Mine     : constant U32 := 16#10#;
   B_Fungus   : constant U32 := 16#20#;
   B_Solar    : constant U32 := 16#40#;
   B_River    : constant U32 := 16#80#;
   B_Bonus    : constant U32 := 16#400#;
   B_Bunker   : constant U32 := 16#800#;
   B_Monolith : constant U32 := 16#2000#;
   B_Farm     : constant U32 := 16#8000#;
   B_Energy   : constant U32 := 16#1_0000#;
   B_Mineral  : constant U32 := 16#2_0000#;
   B_Airbase  : constant U32 := 16#4_0000#;
   B_Enricher : constant U32 := 16#8_0000#;
   B_Forest   : constant U32 := 16#20_0000#;
   B_Condense : constant U32 := 16#40_0000#;
   B_Mirror   : constant U32 := 16#80_0000#;
   B_Borehole : constant U32 := 16#100_0000#;
   B_Pod      : constant U32 := 16#1000_0000#;
   B_Sensor   : constant U32 := 16#8000_0000#;

   --  File bit -> #TERRAIN row (improvement bit).
   type Imp_Pair is record Bit : U32; Row : Natural; end record;
   Imps : constant array (1 .. 13) of Imp_Pair :=
     [(B_Farm, 0), (B_Enricher, 1), (B_Mine, 2), (B_Solar, 3), (B_Forest, 4),
      (B_Road, 5), (B_Magtube, 6), (B_Bunker, 7), (B_Airbase, 8), (B_Sensor, 9),
      (B_Condense, 12), (B_Mirror, 13), (B_Borehole, Imp_Borehole)];

   procedure Read
     (Data   : AC.Rules.Byte_Array;
      Len    : Natural;
      M      : out Map_State;
      Result : out Integer)
   is
      function B (P : Natural) return Natural is
        (if P < Len then Natural (Data (P)) else 0);

      --  Little-endian signed 32-bit integer at P (0 past the end).
      function I32 (P : Natural) return Integer is
         V : U32 := 0;
      begin
         if P > Len or else Len - P < 4 then
            return 0;
         end if;
         for K in reverse 0 .. 3 loop
            V := V * 256 + U32 (Data (P + K));
         end loop;
         if V >= 16#8000_0000# then
            return -Integer (16#FFFF_FFFF# - V) - 1;
         end if;
         return Integer (V);
      end I32;

      function U32_At (P : Natural) return U32 is
        (if P <= Len and then Len - P >= 4
         then U32 (Data (P)) + U32 (Data (P + 1)) * 256
              + U32 (Data (P + 2)) * 65_536 + U32 (Data (P + 3)) * 16_777_216
         else 0);

      W, H, Area, Labels, Abs_Area, Tiles_End : Integer;
   begin
      Clear (M);
      Result := Map_Bad_File;

      if Len < Header_Size then
         return;
      end if;
      for K in Magic'Range loop
         if Data (K) /= Magic (K) then
            return;
         end if;
      end loop;
      W := I32 (15);
      H := I32 (19);
      Area := I32 (35);
      Abs_Area := I32 (2619);
      if W < 8 or else W > Max_Width or else W mod 2 /= 0
        or else H < 4 or else H > Max_Rows
        or else W * H / 2 > Max_Tiles or else Area /= W * H / 2
        or else Abs_Area < 0 or else Abs_Area > Max_Tiles
      then
         return;
      end if;
      Tiles_End := Header_Size + Area * Tile_Bytes;
      if Len < Tiles_End + Abs_Area then
         return;
      end if;

      M.Width := W;
      M.Rows := H;
      M.Count := Area;
      M.Seed := I32 (23);
      M.Size := 0;
      M.Source := Source_File;
      Result := Map_OK;
      if Len > Tiles_End + Abs_Area then
         Add_Warning (M, W_Trailing, Tiles_End + Abs_Area, Len - Tiles_End - Abs_Area);
      end if;

      --  Tiles.
      for I in 0 .. Area - 1 loop
         declare
            P     : constant Natural := Header_Size + I * Tile_Bytes;
            Clim  : constant Natural := B (P);
            Cont  : constant Natural := B (P + 1);
            Alt   : Natural := Clim / 32;
            Rain  : Natural := (Clim / 8) mod 4;
            Rock  : Natural := B (P + 5) / 64;
            Items : constant U32 := U32_At (P + 8);
            Marks : constant U32 := U32_At (P + 12) mod 65_536;
            T     : Tile renames M.Tiles (I);
            Lo, Hi, E : Integer;
         begin
            if Alt > 6 then
               Add_Warning (M, W_Altitude, I, Alt);
               Alt := 6;
            end if;
            if Rain = 3 then
               Add_Warning (M, W_Rainfall, I, Rain);
               Rain := 1;
            end if;
            if Rock = 3 then
               Add_Warning (M, W_Rockiness, I, Rock);
               Rock := 2;
            end if;
            --  Altitude level 0..6 = trench, ocean, shelf, sea level,
            --  1000 m, 2000 m, 3000 m; the contour byte gives the detail,
            --  50 m a step with 60 at sea level, kept inside the level.
            Lo := (Alt - 3) * 1000 + (if Alt in 1 .. 2 then 1 else 0);
            Hi := (if Alt = 6 then 3500 elsif Alt = 2 then -1 else Lo + 999);
            if Alt = 0 then
               Lo := -3000;
            end if;
            E := (Cont - 60) * 50;
            T.Elev := (if E < Lo then Lo elsif E > Hi then Hi else E);
            T.Rain := Rain;
            T.Rock := Rock;
            T.Region := B (P + 3);
            T.Landmarks := Marks;
            if (Items and B_River) /= 0 then T.Features := T.Features or F_River; end if;
            if (Items and B_Fungus) /= 0 then T.Features := T.Features or F_Fungus; end if;
            if (Items and B_Monolith) /= 0 then T.Features := T.Features or F_Monolith; end if;
            if (Items and B_Pod) /= 0 then T.Features := T.Features or F_Pod; end if;
            if (Items and B_Forest) /= 0 then T.Features := T.Features or F_Forest; end if;
            if Marks /= 0 then T.Features := T.Features or F_Landmark; end if;
            if (Items and B_Bonus) /= 0 then
               --  The type bits: energy before minerals; a bonus square
               --  with neither is a nutrient one (the nutrient bit only
               --  says "type given by the bits").
               T.Features := T.Features
                 or (if (Items and B_Energy) /= 0 then F_Bonus_Energy
                     elsif (Items and B_Mineral) /= 0 then F_Bonus_Mineral
                     else F_Bonus_Nutrient);
            end if;
            for Pr of Imps loop
               if (Items and Pr.Bit) /= 0 then
                  T.Improvements := T.Improvements or U32 (2 ** Pr.Row);
               end if;
            end loop;
         end;
      end loop;

      --  Named places: a count, then 64 slots of x, y and a 32-byte name.
      --  A slot at x = -1 is an empty one.
      Labels := I32 (47);
      if Labels < 0 or else Labels > Max_Labels then
         Add_Warning (M, W_Label_Count, 47, Labels);
         Labels := (if Labels < 0 then 0 else Max_Labels);
      end if;
      for K in 0 .. Labels - 1 loop
         declare
            P  : constant Natural := 51 + 40 * K;
            X  : constant Integer := I32 (P);
            Y  : constant Integer := I32 (P + 4);
            NL : Natural := 0;
            Ix : Integer;
            Kd : Label_Kind;
         begin
            if X = -1 then
               null;   --  empty slot
            elsif X < 0 or else Y < 0 or else X >= W or else Y >= H
              or else (X + Y) mod 2 /= 0
            then
               Add_Warning (M, W_Label_Off, P, X);
            else
               while NL < 32 and then B (P + 8 + NL) /= 0 loop
                  if B (P + 8 + NL) < 32 or else B (P + 8 + NL) = 127 then
                     Add_Warning (M, W_Label_Name, P + 8 + NL, B (P + 8 + NL));
                     exit;
                  end if;
                  NL := NL + 1;
               end loop;
               Ix := Index_Of (M, X, Y);
               Kd := (if Ix >= 0 and then M.Tiles (Ix).Elev >= 0 then Kind_Land else Kind_Sea);
               if Ix >= 0 then
                  --  A landmark if the tile carries one: the lowest kind.
                  for L in reverse Landmark_Kind loop
                     if (M.Tiles (Ix).Landmarks and U32 (2 ** L)) /= 0 then
                        Kd := L;
                     end if;
                  end loop;
               end if;
               if M.Label_Count < Max_Labels then
                  M.Label_Count := M.Label_Count + 1;
                  M.Labels (M.Label_Count) :=
                    (X => X, Y => Y, Kind => Kd, Name_Off => P + 8, Name_Len => NL);
               end if;
            end if;
         end;
      end loop;
   end Read;

end AC.Map.File;
