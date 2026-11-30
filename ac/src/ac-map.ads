--  The planet map (item 3) and its generator.
--
--  Geometry follows the SMAC map layout: rows Y = 0 .. Rows - 1 and
--  half-columns X = 0 .. Width - 1, with a tile wherever X + Y is even.
--  X wraps east-west; Y does not. A #WORLDSIZE row "A, B" gives
--  Rows = 2 * A and Width = B, so A * B tiles (a standard planet has
--  40 * 80 = 3200). Tiles are stored row by row, Width / 2 per row.
--
--  The generator is our own, integer-only and seeded by AC.Random: the
--  same rules, seed, size and settings always give the same map. It is
--  driven by the #WORLDBUILDER numbers; how each number is used is
--  written next to it in the body. GLSMAC and public descriptions of the
--  file formats were read for ideas only; no code was copied.

with AC.Rules;

package AC.Map with Pure is

   Max_Tiles : constant := 16_384;
   Max_Width : constant := 256;
   Max_Rows  : constant := 256;
   subtype Tile_Count is Natural range 0 .. Max_Tiles;
   subtype Tile_Index is Natural range 0 .. Max_Tiles - 1;

   --  Elevation in metres. Levels as in SMAC: three ocean depths and
   --  four land heights.
   subtype Elevation is Integer range -3000 .. 3500;
   Level_Trench : constant := -3;  --  -3000 .. -2000
   Level_Ocean  : constant := -2;  --  -1999 .. -1000
   Level_Shelf  : constant := -1;  --   -999 ..    -1
   Level_Low    : constant := 0;   --      0 ..   999
   Level_1000   : constant := 1;
   Level_2000   : constant := 2;
   Level_3000   : constant := 3;   --   3000 ..  3500
   subtype Level is Integer range Level_Trench .. Level_3000;

   subtype Rain_Level is Natural range 0 .. 2;   --  arid, moist, rainy
   subtype Rock_Level is Natural range 0 .. 2;   --  flat, rolling, rocky

   --  Feature bits.
   F_River          : constant := 1;
   F_Fungus         : constant := 2;
   F_Monolith       : constant := 4;
   F_Bonus_Nutrient : constant := 8;
   F_Bonus_Mineral  : constant := 16;
   F_Bonus_Energy   : constant := 32;
   F_Forest         : constant := 64;    --  reserved, not generated yet
   F_Pod            : constant := 128;   --  reserved (supply pods)
   F_Landmark       : constant := 256;   --  reserved (AC landmarks)

   --  One tile. Improvements has one bit per #TERRAIN row (bit 0 = row
   --  0, ...); nothing sets it yet. Under and Owner are reserved for the
   --  underground layer and territory.
   type Tile is record
      Elev         : Elevation := -1500;
      Rain         : Rain_Level := 0;
      Rock         : Rock_Level := 0;
      Features     : U32 := 0;
      Improvements : U32 := 0;
      Under        : Integer range -1 .. 255 := 0;
      Owner        : Integer range -1 .. 31 := -1;
   end record;
   type Tile_Array is array (Tile_Index) of Tile;

   subtype Setting is Natural range 0 .. 2;

   type Map_State is record
      Width   : Natural range 0 .. Max_Width := 0;
      Rows    : Natural range 0 .. Max_Rows := 0;
      Count   : Tile_Count := 0;
      Seed    : Integer := 0;
      Size    : Natural := 0;
      Ocean   : Setting := 1;  --  0: 30-50 %, 1: 50-70 %, 2: 70-90 % ocean
      Erosion : Setting := 1;  --  0: strong (flatter), 2: weak (rougher)
      Life    : Setting := 1;  --  native life: 0 rare .. 2 abundant
      Clouds  : Setting := 1;  --  cloud cover: 0 sparse .. 2 dense
      Tiles   : Tile_Array := [others => <>];
   end record;

   function Valid (M : Map_State) return Boolean is
     (M.Width mod 2 = 0 and then M.Count = M.Width / 2 * M.Rows);

   --  Results of Generate.
   Map_OK          : constant := 0;
   Map_Bad_Size    : constant := 1;  --  no such #WORLDSIZE row, or too big
   Map_Bad_Setting : constant := 2;

   procedure Generate
     (M      : out Map_State;
      R      : AC.Rules.Rule_Set;
      Seed   : Integer;
      Size   : Integer;
      Ocean, Erosion, Life, Clouds : Integer;
      Result : out Integer)
   with Pre  => AC.Rules.Well_Formed (R),
        Post => Valid (M)
                and then (if Result = Map_OK then M.Count > 0 else M.Count = 0);

   function Level_Of (E : Elevation) return Level is
     (if E < -1999 then Level_Trench elsif E < -999 then Level_Ocean
      elsif E < 0 then Level_Shelf elsif E < 1000 then Level_Low
      elsif E < 2000 then Level_1000 elsif E < 3000 then Level_2000
      else Level_3000);

   function Is_Land (T : Tile) return Boolean is (T.Elev >= 0);

   --  Coordinates of a stored tile, and the reverse (-1 if no tile).
   function X_Of (M : Map_State; I : Tile_Index) return Natural
   with Pre => Valid (M) and then I < M.Count and then M.Width > 0;
   function Y_Of (M : Map_State; I : Tile_Index) return Natural
   with Pre => Valid (M) and then I < M.Count and then M.Width > 0;
   function Index_Of (M : Map_State; X, Y : Integer) return Integer
   with Pre  => Valid (M),
        Post => Index_Of'Result in -1 .. M.Count - 1;

   --  Yields of a tile before any improvement: 0 nutrients, 1 minerals,
   --  2 energy. Uses #RESOURCEINFO for ocean, bonus and monolith squares.
   subtype Yield_Kind is Natural range 0 .. 2;
   function Yield (M : Map_State; R : AC.Rules.Rule_Set; I : Tile_Index;
                   K : Yield_Kind) return Natural
   with Pre  => Valid (M) and then I < M.Count and then AC.Rules.Well_Formed (R),
        Post => Yield'Result <= 99;

   --  Tile counts per terrain class, for the report and the tests.
   C_Trench : constant := 0;   C_Ocean   : constant := 1;
   C_Shelf  : constant := 2;   C_Low     : constant := 3;
   C_1000   : constant := 4;   C_2000    : constant := 5;
   C_3000   : constant := 6;   C_Arid    : constant := 7;
   C_Moist  : constant := 8;   C_Rainy   : constant := 9;
   C_Flat   : constant := 10;  C_Rolling : constant := 11;
   C_Rocky  : constant := 12;  C_River   : constant := 13;
   C_Fungus_Land : constant := 14;  C_Fungus_Sea : constant := 15;
   C_Monolith    : constant := 16;  C_Bonus_Nutrient : constant := 17;
   C_Bonus_Mineral : constant := 18;  C_Bonus_Energy : constant := 19;
   subtype Count_Class is Natural range C_Trench .. C_Bonus_Energy;

   function Count_Of (M : Map_State; C : Count_Class) return Tile_Count
   with Pre => Valid (M);

   --  FNV-1a over size, seed and every tile field.
   function Hash (M : Map_State) return U32
   with Pre => Valid (M);

end AC.Map;
