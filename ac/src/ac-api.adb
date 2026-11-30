with AC.Hash;
with AC.Random;
with AC.Rules.Builtin;
with System.Storage_Elements;

package body AC.API is

   type Check_Array is array (1 .. Check_Capacity) of U32;
   Check_Buf : Check_Array := [others => 0];
   Check_Used : Natural range 0 .. Check_Capacity := 0;

   function Ready return Integer is (1);
   function ABI return Integer is (ABI_Version);

   function New_Game (Seed : Integer) return Integer is
   begin
      AC.Game.Start (The_Game, Seed);
      return OK;
   end New_Game;

   function Act (Code, A, B, C : Integer) return Integer is
      R : Result_Code;
   begin
      AC.Game.Act (The_Game, Code, A, B, C, R);
      return R;
   end Act;

   function Turn return Integer is (AC.Game.Turn (The_Game));
   function Seed return Integer is (AC.Game.Seed_Of (The_Game));
   function Rng_State return U32 is (AC.Game.Rng_State (The_Game));
   function Hash return U32 is (AC.Game.Hash (The_Game));

   function Log_Count return Integer is (AC.Game.Actions (The_Game));

   function Log (I, Field : Integer) return Integer is
   begin
      if I < 1 or else I > AC.Game.Actions (The_Game)
        or else Field not in AC.Game.Log_Field
      then
         return 0;
      end if;
      return AC.Game.Log_Value (The_Game, I, Field);
   end Log;

   function Event_Count return Integer is (AC.Game.Events (The_Game));

   function Event (I, Field : Integer) return Integer is
   begin
      if I < 1 or else I > AC.Game.Events (The_Game)
        or else Field not in AC.Game.Event_Field
      then
         return 0;
      end if;
      return AC.Game.Event_Value (The_Game, I, Field);
   end Event;

   function Events_Dropped return Integer is
     (AC.Game.Events_Dropped (The_Game));

   procedure Events_Clear is
   begin
      AC.Game.Clear_Events (The_Game);
   end Events_Clear;

   --  N = 0: raw 32-bit draws. N > 0: ri(S, N) draws.
   function Check_Rng_Fill (Seed, Count, N : Integer) return Integer is
      G : AC.Random.Generator;
      V : Natural;
   begin
      if Count < 0 or else Count > Check_Capacity
        or else N < 0 or else N > AC.Random.Max_Below
      then
         Check_Used := 0;
         return -1;
      end if;
      AC.Random.Reset (G, Seed);
      for I in 1 .. Count loop
         if N = 0 then
            AC.Random.Next (G, Check_Buf (I));
         else
            AC.Random.Below (G, N, V);
            Check_Buf (I) := U32 (V);
         end if;
      end loop;
      Check_Used := Count;
      return Count;
   end Check_Rng_Fill;

   function Check_Value (I : Integer) return U32 is
     (if I in 1 .. Check_Used then Check_Buf (I) else 0);

   function Check_Colony_Hash (Rs : Integer) return U32 is
     (AC.Hash.Colony_Empty_State (Rs));

   ------------------------------------------------------------------
   --  Rule tables.

   use AC.Rules;

   function Sec_Ok (Sec : Integer) return Boolean is
     (Sec in 1 .. Section_Id'Pos (Section_Id'Last) + 1);
   function To_Sec (Sec : Integer) return Section_Id is
     (Section_Id'Val (Sec - 1))
   with Pre => Sec_Ok (Sec);
   function Row_Ok (Sec, Row : Integer) return Boolean is
     (Sec_Ok (Sec) and then Row in 0 .. The_Rules.Rows (To_Sec (Sec)) - 1);
   function Col_Ok (Sec, Col : Integer) return Boolean is
     (Sec_Ok (Sec) and then Col in 0 .. Col_Counts (To_Sec (Sec)) - 1);

   function Text_Buffer return U32 is
     (U32'Mod (System.Storage_Elements.To_Integer (Text'Address)));
   function Text_Capacity return Integer is (Max_Text);

   function Rules_Parse (Len : Integer) return Integer is
   begin
      if Len < 0 then
         return -1;
      end if;
      Parse (Text, Integer'Min (Len, Max_Text), The_Rules);
      if Len > Max_Text then
         Add_Warning (The_Rules, (0, W_Text_Too_Long, Sec_Rules, 0));
      end if;
      return The_Rules.Warn_Count;
   end Rules_Parse;

   function Rules_Builtin return Integer is
   begin
      AC.Rules.Builtin.Load (The_Rules);
      return OK;
   end Rules_Builtin;

   function Rules_Source return Integer is (The_Rules.Source);
   function Rules_Hash return U32 is (Table_Hash (The_Rules));
   function Rules_Sections return Integer is
     (Section_Id'Pos (Section_Id'Last) + 1);
   function Rules_Section_Hash (Sec : Integer) return U32 is
     (if Sec_Ok (Sec) then Section_Hash (The_Rules, To_Sec (Sec)) else 0);
   function Rules_Rows (Sec : Integer) return Integer is
     (if Sec_Ok (Sec) then The_Rules.Rows (To_Sec (Sec)) else 0);
   function Rules_Cols (Sec : Integer) return Integer is
     (if Sec_Ok (Sec) then Col_Counts (To_Sec (Sec)) else 0);
   function Rules_Declared (Sec : Integer) return Integer is
     (if Sec_Ok (Sec) then The_Rules.Declared (To_Sec (Sec)) else 0);
   function Rules_Value (Sec, Row, Col : Integer) return Integer is
     (if Row_Ok (Sec, Row) and then Col_Ok (Sec, Col)
      then The_Rules.Cells (To_Sec (Sec), Row + 1, Col + 1) else 0);
   function Rules_Line (Sec, Row : Integer) return Integer is
     (if Row_Ok (Sec, Row) then The_Rules.Lines (To_Sec (Sec), Row + 1)
      else 0);
   function Rules_Name_Off (Sec, Row : Integer) return Integer is
     (if Row_Ok (Sec, Row) then The_Rules.Names (To_Sec (Sec), Row + 1).Off
      else 0);
   function Rules_Name_Len (Sec, Row : Integer) return Integer is
     (if Row_Ok (Sec, Row) then The_Rules.Names (To_Sec (Sec), Row + 1).Len
      else 0);
   function Rules_Col_Kind (Sec, Col : Integer) return Integer is
     (if Col_Ok (Sec, Col)
      then Col_Kind'Pos (Columns (To_Sec (Sec)) (Col + 1).Kind) else 0);
   function Rules_Col_Lo (Sec, Col : Integer) return Integer is
     (if Col_Ok (Sec, Col) then Columns (To_Sec (Sec)) (Col + 1).Lo else 0);
   function Rules_Col_Hi (Sec, Col : Integer) return Integer is
     (if Col_Ok (Sec, Col) then Columns (To_Sec (Sec)) (Col + 1).Hi else 0);
   function Rules_Warn_Count return Integer is (The_Rules.Warn_Count);

   function Rules_Warn (I, Field : Integer) return Integer is
   begin
      if I not in 0 .. The_Rules.Warn_Count - 1 then
         return 0;
      end if;
      declare
         W : constant Warning := The_Rules.Warns (I + 1);
      begin
         return (case Field is
                    when 0 => W.Line,
                    when 1 => W.Code,
                    when 2 => Section_Id'Pos (W.Section) + 1,
                    when 3 => W.Field,
                    when others => 0);
      end;
   end Rules_Warn;

   function Rules_Warn_Dropped return Integer is (The_Rules.Warn_Dropped);

end AC.API;
