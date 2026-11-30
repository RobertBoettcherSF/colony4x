with AC.Hash;
with AC.Random;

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

end AC.API;
