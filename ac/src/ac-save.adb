with AC.Hash;
with Interfaces;
with System;

package body AC.Save is

   use type AC.U32;
   use type AC.U8;

   --  The previous game is never touched by a refused blob: the game section is read into this one first and judged there.
   Probe : AC.Game.State;

   Magic : constant Byte_Array (0 .. 7) := [Character'Pos ('A'), Character'Pos ('C'), Character'Pos ('4'), Character'Pos ('X'),
                                             Character'Pos ('S'), Character'Pos ('A'), Character'Pos ('V'), Character'Pos ('E')];

   function Bytes_Of (Bits : Long_Long_Integer) return Natural is (Natural ((Bits + 7) / 8));

   function Len_Game return Natural is (Bytes_Of (Long_Long_Integer (AC.Game.State'Size)));
   function Len_Map return Natural is (Bytes_Of (Long_Long_Integer (AC.Map.Map_State'Size)));
   function Len_Rules return Natural is (Bytes_Of (Long_Long_Integer (AC.Rules.Rule_Set'Size)));
   function Len_Faction return Natural is (Bytes_Of (Long_Long_Integer (AC.Faction_File.File_Info'Size)));
   function Len_Flow return Natural is (Bytes_Of (Long_Long_Integer (AC.Setup.Flow'Size)));
   function Len_Lineup return Natural is (Bytes_Of (Long_Long_Integer (AC.Game.Faction_Id_Array'Size)));

   function Needed return Natural is
     (Header_Size + Len_Game + Len_Map + Len_Rules + Len_Faction + Len_Flow + Len_Lineup + 4);

   --  v0.29.4: the game section of a v0.29.3 save (two fields shorter: the state only grew at its end)
   function Len_Game_Legacy return Natural is (Len_Game - AC.Game.Legacy_Tail_Bytes);

   --  a number for the layout of this build: the section sizes and the capacities the state is made of
   function Layout_Id (Legacy : Boolean := False) return AC.U32 is
      H : AC.U32 := AC.Hash.Offset_Basis;
      Parts : constant array (1 .. 13) of Integer :=
        [(if Legacy then Len_Game_Legacy else Len_Game), Len_Map, Len_Rules, Len_Faction, Len_Flow, Len_Lineup, Format_Version, AC.ABI_Version, AC.Game.Max_Units,
         AC.Game.Max_Bases, AC.Game.Log_Capacity, AC.Game.Event_Capacity, AC.Map.Max_Tiles];
   begin
      for V of Parts loop
         AC.Hash.Add_Int (H, V);
      end loop;
      return H;
   end Layout_Id;

   procedure Put32 (Buf : in out Byte_Array; At_Off : Natural; V : AC.U32) is
   begin
      for K in 0 .. 3 loop
         Buf (At_Off + K) := AC.U8 (Interfaces.Shift_Right (V, 8 * K) mod 256);
      end loop;
   end Put32;

   function Get32 (Buf : Byte_Array; At_Off : Natural) return AC.U32 is
     (AC.U32 (Buf (At_Off)) + 256 * AC.U32 (Buf (At_Off + 1)) + 65_536 * AC.U32 (Buf (At_Off + 2)) + 16_777_216 * AC.U32 (Buf (At_Off + 3)));

   function Sum (Buf : Byte_Array; Count : Natural) return AC.U32 is
      H : AC.U32 := AC.Hash.Offset_Basis;
   begin
      for I in 0 .. Count - 1 loop
         AC.Hash.Add_Byte (H, Buf (I));
      end loop;
      return H;
   end Sum;

   procedure Put_Raw (Where : System.Address; Bytes : Natural; Buf : in out Byte_Array; Pos : in out Natural) is
      Raw : Byte_Array (0 .. Bytes - 1)
      with Import, Address => Where;
   begin
      Buf (Pos .. Pos + Bytes - 1) := Raw;
      Pos := Pos + Bytes;
   end Put_Raw;

   procedure Get_Raw (Where : System.Address; Bytes : Natural; Buf : Byte_Array; Pos : in out Natural) is
      Raw : Byte_Array (0 .. Bytes - 1)
      with Import, Address => Where;
   begin
      Raw := Buf (Pos .. Pos + Bytes - 1);
      Pos := Pos + Bytes;
   end Get_Raw;

   procedure Write
     (G      : AC.Game.State;
      M      : AC.Map.Map_State;
      R      : AC.Rules.Rule_Set;
      F      : AC.Faction_File.File_Info;
      Fl     : AC.Setup.Flow;
      Lineup : AC.Game.Faction_Id_Array;
      Buf    : in out Byte_Array;
      Len    : out Natural)
   is
      Pos : Natural := Header_Size;
   begin
      Buf (0 .. Header_Size - 1) := [others => 0];
      Buf (0 .. 7) := Magic;
      Put32 (Buf, 8, Format_Version);
      Put32 (Buf, 12, Layout_Id);
      Put32 (Buf, 16, AC.U32 (AC.Game.Turn (G)));
      Put32 (Buf, 20, AC.U32'Mod (AC.Game.Seed_Of (G)));
      Put32 (Buf, 24, AC.Game.Hash (G));
      Put32 (Buf, 28, AC.U32 (Len_Game));
      Put32 (Buf, 32, AC.U32 (Len_Map));
      Put32 (Buf, 36, AC.U32 (Len_Rules));
      Put32 (Buf, 40, AC.U32 (Len_Faction));
      Put32 (Buf, 44, AC.U32 (Len_Flow));
      Put32 (Buf, 48, AC.U32 (Len_Lineup));
      Put_Raw (G'Address, Len_Game, Buf, Pos);
      Put_Raw (M'Address, Len_Map, Buf, Pos);
      Put_Raw (R'Address, Len_Rules, Buf, Pos);
      Put_Raw (F'Address, Len_Faction, Buf, Pos);
      Put_Raw (Fl'Address, Len_Flow, Buf, Pos);
      Put_Raw (Lineup'Address, Len_Lineup, Buf, Pos);
      Len := Pos + 4;
      Put32 (Buf, Pos, Sum (Buf, Pos));
   end Write;

   procedure Reseal (Buf : in out Byte_Array; Len : Natural) is
   begin
      Put32 (Buf, Len - 4, Sum (Buf, Len - 4));
   end Reseal;

   function Is_Legacy (Buf : Byte_Array; Len : Natural) return Boolean is
     (Len >= Header_Size + 4 and then Get32 (Buf, 8) = Format_Version and then Get32 (Buf, 12) = Layout_Id (Legacy => True)
      and then Get32 (Buf, 28) = AC.U32 (Len_Game_Legacy));

   function Check (Buf : Byte_Array; Len : Natural) return Integer is
      Pos : Natural := Header_Size;
      Old : constant Boolean := Is_Legacy (Buf, Len);   --  v0.29.4: a save of v0.29.3 loads, its new fields taking their defaults
      Game_Len : constant Natural := (if Old then Len_Game_Legacy else Len_Game);
   begin
      if Len < Header_Size + 4 then
         return Save_Short;
      end if;
      for I in Magic'Range loop
         if Buf (I) /= Magic (I) then
            return Save_Magic;
         end if;
      end loop;
      if Get32 (Buf, 8) /= Format_Version then
         return Save_Version;
      end if;
      if (not Old and then Get32 (Buf, 12) /= Layout_Id) or else Get32 (Buf, 28) /= AC.U32 (Game_Len) or else Get32 (Buf, 32) /= AC.U32 (Len_Map)
        or else Get32 (Buf, 36) /= AC.U32 (Len_Rules) or else Get32 (Buf, 40) /= AC.U32 (Len_Faction)
        or else Get32 (Buf, 44) /= AC.U32 (Len_Flow) or else Get32 (Buf, 48) /= AC.U32 (Len_Lineup)
      then
         return Save_Layout;
      end if;
      if Len < Needed - (Len_Game - Game_Len) then
         return Save_Short;
      end if;
      if Len /= Needed - (Len_Game - Game_Len) or else Get32 (Buf, Len - 4) /= Sum (Buf, Len - 4) then
         return Save_Checksum;
      end if;
      --  the bytes are the ones that were written: now judge the game they hold, in the probe
      Get_Raw (Probe'Address, Game_Len, Buf, Pos);
      if Old then
         AC.Game.Set_Legacy_Tail (Probe);
      end if;
      declare
         Turn_V : constant AC.Turn_Number := AC.Game.Turn (Probe);
         Units_V : constant AC.Game.Unit_Count := AC.Game.Units (Probe);
         Bases_V : constant AC.Game.Base_Count := AC.Game.Bases (Probe);
         Sides_V : constant AC.Game.Faction_Count := AC.Game.Factions (Probe);
         Log_V : constant AC.Game.Log_Count := AC.Game.Actions (Probe);
         Ev_V : constant AC.Game.Event_Count := AC.Game.Events (Probe);
      begin
         if not (Turn_V'Valid and then Units_V'Valid and then Bases_V'Valid and then Sides_V'Valid and then Log_V'Valid
                 and then Ev_V'Valid)
           or else AC.U32 (Turn_V) /= Get32 (Buf, 16) or else AC.Game.Hash (Probe) /= Get32 (Buf, 24)
         then
            return Save_Invalid;
         end if;
      end;
      return Save_OK;
   end Check;

   procedure Read
     (Buf    : Byte_Array;
      Len    : Natural;
      G      : in out AC.Game.State;
      M      : in out AC.Map.Map_State;
      R      : in out AC.Rules.Rule_Set;
      F      : in out AC.Faction_File.File_Info;
      Fl     : in out AC.Setup.Flow;
      Lineup : in out AC.Game.Faction_Id_Array;
      Result : out Integer)
   is
      Pos : Natural := Header_Size;
      Old : constant Boolean := Is_Legacy (Buf, Len);
   begin
      Result := Check (Buf, Len);
      if Result /= Save_OK then
         return;
      end if;
      if Old then
         Get_Raw (G'Address, Len_Game_Legacy, Buf, Pos);
         AC.Game.Set_Legacy_Tail (G);
      else
         Get_Raw (G'Address, Len_Game, Buf, Pos);
      end if;
      Get_Raw (M'Address, Len_Map, Buf, Pos);
      Get_Raw (R'Address, Len_Rules, Buf, Pos);
      Get_Raw (F'Address, Len_Faction, Buf, Pos);
      Get_Raw (Fl'Address, Len_Flow, Buf, Pos);
      Get_Raw (Lineup'Address, Len_Lineup, Buf, Pos);
   end Read;

end AC.Save;
