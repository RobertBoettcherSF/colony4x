--  v0.28.0 test objects for the save and load checks: kept at library level (not on the stack), they are large.
with AC.Faction_File;
with AC.Game;
with AC.Map;
with AC.Rules;
with AC.Save;
with AC.Setup;

package Save_Objs is
   Blob : AC.Rules.Byte_Array (0 .. AC.Save.Capacity - 1) := [others => 0];
   G_A, G_B : AC.Game.State;
   Map_L : AC.Map.Map_State;
   Rules_L : AC.Rules.Rule_Set;
   Fac_L : AC.Faction_File.File_Info;
   Flow_L, Flow_S : AC.Setup.Flow;
   Lineup_L : AC.Game.Faction_Id_Array := [others => 0];
end Save_Objs;
