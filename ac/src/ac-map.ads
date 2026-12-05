--  The planet map (item 3) and its generator.
--
--  Geometry is a diamond (isometric) grid: rows Y = 0 .. Rows - 1 and
--  half-columns X = 0 .. Width - 1, with a tile wherever X + Y is even.
--  X wraps east-west; Y does not. A #WORLDSIZE row "A, B" gives
--  Rows = 2 * A and Width = B, so A * B tiles (a medium planet has
--  38 * 76 = 2888). Tiles are stored row by row, Width / 2 per row.
--
--  The generator is our own, integer-only and seeded by AC.Random: the
--  same rules, seed, size and settings always give the same map. It is
--  driven by the #WORLDBUILDER numbers; how each number is used is
--  written next to it in the body. No code was copied from anywhere.
--
--  Maps can also come from a planet map file (.MP, see AC.Map.File and
--  docs/MP-FORMAT.md). Such a map carries landmarks and named places;
--  the generator places the same kinds of landmarks on its own maps.

with AC.Rules;

package AC.Map with Pure is

   Max_Tiles : constant := 16_384;
   Max_Width : constant := 256;
   Max_Rows  : constant := 256;
   subtype Tile_Count is Natural range 0 .. Max_Tiles;
   subtype Tile_Index is Natural range 0 .. Max_Tiles - 1;

   --  Elevation in metres. Three ocean depths and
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
   F_Forest         : constant := 64;    --  from map files; not generated yet
   F_Pod            : constant := 128;   --  supply pod
   F_Landmark       : constant := 256;   --  part of a landmark (see Landmarks)

   --  Landmark kinds: bit K of Tile.Landmarks. The order is the one of the
   --  planet map files (it must not change, the pinned map hashes depend
   --  on it). Effects (Yield): basin +1 mineral, vent +1 mineral +1
   --  energy, thicket +1 nutrient, rich ore +1 energy, spring +1 nutrient
   --  (sea only), gorge +1 mineral, hot rock +1 energy, crest +1 energy,
   --  bones +1 mineral. Relics carry standing stones, the weed sea carries
   --  fungus and pods, the shaft cluster thermal shafts, the wreck pods;
   --  sand, plateau and hub give no yield (the hub effect comes with the
   --  faction items).
   Mk_Basin    : constant := 0;    Mk_Vent    : constant := 1;
   Mk_Thicket  : constant := 2;    Mk_Rich_Ore : constant := 3;
   Mk_Weed_Sea : constant := 4;    Mk_Relics  : constant := 5;
   Mk_Sand     : constant := 6;    Mk_Spring  : constant := 7;
   Mk_Plateau  : constant := 8;    Mk_Gorge   : constant := 9;
   Mk_Hot_Rock : constant := 10;   Mk_Crest   : constant := 11;
   Mk_Shaft    : constant := 12;   Mk_Hub     : constant := 13;
   Mk_Wreck    : constant := 14;   Mk_Bones   : constant := 15;
   subtype Landmark_Kind is Natural range 0 .. 15;

   --  #TERRAIN rows used as improvement bits by map files and landmarks.
   Imp_Borehole : constant := 14;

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
      Landmarks    : U32 := 0;                 --  bit K = Landmark_Kind K
      Region       : Natural range 0 .. 255 := 0;  --  from map files
   end record;
   type Tile_Array is array (Tile_Index) of Tile;

   subtype Setting is Natural range 0 .. 2;

   --  Named places shown on the map. Kind is a landmark kind, or a sea or
   --  a land region. A name from a map file is Name_Len bytes at Name_Off
   --  in that file; a generated place has Name_Len = 0 and Name_Off is a
   --  number the host turns into one of its own names for that kind.
   Kind_Sea  : constant := 16;
   Kind_Land : constant := 17;
   subtype Label_Kind is Natural range 0 .. Kind_Land;
   Max_Labels : constant := 64;
   type Label is record
      X, Y     : Natural := 0;
      Kind     : Label_Kind := Kind_Sea;
      Name_Off : Natural := 0;
      Name_Len : Natural range 0 .. 32 := 0;
   end record;
   type Label_Array is array (1 .. Max_Labels) of Label;

   --  Warnings from a map file: code, the byte offset or tile index it
   --  is about, and the value found.
   W_Altitude    : constant := 1;   --  altitude 7: read as 3000 m
   W_Rainfall    : constant := 2;   --  both rain bits: read as moist
   W_Rockiness   : constant := 3;   --  both rock bits: read as rocky
   W_Label_Off   : constant := 4;   --  named place outside the map: dropped
   W_Label_Name  : constant := 5;   --  name with control bytes: cut there
   W_Label_Count : constant := 6;   --  more than 64 named places: cut
   W_Trailing    : constant := 7;   --  bytes after the map: ignored
   Max_Warnings : constant := 32;
   type Map_Warning is record
      Code, Pos, Value : Integer := 0;
   end record;
   type Warning_Array is array (1 .. Max_Warnings) of Map_Warning;

   Source_Generated : constant := 0;
   Source_File      : constant := 1;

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
      Source  : Natural range Source_Generated .. Source_File := Source_Generated;
      Labels  : Label_Array := [others => <>];
      Label_Count : Natural range 0 .. Max_Labels := 0;
      Warnings    : Warning_Array := [others => <>];
      Warn_Count  : Natural range 0 .. Max_Warnings := 0;
      Warn_Dropped : Natural := 0;
   end record;

   function Valid (M : Map_State) return Boolean is
     (M.Width mod 2 = 0 and then M.Count = M.Width / 2 * M.Rows
      and then (for all K in 1 .. M.Label_Count =>
                  M.Labels (K).X < Integer'Max (1, M.Width)
                  and then M.Labels (K).Y < Integer'Max (1, M.Rows)));

   --  Empty the map (no tiles, labels or warnings) without a map-sized
   --  temporary.
   procedure Clear (M : out Map_State)
   with Post => Valid (M) and then M.Count = 0;

   procedure Add_Warning (M : in out Map_State; Code, Pos, Value : Integer)
   with Post => M.Count = M.Count'Old and then M.Width = M.Width'Old
                and then M.Rows = M.Rows'Old and then M.Label_Count = M.Label_Count'Old
                and then M.Labels = M.Labels'Old;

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
   --  Cleared (v0.27.1): the yield as if the tile had no native growth
   function Yield (M : Map_State; R : AC.Rules.Rule_Set; I : Tile_Index;
                   K : Yield_Kind; Cleared : Boolean := False) return Natural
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
   C_Pod : constant := 20;  C_Forest : constant := 21;  C_Landmark : constant := 22;
   subtype Count_Class is Natural range C_Trench .. C_Landmark;

   function Count_Of (M : Map_State; C : Count_Class) return Tile_Count
   with Pre => Valid (M);

   --  Pods Only At Landing Sites (item 5): a generated map keeps no scattered
   --  pods (there are no landing sites yet, so none at all). Map files
   --  keep theirs. Removed is the number of pods taken away.
   procedure Drop_Pods (M : in out Map_State; Removed : out Natural)
   with Pre  => Valid (M),
        Post => Valid (M) and then M.Count = M.Count'Old
                and then (if M.Source = Source_Generated then Count_Of (M, C_Pod) = 0);

   --  FNV-1a over size, seed, every tile field and the named places.
   function Hash (M : Map_State) return U32
   with Pre => Valid (M);

end AC.Map;
