--  AC.Game.Brain: the machine brain (v0.29.1; design doc section 22). One chooser for Auto, every machine side, a base's own pick and the
--  player's Pick for me. Each option has a fitness, an integer: the weight of the rule that proposes it plus terms. The weights are
--  TESTING BASELINE (retune before release): a rule's weight falls by Rule_Step with its rank, so the old priority order is kept as numbers
--  and a term of less than Rule_Step moves an option inside its rank, one of more moves it past the next rules. Integer'First marks an
--  option that is not allowed now. Information is the side's own: its bases and units, and creatures only where Sees_Beast says it sees them.
separate (AC.Game)
package body Brain is

   Rule_Top  : constant := 3000;
   Rule_Step : constant := 100;
   function Weight (Rank : Natural) return Integer is (Rule_Top - Rule_Step * Rank);

   --  v0.29.2 terms. Near_Riot: the base has restless citizens and no more content ones than restless (one more would make it riot or it riots). Unrest: one base in five of the side riots. Threat: a rival
   --  unit at war with the side that the side sees now within three steps of the base, or a base that was raided.
   function Near_Riot (G : State; Bi : Base_Index) return Boolean is
     (Restless_Bare (G, Bi) >= 1 and then Restless_Bare (G, Bi) >= Inspired_Of (G, Bi));

   function Unrest (G : State; Slot : Faction_Index) return Boolean is
      Riots, Own : Natural := 0;
   begin
      for I in 1 .. G.B_N loop
         if G.B (I).Faction = Slot then
            Own := Own + 1;
            if Riots_Now (G, I) then
               Riots := Riots + 1;
            end if;
         end if;
      end loop;
      return Riots >= 1 and then Riots * 5 >= Own;
   end Unrest;

   Threat_Reach : constant := 2;
   function Threat (G : State; Bi : Base_Index) return Boolean is
      Slot : constant Faction_Index := G.B (Bi).Faction;
   begin
      if G.B (Bi).Hits > 0 and then G.Turn <= G.B (Bi).Raided + 2 * Side_Raid_Gap then
         return True;
      end if;
      for I in 1 .. G.U_N loop
         if G.U (I).Alive and then Armed (G.U (I).Kind) and then At_War (G, Slot, G.U (I).Faction)
           and then Dist (G, G.U (I).X, G.U (I).Y, G.B (Bi).X, G.B (Bi).Y) <= Threat_Reach
           and then Visible (G, Slot, Tile (G, G.U (I).X, G.U (I).Y))
         then
            return True;
         end if;
      end loop;
      return False;
   end Threat;

   --  builds: the rules in their order (rank 1 first); a rule that fires gives its kind its weight, a kind keeps its best
   function Build_Table_Of (G : State; Bi : Base_Index) return Build_Table is
      T : Build_Table := [others => Integer'First];
      Slot : constant Faction_Index := G.B (Bi).Faction;
      Scouts, Own, Pods, Sea_Pods, Sea_Own : Natural := 0;
      Sea_Want : Boolean;
      Gear : constant Boolean := Workers_Alive (G, Slot) > 0;   --  v0.28.4: workers do the field works
      Rover : constant Boolean := Bit_Set (G.Side (Slot).Known, Adv_Rover);
      Scout_Kind : constant Build_Kind := (if Rover then Kind_Rover else Kind_Scout);

      procedure Propose (K : Build_Kind; Rank : Natural) is
      begin
         if Weight (Rank) > T (K) then
            T (K) := Weight (Rank);
         end if;
      end Propose;

      procedure Propose_Fit (K : Build_Kind; Fit : Integer) is
      begin
         if Fit > T (K) then
            T (K) := Fit;
         end if;
      end Propose_Fit;

      --  the first facility of From .. To the base can build and the side can carry
      procedure Propose_First (From, To : Integer; Rank : Natural; Only_Fac : Boolean := False) is
      begin
         for K in From .. To loop
            if (not Only_Fac or else Is_Fac (K)) and then Can_Fac (G, Bi, K) and then Fac_Ok (G, Slot, K, Bi) then
               Propose (K, Rank);
               return;
            end if;
         end loop;
      end Propose_First;
   begin
      for I in 1 .. G.U_N loop
         if G.U (I).Alive and then G.U (I).Faction = Slot then
            if Armed (G.U (I).Kind) then
               Scouts := Scouts + 1;
            elsif G.U (I).Kind = Kind_Pod then
               Pods := Pods + 1;
            elsif G.U (I).Kind = Kind_Sea_Pod then
               Pods := Pods + 1;
               Sea_Pods := Sea_Pods + 1;
            end if;
         end if;
      end loop;
      Own := Own_Bases (G, Slot);
      --  1  v0.27.4: a base whose citizens would riot builds a Lantern Hall before anything else
      if Can_Fac (G, Bi, Fac_Hall) and then Restless_Bare (G, Bi) > Inspired_Of (G, Bi)
        and then (Fac_Ok (G, Slot, Fac_Hall, Bi) or else Hall_Reserve_Ok (G, Slot))
      then
         Propose (Fac_Hall, 1);
      end if;
      --  1c v0.29.2 defence: a base that was raided, or has an enemy unit it sees within three steps, and nobody armed at home builds a guard
      --  (an armed unit at home also calms one citizen; tried as a rule for rioting bases it kept scouts at home and the sides stopped meeting)
      if Armed_Home (G, Bi) = 0 and then Room_For_Unit (G, Bi) and then Threat (G, Bi) then
         Propose_Fit (Scout_Kind, Weight (4) - 50);   --  after the Filter Marsh, before the worker
      end if;
      --  2  v0.27.7: a base with a wild beast it sees close and no armed unit at home builds one first
      if Armed_Home (G, Bi) = 0 and then Sees_Beast (G, Slot, G.B (Bi).X, G.B (Bi).Y, Wild_Guard_Reach) and then Room_For_Unit (G, Bi) then
         Propose (Scout_Kind, 2);
      end if;
      --  3  v0.27.8: no scout left and land unseen nearby: this base builds one
      if Scouts = 0 and then Scout_Base (G, Slot) = Bi then
         Propose (Scout_Kind, 3);
      end if;
      --  4  v0.27.6: a base that pollutes (the care chance or more) builds its Filter Marsh
      if Can_Fac (G, Bi, Fac_Marsh) and then Pollution_Chance (G, Bi) >= Pollute_Care and then Fac_Ok (G, Slot, Fac_Marsh, Bi) then
         Propose (Fac_Marsh, 4);
      end if;
      --  5  v0.28.4: a worker (v0.29.4: up to the ones it wants, and one for each full four bases)
      if G.B (Bi).Size >= 3 and then Workers_Alive (G, Slot) + Workers_Building (G, Slot, Bi) < Workers_Target (G, Slot)
        and then Room_For_Unit (G, Bi) and then Land_To_Improve (G, Bi)
        and then (G.Side (Slot).Idled = 0 or else G.Turn >= G.Side (Slot).Idled + Worker_Hold)
      then
         Propose (Kind_Worker, 5);
      end if;
      --  6  blight around the base calls for field works
      if Blighted_Around (G, Bi) > 0 and then Works_Tile (G, Bi) >= 0 and then not Gear then
         Propose (Kind_Works, 6);
      end if;
      --  7  v0.27.2: where a faction trait lowers the limit the ring comes before the extra scouts
      if G.Side (Slot).Cut > 0 and then G.B (Bi).Size >= Pop_Limit (G, Bi) - 1 and then not Near_Riot (G, Bi) then
         Propose_First (Fac_Ring, Fac_Terraces, 7);   --  (v0.29.2 growth: not on a base near a riot, it would only hold more restless)
      end if;
      --  8  v0.27.3: a base that would not feed its citizens (or never grow) improves its food tiles first
      if Food_Rate (G, Bi) < Food_Margin and then Works_Pick (G, Bi) >= 0 then
         Propose (Kind_Works, 8);
      end if;
      --  9  scouts while there are few
      if (Scouts < 1 + Own / 3 or else G.B_N = Max_Bases) and then Room_For_Unit (G, Bi) then
         Propose (Scout_Kind, 9);
      end if;
      --  10 v0.26.9: a base at (or one short of) its size limit builds what lifts it first (a ring, then a high terraces)
      if G.B (Bi).Size >= Pop_Limit (G, Bi) - 1 and then not Near_Riot (G, Bi) then
         Propose_First (Fac_Ring, Fac_Terraces, 10);
      end if;
      --  11 the basic facilities from size 3
      if G.B (Bi).Size >= 3 then
         Propose_First (Fac_Greenhouse, Fac_Study_Hall, 11);
      end if;
      --  12 v0.28.6 the first wave of facilities
      declare
         Wave : constant Integer := Wave_Pick (G, Bi);
      begin
         if Wave >= 0 then
            Propose (Wave, 12);
         end if;
      end;
      --  13 v0.25.8: from size 4 a base improves the tiles it works before it sends out more pods
      if G.B (Bi).Size >= 4 and then Works_Pick (G, Bi) >= 0 and then not Gear then
         Propose (Kind_Works, 13);
      end if;
      --  14 v0.26.7: while enough pods are out already, the base improves its tiles instead of sending more
      if Pods >= 1 + Own / 3 and then Works_Pick (G, Bi) >= 0 then
         Propose (Kind_Works, 14);
      end if;
      --  15 .. 17 v0.27.4: well past the sprawl limit no more settlers: what its bases can use, field works, scouts
      --  v0.29.2 slow founding: with unrest in the side the brake is on from the sprawl limit, not two bases past it
      if Sprawl_Excess (G, Slot) >= (if Unrest (G, Slot) then 1 else Sprawl_Brake) or else (Unrest (G, Slot) and then Own >= 2 + Sprawl_Limit (G) / 2) then
         Propose_First (Fac_Greenhouse, Fac_Hall, 15, Only_Fac => True);
         if Works_Pick (G, Bi) >= 0 and then not Gear then
            Propose (Kind_Works, 16);
         end if;
         if Scouts < 2 + Own / 2 and then Room_For_Unit (G, Bi) then
            Propose (Scout_Kind, 17);
         end if;
      end if;
      --  18 v0.27.5: no room to support another unit
      if not Room_For_Unit (G, Bi) and then Works_Pick (G, Bi) >= 0 then
         Propose (Kind_Works, 18);
      end if;
      --  19 v0.27.8: a pod of this side just gave up: no new pod for Pod_Hold turns, the base improves its tiles instead
      if G.Side (Slot).Gave_Up > 0 and then G.Turn < G.Side (Slot).Gave_Up + Pod_Hold and then Works_Tile (G, Bi) >= 0 then
         Propose (Kind_Works, 19);
      end if;
      --  20 otherwise a settler pod
      Propose (Kind_Pod, 20);
      --  21 v0.29.6 sea expansion: a base that may launch a sea pod and sees a free sea site near it wants one while its side has
      --  fewer than 1 + Own / 8 sea pods out or on order. A sea base sends sea pods where it would send pods and makes no land units;
      --  a coastal land base sends a sea pod instead of a pod when no free land site is near it or when fewer than a third of its
      --  side's bases stand at sea
      for B in 1 .. G.B_N loop
         if G.B (B).Faction = Slot then
            if Sea_Base (G, B) then
               Sea_Own := Sea_Own + 1;
            end if;
            if B /= Bi and then G.B (B).Build = Kind_Sea_Pod then
               Sea_Pods := Sea_Pods + 1;
            end if;
         end if;
      end loop;
      --  v0.30.1: a side whose bases all stand at sea (a sea people) has no other room to settle, so it keeps up to 1 + Own / 2 sea
      --  pods out or on order
      Sea_Want := Base_Can_Make (G, Bi, Kind_Sea_Pod) and then Sea_Pods < 1 + Own / (if Sea_Own = Own then 2 else 8)
        and then T (Kind_Pod) > Integer'First and then T (Kind_Pod) < Integer'Last
        and then Site_Within (G, G.B (Bi).X, G.B (Bi).Y, Sea => True);
      if Sea_Base (G, Bi) then
         T (Kind_Sea_Pod) := (if Sea_Want then T (Kind_Pod) else Integer'First);
         T (Kind_Pod) := Integer'First;
         T (Kind_Scout) := Integer'First;
         T (Kind_Rover) := Integer'First;
         T (Kind_Worker) := Integer'First;
      elsif Sea_Want
        and then (not Site_Within (G, G.B (Bi).X, G.B (Bi).Y, Sea => False) or else 3 * Sea_Own < Own)
      then
         T (Kind_Sea_Pod) := T (Kind_Pod) + 1;
      end if;
      return T;
   end Build_Table_Of;

   --  advances: the rules in their order; every open advance is a candidate in the AI's own order (v0.26 on), the Dwelling Ring
   --  chain of a side whose bases hold fewer citizens comes first (v0.27.2), the Lantern Hall advance of a side with rioting bases (or
   --  from the calm level) before that (v0.28.5)
   --  v0.29.6: a base of the side stands on the coast with a free sea site near it
   function Sea_Room (G : State; Slot : Faction_Index) return Boolean is
     (for some B in 1 .. G.B_N =>
        G.B (B).Faction = Slot and then Coastal (G, G.B (B).X, G.B (B).Y)
        and then Site_Within (G, G.B (B).X, G.B (B).Y, Sea => True));

   function Adv_Table_Of (G : State; Slot : Faction_Index) return Adv_Table is
      T : Adv_Table := [others => Integer'First];
      Bits : constant Natural := G.Side (Slot).Known;
      N : Natural := 0;
      Calm : constant Integer := (if G.Level >= Calm_Level or else Side_Riots (G, Slot) then Toward (Bits, Adv_Hall) else -1);
      type Ring_Chain is array (1 .. 3) of Integer;
      Chain : constant Ring_Chain := [Prereq (Adv_Ring, 1), Prereq (Adv_Ring, 2), Adv_Ring];
   begin
      for A of AI_Order loop
         N := N + 1;
         if Is_Open (Bits, A) then
            T (A) := Weight (3) - N;
         end if;
      end loop;
      if G.Side (Slot).Cut > 0 then
         for A of Chain loop
            if A >= 0 and then Is_Open (Bits, A) then
               T (A) := Integer'Max (T (A), Weight (2));
               exit;
            end if;
         end loop;
      end if;
      --  v0.29.6: a side with a coastal base and open sea near it wants Float Craft as soon as it is open (ahead of the Dwelling
      --  Ring chain, after the calm advance)
      if Is_Open (Bits, Adv_Hull) and then Sea_Room (G, Slot) then
         T (Adv_Hull) := Integer'Max (T (Adv_Hull), Weight (2) + 1);
      end if;
      if Calm >= 0 then
         T (Calm) := Integer'Max (T (Calm), Weight (1));
      end if;
      return T;
   end Adv_Table_Of;

   --  a tile job: the class of the job (lower is more wanted) and the distance; a nearer job of the same class wins (v0.29.4: cleaning
   --  blight, job 0, leads the other jobs of its class by Blight_Lead steps: blight hurts the tile's yield and the planet's mood)
   Job_Top : constant := 10_000;
   Blight_Lead : constant := 50;
   function Job_Score (Cls, D : Natural; Job : Integer) return Integer is
     (Job_Top - 100 * Cls - D + (if Job = 0 then Blight_Lead else 0));

   --  the reserve a side keeps when it buys a build: 50 energy, or the upkeep bill of one turn when that is more (a reserve under the bill
   --  sells a facility at random, and one sold Dwelling Ring leaves a base above its size limit)
   Reserve_Base : constant := 50;
   function Keep_Reserve (G : State; Slot : Faction_Index) return Natural is (Natural'Max (Reserve_Base, Upkeep_Bill (G, Slot)));

end Brain;
