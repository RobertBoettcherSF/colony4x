--  Native check (runs with contracts on, -gnata). Prints the canonical
--  lines that tools/js_oracle.mjs (game.js) and tools/wasm_check.mjs
--  (the wasm build) must reproduce exactly, then a small smoke.
--  Usage: ac_check oracle | ac_check game

with Ada.Command_Line;
with Ada.Text_IO;
with AC;
with AC.Game;
with AC.Hash;
with AC.Random;

procedure AC_Check is
   use Ada.Text_IO;
   use type AC.U32;

   Seeds : constant array (1 .. 5) of Integer := [1, 7919, -5, 2_147_483_647, 0];
   Draws : constant := 10_000;

   function Hex (V : AC.U32) return String is
      D : constant String := "0123456789abcdef";
      S : String (1 .. 8);
      R : AC.U32 := V;
      First : Positive := 8;
   begin
      for I in reverse S'Range loop
         S (I) := D (Natural (R mod 16) + 1);
         R := R / 16;
         if S (I) /= '0' then
            First := I;
         end if;
      end loop;
      return S (First .. 8);
   end Hex;

   function Img (V : Integer) return String is
      S : constant String := Integer'Image (V);
   begin
      return (if V < 0 then S else S (S'First + 1 .. S'Last));
   end Img;

   function U_Img (V : AC.U32) return String is
      S : constant String := AC.U32'Image (V);
   begin
      return S (S'First + 1 .. S'Last);
   end U_Img;

   --  game.js keeps S.rs as a signed 32-bit number.
   function Signed (V : AC.U32) return Integer is
     (if V < 2 ** 31 then Integer (V)
      else Integer (Long_Long_Integer (V) - 2 ** 32));

   procedure Oracle is
      G : AC.Random.Generator;
      V : AC.U32;
      B : Natural;
      N : Positive;
   begin
      for S of Seeds loop
         AC.Random.Reset (G, S);
         for I in 1 .. Draws loop
            AC.Random.Next (G, V);
            Put_Line ("R " & Img (S) & " " & Img (I) & " " & U_Img (V));
         end loop;
         AC.Random.Reset (G, S);
         for I in 1 .. Draws loop
            N := 1 + (I * 37) mod 1009;
            AC.Random.Below (G, N, B);
            Put_Line ("B " & Img (S) & " " & Img (I) & " " & Img (N) & " " & Img (B));
         end loop;
         AC.Random.Reset (G, S);
         for I in 1 .. Draws loop
            AC.Random.Next (G, V);
            Put_Line ("H " & Img (S) & " " & Img (I) & " "
                      & Hex (AC.Hash.Colony_Empty_State (Signed (G.State))));
         end loop;
      end loop;
   end Oracle;

   G1, G2 : AC.Game.State;

   procedure Play (G : in out AC.Game.State; Seed : Integer) is
      R : AC.Result_Code;
   begin
      AC.Game.Start (G, Seed);
      for T in 1 .. 25 loop
         AC.Game.Act (G, AC.Act_End_Turn, 0, 0, 0, R);
         pragma Assert (R = AC.OK);
      end loop;
      AC.Game.Act (G, 99, 0, 0, 0, R);
      pragma Assert (R = AC.Err_Unknown_Code);
      AC.Game.Act (G, AC.Act_End_Turn, 1, 0, 0, R);
      pragma Assert (R = AC.Err_Bad_Argument);
   end Play;

   procedure Game_Lines is
      R : AC.Result_Code;
   begin
      for S of Seeds loop
         Play (G1, S);
         pragma Assert (AC.Game.Turn (G1) = 26);
         pragma Assert (AC.Game.Actions (G1) = 27);
         --  Replay the log into a second game: same hash.
         AC.Game.Start (G2, AC.Game.Seed_Of (G1));
         for I in 1 .. AC.Game.Actions (G1) loop
            AC.Game.Act
              (G2,
               AC.Game.Log_Value (G1, I, AC.Game.Field_Code),
               AC.Game.Log_Value (G1, I, AC.Game.Field_A),
               AC.Game.Log_Value (G1, I, AC.Game.Field_B),
               AC.Game.Log_Value (G1, I, AC.Game.Field_C), R);
            pragma Assert (R = AC.Game.Log_Value (G1, I, AC.Game.Field_Result));
         end loop;
         pragma Assert (AC.Game.Hash (G1) = AC.Game.Hash (G2));
         Put_Line ("G " & Img (S)
                   & " turn=" & Img (AC.Game.Turn (G1))
                   & " actions=" & Img (AC.Game.Actions (G1))
                   & " events=" & Img (AC.Game.Events (G1))
                   & " dropped=" & Img (AC.Game.Events_Dropped (G1))
                   & " hash=" & Hex (AC.Game.Hash (G1))
                   & " replay=ok");
      end loop;
   end Game_Lines;

begin
   if Ada.Command_Line.Argument_Count = 1
     and then Ada.Command_Line.Argument (1) = "oracle"
   then
      Oracle;
   else
      Game_Lines;
   end if;
end AC_Check;
