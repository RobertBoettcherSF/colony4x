with AC.Faction_File.Builtin;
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

   function Start_Game (Seed, Rules : Integer) return Integer is
   begin
      if Rules not in AC.Setup.Rule_Bits then
         return Err_Bad_Argument;
      end if;
      AC.Game.Start (The_Game, Seed, Rules);
      return OK;
   end Start_Game;

   function Game_Rules return Integer is (AC.Game.Rules_Of (The_Game));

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

   ------------------------------------------------------------------
   --  Map.

   function Map_New (Seed, Size, Ocean, Erosion, Life, Clouds : Integer)
     return Integer
   is
      R : Integer;
   begin
      if The_Rules.Source = Source_None then
         AC.Rules.Builtin.Load (The_Rules);
      end if;
      AC.Map.Generate (The_Map, The_Rules, Seed, Size, Ocean, Erosion, Life, Clouds, R);
      return R;
   end Map_New;

   function Map_Width return Integer is (The_Map.Width);
   function Map_Rows return Integer is (The_Map.Rows);
   function Map_Tiles return Integer is (The_Map.Count);
   function Map_Seed return Integer is (The_Map.Seed);
   function Map_Size return Integer is (The_Map.Size);
   function Map_Hash return U32 is (AC.Map.Hash (The_Map));

   function Map_Tile (I, Field : Integer) return Integer is
      use type AC.U32;
   begin
      if I < 0 or else I >= The_Map.Count then
         return 0;
      end if;
      declare
         T : constant AC.Map.Tile := The_Map.Tiles (I);
      begin
         return (case Field is
                    when 0 => AC.Map.X_Of (The_Map, I),
                    when 1 => AC.Map.Y_Of (The_Map, I),
                    when 2 => T.Elev,
                    when 3 => AC.Map.Level_Of (T.Elev),
                    when 4 => T.Rain,
                    when 5 => T.Rock,
                    when 6 => Integer (T.Features mod 2 ** 30),
                    when 7 => Integer (T.Improvements mod 2 ** 30),
                    when 8 => T.Under,
                    when 9 => T.Owner,
                    when 10 => Integer (T.Landmarks mod 2 ** 30),
                    when 11 => T.Region,
                    when others => 0);
      end;
   end Map_Tile;

   function Map_Index (X, Y : Integer) return Integer is
     (AC.Map.Index_Of (The_Map, X, Y));

   function Map_Yield (I, K : Integer) return Integer is
     (if I in 0 .. The_Map.Count - 1 and then K in AC.Map.Yield_Kind
      then (if AC.Game.Landed (The_Game) and then AC.Game.Growth_Tile (The_Game, I) then 0   --  v0.27.6: growth that spread later gives nothing either
            else AC.Map.Yield (The_Map, The_Rules, I, K,
                         Cleared => AC.Game.Landed (The_Game)))   --  v0.27.3: cleared growth shows what lies under it
      else 0);

   function Map_Count (Class : Integer) return Integer is
     (if Class in AC.Map.Count_Class then AC.Map.Count_Of (The_Map, Class) else 0);

   function Map_Classes return Integer is (AC.Map.C_Landmark + 1);

   function Map_File_Buffer return U32 is
     (U32'Mod (System.Storage_Elements.To_Integer (Map_File'Address)));
   function Map_File_Capacity return Integer is (AC.Map.File.Max_File);

   function Map_Load (Len : Integer) return Integer is
      R : Integer;
   begin
      if The_Rules.Source = Source_None then
         AC.Rules.Builtin.Load (The_Rules);
      end if;
      AC.Map.File.Read (Map_File, Integer'Max (0, Integer'Min (Len, AC.Map.File.Max_File)),
                        The_Map, R);
      return R;
   end Map_Load;

   function Map_Source return Integer is (The_Map.Source);
   function Map_Labels return Integer is (The_Map.Label_Count);

   function Map_Label (I, Field : Integer) return Integer is
   begin
      if I < 0 or else I >= The_Map.Label_Count then
         return 0;
      end if;
      declare
         L : constant AC.Map.Label := The_Map.Labels (I + 1);
      begin
         return (case Field is
                    when 0 => L.X, when 1 => L.Y, when 2 => L.Kind,
                    when 3 => L.Name_Off, when 4 => L.Name_Len, when others => 0);
      end;
   end Map_Label;

   function Map_Warn_Count return Integer is (The_Map.Warn_Count);

   function Map_Warn (I, Field : Integer) return Integer is
     (if I in 0 .. The_Map.Warn_Count - 1
      then (case Field is
               when 0 => The_Map.Warnings (I + 1).Code,
               when 1 => The_Map.Warnings (I + 1).Pos,
               when 2 => The_Map.Warnings (I + 1).Value,
               when others => 0)
      else 0);

   function Map_Warn_Dropped return Integer is (The_Map.Warn_Dropped);

   ------------------------------------------------------------------
   --  Start flow (item 4).

   function Flow_Reset (Keep : Integer) return Integer is
      Last : constant AC.Setup.Game_Setup :=
        (if Keep = 1 then The_Flow.Setup else AC.Setup.First_Quick_Start);
   begin
      if Keep not in 0 | 1 then
         return -1;
      end if;
      AC.Setup.Reset (The_Flow, Last);
      return OK;
   end Flow_Reset;

   function Flow_Screen return Integer is (The_Flow.Scr);
   function Flow_Items return Integer is (AC.Setup.Items (The_Flow.Scr));

   function Flow_Open (Caps, I : Integer) return Integer is
     (if Caps not in AC.Setup.Caps then -1
      elsif AC.Setup.Open (The_Flow, Caps, I) then 1 else 0);

   function Flow_Default (Caps : Integer) return Integer is
     (if Caps not in AC.Setup.Caps then -1
      else AC.Setup.Default_Item (The_Flow, Caps));

   function Flow_Choose (Caps, I : Integer) return Integer is
      R : AC.Setup.Choose_Result;
   begin
      if Caps not in AC.Setup.Caps then
         return AC.Setup.R_Bad;
      end if;
      AC.Setup.Choose (The_Flow, Caps, I, R);
      return R;
   end Flow_Choose;

   function Flow_Back return Integer is
   begin
      AC.Setup.Back (The_Flow);
      return The_Flow.Scr;
   end Flow_Back;

   function Flow_Quick return Integer is (if The_Flow.Quick then 1 else 0);

   function Setup_Get (Fld : Integer) return Integer is
     (if Fld in AC.Setup.Field then AC.Setup.Get (The_Flow.Setup, Fld) else -1);

   function Setup_Set (Fld, V : Integer) return Integer is
      Done : Boolean;
   begin
      if Fld not in AC.Setup.Field then
         return Err_Bad_Argument;
      end if;
      AC.Setup.Set (The_Flow.Setup, Fld, V, Done);
      return (if Done then OK else Err_Bad_Argument);
   end Setup_Set;

   function Setup_Valid (Caps : Integer) return Integer is
     (if Caps not in AC.Setup.Caps then -1
      elsif AC.Setup.Valid_Setup (The_Flow.Setup, Caps) then 1 else 0);

   function Setup_Hash return U32 is (AC.Setup.Hash (The_Flow.Setup));
   function Year return Integer is (AC.Setup.Year (AC.Game.Turn (The_Game)));
   function Retire_Year return Integer is (AC.Setup.Retire_Year (The_Flow.Setup.Difficulty));

   function Term_Set (Years : Integer) return Integer is
   begin
      if Years < 1 or else Years > 1000 then
         return Err_Bad_Argument;
      end if;
      AC.Game.Set_Term_Year (The_Game, Years);
      return OK;
   end Term_Set;

   function Term_Year return Integer is (AC.Game.Term_Year (The_Game));
   function Is_Over return Integer is (Boolean'Pos (AC.Game.Over (The_Game)));

   function End_Info (Field : Integer) return Integer is
     (case Field is
         when 0 => AC.Game.End_Reason (The_Game),
         when 1 => AC.Game.Winner (The_Game),
         when 2 => AC.Game.Turn (The_Game),
         when 3 => AC.Game.Term_Year (The_Game),
         when 4 => Boolean'Pos (AC.Setup.Conquest_Active (AC.Game.Rules_Of (The_Game))),
         when others => -1);

   function Score_Of (Slot, Field : Integer) return Integer is
     (if Slot < 0 or else Slot >= AC.Game.Factions (The_Game) or else Field < 0 or else Field > 7 then -1
      else AC.Game.Score (The_Game, Slot, Field));

   function Terrain_Bits (X, Y : Integer) return Integer is (AC.Game.Terrain_At (The_Game, X, Y));
   function Work_Ok_Of (Id, Job : Integer) return Integer is
     (if Id >= 0 and then AC.Game.Work_Ok (The_Game, Id, Job) then 1 else 0);
   function Work_Turns_Of (Job : Integer) return Integer is (AC.Game.Work_Turns (Job));
   function Step_Cost_Of (Id, X, Y : Integer) return Integer is
     (if Id < 0 then -1 else AC.Game.Step_Cost (The_Game, Id, X, Y));
   function In_Zone_Of (Id : Integer) return Integer is
     (if Id >= 0 and then AC.Game.In_Zone (The_Game, Id) then 1 else 0);
   function Zone_Stop_Count return Integer is (AC.Game.Zone_Stops (The_Game));
   function Goto_Of (Id, X, Y, Field : Integer) return Integer is
      Steps, NX, NY : Integer;
   begin
      if Id < 0 or else Field < 0 or else Field > 2 then
         return -1;
      end if;
      AC.Game.Goto_Plan (The_Game, Id, X, Y, Steps, NX, NY);
      return (case Field is when 0 => Steps, when 1 => NX, when others => NY);
   end Goto_Of;

   function Setup_Effective_Rules return Integer is (AC.Setup.Effective_Rules (The_Flow.Setup));
   function Setup_Numbers_From_File (Caps : Integer) return Integer is
     (if Caps in AC.Setup.Caps and then AC.Setup.Numbers_From_File (The_Flow.Setup, Caps)
      then 1 else 0);
   function Rules_Standard_Bits return Integer is (AC.Setup.Standard_Rules);
   function Rules_Option_Count return Integer is (AC.Setup.Rule_Count);
   function Map_Drop_Pods return Integer is
      N : Natural;
   begin
      if not AC.Map.Valid (The_Map) then
         return -1;
      end if;
      AC.Map.Drop_Pods (The_Map, N);
      return N;
   end Map_Drop_Pods;

   function Flow_Swap (Slot, Faction : Integer) return Integer is
   begin
      if Slot not in AC.Setup.Slot or else Faction not in AC.Setup.Faction_Id
        or else not AC.Setup.Distinct (The_Flow.Setup.Factions)
      then
         return Err_Bad_Argument;
      end if;
      AC.Setup.Swap (The_Flow.Setup, Slot, Faction);
      return OK;
   end Flow_Swap;

   function Flow_Flag (K : Integer) return Integer is
     (case K is
         when 0 => (if The_Flow.Random then 1 else 0),
         when 1 => (if The_Flow.Info then 1 else 0),
         when others => -1);

   function Flow_Sound (Scr, I, R : Integer) return Integer is
     (if Scr not in AC.Setup.Screen then -1 else AC.Setup.Sound_Of (Scr, I, R));

   function Flow_Seed (Seed : Integer) return Integer is
   begin
      if Seed < 0 then
         return Err_Bad_Argument;
      end if;
      The_Flow.Seed := Seed;
      return OK;
   end Flow_Seed;

   package FF renames AC.Faction_File;

   function Faction_Parse (Len : Integer) return Integer is
   begin
      if Len < 0 then
         return -1;
      end if;
      FF.Parse (Text, Integer'Min (Len, Text'Length), The_Faction);
      return The_Faction.Warn_N;
   end Faction_Parse;

   function Faction_Builtin (Id : Integer) return Integer is
   begin
      if Id not in 0 .. FF.Builtin.Factions - 1 then
         return Err_Bad_Argument;
      end if;
      FF.Builtin.Load (Id, The_Faction);
      return OK;
   end Faction_Builtin;

   function Faction_Hash return U32 is (FF.Hash (The_Faction));

   function Faction_Found (Part : Integer) return Integer is
     (if Part in FF.Part_Id and then The_Faction.Found (Part) then 1 else 0);

   function Faction_Lines (Part : Integer) return Integer is
     (if Part in FF.Part_Id then The_Faction.Lines_N (Part) else 0);

   function Faction_Line (Part, I, What : Integer) return Integer is
     (if Part in FF.Part_Id and then I in 0 .. The_Faction.Lines_N (Part) - 1 then
        (case What is
            when 0 => The_Faction.Lines (Part, I + 1).Off,
            when 1 => The_Faction.Lines (Part, I + 1).Len,
            when others => 0)
      else 0);

   function Faction_Fields (Line : Integer) return Integer is
     (if Line in 0 .. FF.Max_Head_Lines - 1 then The_Faction.Fields_N (Line + 1) else 0);

   function Faction_Field (Line, K, What : Integer) return Integer is
     (if Line in 0 .. FF.Max_Head_Lines - 1
        and then K in 0 .. The_Faction.Fields_N (Line + 1) - 1
      then
        (case What is
            when 0 => The_Faction.Fields (Line + 1, K + 1).Off,
            when 1 => The_Faction.Fields (Line + 1, K + 1).Len,
            when others => 0)
      else 0);

   function Faction_Value (V : Integer) return Integer is
     (if V in FF.Value_Id then The_Faction.Values (V) else FF.Unknown);

   function Faction_Rules return Integer is (The_Faction.Rules_N);

   function Faction_Rule (I, What : Integer) return Integer is
   begin
      if I not in 0 .. The_Faction.Rules_N - 1 then
         return 0;
      end if;
      declare
         R : FF.Rule_Entry renames The_Faction.Rules (I + 1);
      begin
         return (case What is
                    when 0 => R.Code,
                    when 1 => R.Param,
                    when 2 => R.Effect,
                    when 3 => R.Delta_N,
                    when 4 => R.Ref,
                    when 5 => R.Text.Off,
                    when 6 => R.Text.Len,
                    when others => 0);
      end;
   end Faction_Rule;

   function Faction_Warn_Count return Integer is (The_Faction.Warn_N);
   function Faction_Warn_Dropped return Integer is (The_Faction.Warn_Dropped);

   function Faction_Warn (I, Field : Integer) return Integer is
     (if I in 0 .. The_Faction.Warn_N - 1 then
        (case Field is
            when 0 => The_Faction.Warn (I + 1).Code,
            when 1 => The_Faction.Warn (I + 1).Line,
            when 2 => The_Faction.Warn (I + 1).Field,
            when others => 0)
      else 0);

   --  The intro splash (item 9).
   function Intro_Reset return Integer is
   begin
      The_Intro_State := AC.Intro.Start;
      The_Intro_Steps := 0;
      return 0;
   end Intro_Reset;

   function Intro_Target (T_Ms : Integer) return Integer is
     (AC.Intro.Steps_Until (Natural'Max (T_Ms, 0)));

   function Intro_Done return Integer is (The_Intro_Steps);

   function Intro_Step return Integer is
   begin
      if The_Intro_Steps < AC.Intro.Steps_Until (AC.Intro.Total_Ms) then
         AC.Intro.Step (The_Intro_State);
         The_Intro_Steps := The_Intro_Steps + 1;
      end if;
      return The_Intro_Steps;
   end Intro_Step;

   function Intro_Pos (Axis : Integer) return Integer is
     (case Axis is
         when 0 => AC.Intro.Milli (The_Intro_State.X),
         when 1 => AC.Intro.Milli (The_Intro_State.Y),
         when 2 => AC.Intro.Milli (The_Intro_State.Z),
         when others => 0);

   function Intro_Alpha (C, T_Ms : Integer) return Integer is
     (if C in AC.Intro.Cue then AC.Intro.Alpha (C, Natural'Max (T_Ms, 0)) else 0);

   function Intro_Spin (T_Ms : Integer) return Integer is
     (AC.Intro.Spin (Natural'Max (T_Ms, 0)));

   function Intro_Time (K : Integer) return Integer is
     (case K is
         when 0 => AC.Intro.Total_Ms,
         when 1 => AC.Intro.Crossfade_Ms,
         when 2 => AC.Intro.Pulse_1_Ms,
         when 3 => AC.Intro.Pulse_2_Ms,
         when others => -1);

   function Intro_Hash return U32 is
      H : U32 := AC.Hash.Offset_Basis;
   begin
      AC.Hash.Add_Int (H, Intro_Pos (0));
      AC.Hash.Add_Int (H, Intro_Pos (1));
      AC.Hash.Add_Int (H, Intro_Pos (2));
      AC.Hash.Add_Int (H, The_Intro_Steps);
      return H;
   end Intro_Hash;


   ------------------------------------------------------------------
   --  First turn: landing, units and bases (item 10).

   Lineup : AC.Game.Faction_Id_Array := [others => 0];

   function Land_Set (Slot, Kind : Integer) return Integer is
   begin
      if Slot not in AC.Game.Faction_Index or else Kind not in AC.Game.Faction_Id then
         return Err_Bad_Argument;
      end if;
      Lineup (Slot) := Kind;
      return OK;
   end Land_Set;

   function Land (Player, Count : Integer) return Integer is
      R : Result_Code;
   begin
      if Count not in 1 .. AC.Game.Max_Factions
        or else Player not in 0 .. Count - 1
        or else not AC.Map.Valid (The_Map) or else The_Map.Count = 0
      then
         return Err_Bad_Argument;
      end if;
      if AC.Game.Landed (The_Game) or else not AC.Rules.Well_Formed (The_Rules) then
         return Err_Not_Ready;
      end if;
      AC.Game.Land (The_Game, The_Map, The_Rules, Player, Lineup, Count, R);
      return R;
   end Land;

   function Save_Buffer return U32 is
     (U32'Mod (System.Storage_Elements.To_Integer (Save_Blob'Address)));
   function Save_Capacity return Integer is (AC.Save.Capacity);
   function Save_Format return Integer is (AC.Save.Format_Version);

   function Save_Game return Integer is
      Len : Natural;
   begin
      AC.Save.Write (The_Game, The_Map, The_Rules, The_Faction, The_Flow, Lineup, Save_Blob, Len);
      return Len;
   end Save_Game;

   function Save_Check (Len : Integer) return Integer is
     (if Len < 0 or else Len > AC.Save.Capacity then AC.Save.Save_Short else AC.Save.Check (Save_Blob, Len));

   function Load_Game (Len : Integer) return Integer is
      Result : Integer;
   begin
      if Len < 0 or else Len > AC.Save.Capacity then
         return AC.Save.Save_Short;
      end if;
      AC.Save.Read (Save_Blob, Len, The_Game, The_Map, The_Rules, The_Faction, The_Flow, Lineup, Result);
      return Result;
   end Load_Game;

   function Landed return Integer is (Boolean'Pos (AC.Game.Landed (The_Game)));
   function Faction_Count return Integer is (AC.Game.Factions (The_Game));
   function Player_Slot return Integer is (AC.Game.Player_Of (The_Game));

   function Faction_Kind (Slot : Integer) return Integer is
   begin
      if Slot < 0 or else Slot >= AC.Game.Factions (The_Game) then
         return -1;
      end if;
      return AC.Game.Faction_Kind (The_Game, Slot);
   end Faction_Kind;

   function Size_Cut (Slot : Integer) return Integer is
     (if Slot < 0 or else Slot >= AC.Game.Factions (The_Game) then -1 else AC.Game.Size_Cut (The_Game, Slot));

   function Size_Cut_Set (Slot, Value : Integer) return Integer is
   begin
      if Slot < 0 or else Slot >= AC.Game.Factions (The_Game) then
         return Err_Bad_Argument;
      end if;
      AC.Game.Set_Size_Cut (The_Game, Slot, Value);
      return OK;
   end Size_Cut_Set;

   function Difficulty return Integer is (AC.Game.Difficulty (The_Game));

   function Difficulty_Set (Level : Integer) return Integer is
   begin
      if Level < 0 or else Level > 5 then
         return Err_Bad_Argument;
      end if;
      AC.Game.Set_Difficulty (The_Game, Level);
      return OK;
   end Difficulty_Set;

   function Content_Citizens return Integer is (AC.Game.Content_Citizens (The_Game));
   function Sprawl_Limit return Integer is (if AC.Game.Landed (The_Game) then AC.Game.Sprawl_Limit (The_Game) else -1);
   function Sprawl_Excess (Slot : Integer) return Integer is
     (if not AC.Game.Landed (The_Game) or else Slot < 0 or else Slot >= AC.Game.Factions (The_Game) then -1
      else AC.Game.Sprawl_Excess (The_Game, Slot));

   function Unrest_Trait (Slot, Which : Integer) return Integer is
     (if Slot < 0 or else Slot >= AC.Game.Factions (The_Game) or else Which not in 0 .. 2 then -1
      else AC.Game.Unrest_Trait (The_Game, Slot, Which));

   function Unrest_Trait_Set (Slot, Which, Value : Integer) return Integer is
   begin
      if Slot < 0 or else Slot >= AC.Game.Factions (The_Game) or else Which not in 0 .. 2 then
         return Err_Bad_Argument;
      end if;
      AC.Game.Set_Unrest_Trait (The_Game, Slot, Which, Value);
      return OK;
   end Unrest_Trait_Set;

   function Support (Slot : Integer) return Integer is
     (if Slot < 0 or else Slot >= AC.Game.Factions (The_Game) then Err_Bad_Argument else AC.Game.Support_Rating (The_Game, Slot));

   function Planet (Slot : Integer) return Integer is
     (if Slot < 0 or else Slot >= AC.Game.Factions (The_Game) then Err_Bad_Argument else AC.Game.Planet_Rating (The_Game, Slot));

   function Planet_Set (Slot, Value : Integer) return Integer is
   begin
      if Slot < 0 or else Slot >= AC.Game.Factions (The_Game) or else Value not in -3 .. 3 then
         return Err_Bad_Argument;
      end if;
      AC.Game.Set_Planet_Rating (The_Game, Slot, Value);
      return OK;
   end Planet_Set;

   function Study_Set (Slot, Value : Integer) return Integer is
   begin
      if Slot < 0 or else Slot >= AC.Game.Factions (The_Game) or else Value not in -4 .. 4 then
         return Err_Bad_Argument;
      end if;
      AC.Game.Set_Study_Rating (The_Game, Slot, Value);
      return OK;
   end Study_Set;

   function Pace_Set (Percent : Integer) return Integer is
   begin
      if Percent not in 10 .. 400 then
         return Err_Bad_Argument;
      end if;
      AC.Game.Set_Rate (The_Game, Percent);
      return OK;
   end Pace_Set;

   function Sea_Lore (Slot : Integer) return Integer is
   begin
      if Slot < 0 or else Slot >= AC.Game.Factions (The_Game) then
         return Err_Bad_Argument;
      end if;
      AC.Game.Grant_Advance (The_Game, Slot, AC.Game.Adv_Hull);
      return OK;
   end Sea_Lore;

   function Sea_Start (Slot : Integer) return Integer is
      R : Result_Code;
   begin
      if not AC.Game.Landed (The_Game) or else Slot < 0 or else Slot >= AC.Game.Factions (The_Game) then
         return Err_Bad_Argument;
      end if;
      AC.Game.Sea_Start (The_Game, Slot, R);
      return R;
   end Sea_Start;

   function Blight (Tile : Integer) return Integer is
     (if not AC.Game.Landed (The_Game) or else Tile not in 0 .. The_Map.Count - 1 then -1
      else Boolean'Pos (AC.Game.Blight_At (The_Game, Tile)));

   function Growth (Tile : Integer) return Integer is
     (if not AC.Game.Landed (The_Game) or else Tile not in 0 .. The_Map.Count - 1 then -1
      else Boolean'Pos (AC.Game.Growth_Tile (The_Game, Tile)));

   function Anger return Integer is (AC.Game.Anger (The_Game));
   function Beasts_Due return Integer is (AC.Game.Beasts_Due (The_Game));

   function Support_Set (Slot, Value : Integer) return Integer is
   begin
      if Slot < 0 or else Slot >= AC.Game.Factions (The_Game) or else Value not in -4 .. 3 then
         return Err_Bad_Argument;
      end if;
      AC.Game.Set_Support_Rating (The_Game, Slot, Value);
      return OK;
   end Support_Set;

   function Budget_Cap_Set (Slot, Value : Integer) return Integer is
   begin
      if Slot < 0 or else Slot >= AC.Game.Factions (The_Game) or else Value not in 0 .. 100 then
         return Err_Bad_Argument;
      end if;
      AC.Game.Set_Budget_Cap (The_Game, Slot, Value);
      return OK;
   end Budget_Cap_Set;

   function Stock (Slot, Fld : Integer) return Integer is
   begin
      if Slot < 0 or else Slot >= AC.Game.Factions (The_Game)
        or else Fld not in AC.Game.Stock_Field
      then
         return 0;
      end if;
      return AC.Game.Stock (The_Game, Slot, Fld);
   end Stock;

   function Brain (What, A, B : Integer) return Integer is
   begin
      case What is
         when 0 =>
            return (if A in 1 .. AC.Game.Bases (The_Game) then AC.Game.Best_Build (The_Game, A) else -1);
         when 1 =>
            return (if A in 0 .. AC.Game.Factions (The_Game) - 1 then AC.Game.Best_Research (The_Game, A) else -1);
         when 2 =>
            return (if A in 1 .. AC.Game.Bases (The_Game) and then B in AC.Build_Kind then AC.Game.Build_Score (The_Game, A, B) else -1);
         when 3 =>
            return (if A in 0 .. AC.Game.Factions (The_Game) - 1 and then B in AC.Game.Advance
                    then AC.Game.Research_Score (The_Game, A, B) else -1);
         when others =>
            return -1;
      end case;
   end Brain;

   function Unit_Count return Integer is (AC.Game.Units (The_Game));

   function Unit (I, Fld : Integer) return Integer is
   begin
      if I < 1 or else I > AC.Game.Units (The_Game)
        or else Fld not in AC.Game.Unit_Field
      then
         return 0;
      end if;
      return AC.Game.Unit_Value (The_Game, I, Fld);
   end Unit;

   function Beast_Count return Integer is (AC.Game.Beasts (The_Game));

   function Beast (I, Fld : Integer) return Integer is
   begin
      if I < 1 or else I > AC.Game.Beasts (The_Game) or else Fld not in AC.Game.Beast_Field then
         return 0;
      end if;
      return AC.Game.Beast_Value (The_Game, I, Fld);
   end Beast;

   function Wild (Fld : Integer) return Integer is
   begin
      if not AC.Game.Landed (The_Game) then
         return -1;
      end if;
      case Fld is
         when 0 => return AC.Game.Beasts_Alive (The_Game);
         when 1 => return AC.Game.Wild_Spawned (The_Game);
         when 2 => return AC.Game.Wild_Cap (The_Game);
         when 3 => return AC.Game.Life_Of (The_Game);
         when 4 => return AC.Game.Spawn_Pct (The_Game);
         when others => return -1;
      end case;
   end Wild;

   function Beast_Odds (Unit_Id, Slot, Attacks : Integer) return Integer is
   begin
      if Unit_Id < 0 or else Slot < 0 then
         return 0;
      end if;
      return AC.Game.Fight_Pct (The_Game, Unit_Id, Slot, Attacks /= 0);
   end Beast_Odds;

   function Base_Count return Integer is (AC.Game.Bases (The_Game));

   function Base (I, Fld : Integer) return Integer is
   begin
      if I < 1 or else I > AC.Game.Bases (The_Game)
        or else Fld not in AC.Game.Base_Field
      then
         return 0;
      end if;
      return AC.Game.Base_Value (The_Game, I, Fld);
   end Base;


   function Research (Slot, Fld : Integer) return Integer is
   begin
      if Slot < 0 or else Slot >= AC.Game.Factions (The_Game)
        or else Fld not in AC.Game.Research_Field
      then
         return -2;
      end if;
      return AC.Game.Research (The_Game, Slot, Fld);
   end Research;

   function Advance_Count return Integer is (AC.Game.Advance_Count);

   function Farmed (Tile : Integer) return Integer is
     (if not AC.Game.Landed (The_Game) or else Tile not in 0 .. The_Map.Count - 1 then -1
      elsif AC.Game.Farmed (The_Game, Tile) then 1 else 0);

   function Mined (Tile : Integer) return Integer is
     (if not AC.Game.Landed (The_Game) or else Tile not in 0 .. The_Map.Count - 1 then -1
      elsif AC.Game.Mined (The_Game, Tile) then 1 else 0);

   function Ruin (Tile : Integer) return Integer is
     (if not AC.Game.Landed (The_Game) or else Tile not in 0 .. The_Map.Count - 1 then -1
      elsif AC.Game.Ruin (The_Game, Tile) then 1 else 0);

   function War (Slot, Fld : Integer) return Integer is
   begin
      if not AC.Game.Landed (The_Game) or else Slot < 0 or else Slot >= AC.Game.Factions (The_Game)
        or else Fld not in AC.Game.War_Field
      then
         return -2;
      end if;
      return AC.Game.War (The_Game, Slot, Fld);
   end War;

   function Advance (K, Fld : Integer) return Integer is
   begin
      if K not in AC.Game.Advance then
         return -2;
      end if;
      case Fld is
         when 0 => return AC.Game.Prereq (K, 1);
         when 1 => return AC.Game.Prereq (K, 2);
         when 2 =>
            if AC.Game.Landed (The_Game)
              and then AC.Game.Player_Of (The_Game) < AC.Game.Factions (The_Game)
              and then AC.Game.Open (The_Game, AC.Game.Player_Of (The_Game), K)
            then
               return 1;
            end if;
            return 0;
         when others => return -2;
      end case;
   end Advance;

   function Fog (Slot, Tile : Integer) return Integer is
   begin
      if not AC.Game.Landed (The_Game)
        or else Slot < 0 or else Slot >= AC.Game.Factions (The_Game)
      then
         return -1;
      end if;
      return AC.Game.Fog (The_Game, Slot, Tile);
   end Fog;

   function Fog_Count (Slot : Integer) return Integer is
   begin
      if not AC.Game.Landed (The_Game)
        or else Slot < 0 or else Slot >= AC.Game.Factions (The_Game)
      then
         return 0;
      end if;
      return AC.Game.Fog_Count (The_Game, Slot);
   end Fog_Count;

   function Set_Start_Seed (Seed : Integer) return Integer is
   begin
      if AC.Game.Landed (The_Game) then
         return -1;
      end if;
      AC.Game.Set_Start_Seed (The_Game, Seed);
      return 0;
   end Set_Start_Seed;

   function Start_Seed return Integer is (AC.Game.Start_Seed_Of (The_Game));

   function Set_Offworld (Slot, On : Integer) return Integer is
   begin
      if Slot < 0 or else Slot >= AC.Game.Factions (The_Game) or else On not in 0 .. 1 then
         return -1;
      end if;
      AC.Game.Set_Offworld (The_Game, Slot, On = 1);
      return 0;
   end Set_Offworld;

   function Offworld (Slot : Integer) return Integer is
     (if Slot < 0 or else Slot >= AC.Game.Factions (The_Game) then -1
      elsif AC.Game.Offworld (The_Game, Slot) then 1 else 0);

end AC.API;
