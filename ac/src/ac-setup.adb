with AC.Hash;
with AC.Faction_File.Builtin;

package body AC.Setup is

   function Items (S : Screen) return Natural is
     (case S is
         when Scr_Title      => 7,
         when Scr_Map_Menu   => 5,
         when Scr_Size       => 6,
         when Scr_Ocean | Scr_Erosion | Scr_Life | Scr_Clouds => 3,
         when Scr_Difficulty => 6,
         when Scr_Rules      => 3,
         when Scr_Factions   => Fac_Items,
         when Scr_Planetfall => 1,   --  OK
         when Scr_Game       => 0,
         when Scr_Custom_Rules => Rule_Count + 2,   --  toggles, Standard, OK
         when Scr_Name       => Name_Items);

   function Has (C : Caps; Bit : Integer) return Boolean is
     ((C / Bit) mod 2 = 1);

   function Open (F : Flow; C : Caps; I : Integer) return Boolean is
   begin
      if I < 0 or else I >= Items (F.Scr) then
         return False;
      end if;
      case F.Scr is
         when Scr_Title =>
            return I in Title_Start | Title_Quick | Title_Exit;
         when Scr_Map_Menu =>
            return (case I is
                       when Map_Random | Map_Custom => True,
                       when Map_Planet => Has (C, Cap_Planet),
                       when Map_Huge   => Has (C, Cap_Huge),
                       when others     => False);
         when Scr_Size =>
            return I /= Size_Custom;
         when Scr_Rules =>
            return I /= Rules_Current or else Has (C, Cap_Rules);
         when others =>
            return True;
      end case;
   end Open;

   function Default_Item (F : Flow; C : Caps) return Item is
      Want : constant Integer :=
        (case F.Scr is
            when Scr_Title      => Title_Start,
            when Scr_Map_Menu   => Map_Random,
            when Scr_Size       => F.Setup.Size,
            when Scr_Ocean      => F.Setup.Ocean,
            when Scr_Erosion    => F.Setup.Erosion,
            when Scr_Life       => F.Setup.Life,
            when Scr_Clouds     => F.Setup.Clouds,
            when Scr_Difficulty => F.Setup.Difficulty,
            when Scr_Rules      => F.Setup.Rules,
            when Scr_Custom_Rules => Rule_Item_OK,
            when Scr_Factions   => Fac_OK,
            when others         => 0);
   begin
      if Open (F, C, Want) or else Items (F.Scr) = 0 then
         return (if Items (F.Scr) = 0 then 0 else Want);
      end if;
      for I in 0 .. Items (F.Scr) - 1 loop
         if Open (F, C, I) then
            return I;
         end if;
      end loop;
      return 0;
   end Default_Item;

   procedure Reset (F : out Flow; Last : Game_Setup) is
   begin
      F := (Scr => Scr_Title, Quick => False, Setup => Last,
            Random => False, Info => False, Seed => 0);
   end Reset;

   procedure Choose (F : in out Flow; C : Caps; I : Integer; R : out Choose_Result) is
   begin
      if I < 0 or else I >= Items (F.Scr) then
         R := R_Bad;
         return;
      elsif not Open (F, C, I) then
         R := R_Closed;
         return;
      end if;
      R := R_Next;
      case F.Scr is
         when Scr_Title =>
            if I = Title_Exit then
               R := R_Exit;
            elsif I = Title_Quick then
               --  The last game's setup, as far as this browser still
               --  has what it needs.
               if F.Setup.Map = Map_Planet and then not Has (C, Cap_Planet) then
                  F.Setup.Map := Map_Random;
               elsif F.Setup.Map = Map_Huge and then not Has (C, Cap_Huge) then
                  F.Setup.Map := Map_Random;
               end if;
               if F.Setup.Rules = Rules_Current and then not Has (C, Cap_Rules) then
                  F.Setup.Rules := Rules_Standard;
               end if;
               F.Quick := True;
               F.Scr := Scr_Planetfall;
            else
               F.Quick := False;
               F.Scr := Scr_Map_Menu;
            end if;
         when Scr_Map_Menu =>
            F.Setup.Map := I;
            if I in Map_Random | Map_Custom then
               F.Scr := Scr_Size;
            else
               F.Scr := Scr_Difficulty;
            end if;
            if I = Map_Random then
               --  Make Random Map asks only for the size: the rest are
               --  the average settings.
               F.Setup.Ocean := 1;
               F.Setup.Erosion := 1;
               F.Setup.Life := 1;
               F.Setup.Clouds := 1;
            end if;
         when Scr_Size =>
            F.Setup.Size := I;
            F.Scr := (if F.Setup.Map = Map_Custom then Scr_Ocean else Scr_Difficulty);
         when Scr_Ocean =>
            F.Setup.Ocean := I;
            F.Scr := Scr_Erosion;
         when Scr_Erosion =>
            F.Setup.Erosion := I;
            F.Scr := Scr_Life;
         when Scr_Life =>
            F.Setup.Life := I;
            F.Scr := Scr_Clouds;
         when Scr_Clouds =>
            F.Setup.Clouds := I;
            F.Scr := Scr_Difficulty;
         when Scr_Difficulty =>
            F.Setup.Difficulty := I;
            F.Scr := Scr_Rules;
         when Scr_Rules =>
            F.Setup.Rules := I;
            F.Scr := (if I = Rules_Custom then Scr_Custom_Rules else Scr_Factions);
         when Scr_Custom_Rules =>
            if I < Rule_Count then
               F.Setup.Game_Rules := Toggle (F.Setup.Game_Rules, I);
            elsif I = Rule_Item_Standard then
               F.Setup.Game_Rules := Standard_Rules;
            else
               F.Scr := Scr_Factions;
            end if;
         when Scr_Factions =>
            case I is
               when Fac_OK =>
                  if F.Random then
                     F.Setup.Faction := F.Setup.Factions (Random_Slot (F.Seed));
                  elsif not In_Lineup (F.Setup.Factions, F.Setup.Faction) then
                     F.Setup.Faction := F.Setup.Factions (0);
                  end if;
                  F.Info := False;
                  --  Enter Your Name starts from the leader's own name
                  --  and gender; the host may then put back a typed one.
                  F.Setup.Leader_Gender := Leader_Gender_Of (F.Setup.Faction);
                  F.Setup.Own_Name := False;
                  F.Scr := Scr_Name;
               when Fac_Cancel =>
                  F.Info := False;
                  F.Random := False;
                  F.Scr := Scr_Title;
               when Fac_Selected => F.Random := False;
               when Fac_Random   => F.Random := True;
               when Fac_Info     => F.Info := not F.Info;
               when Fac_Name     => null;   --  the host asks for the names
               when others =>
                  F.Setup.Faction := F.Setup.Factions (I - Fac_Slot_0);
                  F.Random := False;
            end case;
         when Scr_Name =>
            case I is
               when Name_OK     => F.Scr := Scr_Planetfall;
               when Name_Cancel => F.Scr := Scr_Factions;
               when others      =>
                  F.Setup.Leader_Gender := (if F.Setup.Leader_Gender = Male then Female else Male);
            end case;
         when Scr_Planetfall =>
            F.Scr := Scr_Game;
         when Scr_Game =>
            R := R_Bad;   --  unreachable: no items
      end case;
   end Choose;

   procedure Back (F : in out Flow) is
   begin
      case F.Scr is
         when Scr_Title | Scr_Game => null;
         when Scr_Map_Menu => F.Scr := Scr_Title;
         when Scr_Size => F.Scr := Scr_Map_Menu;
         when Scr_Ocean | Scr_Erosion | Scr_Life | Scr_Clouds => F.Scr := Scr_Size;
         when Scr_Difficulty =>
            F.Scr := (case F.Setup.Map is
                         when Map_Random => Scr_Size,
                         when Map_Custom => Scr_Clouds,
                         when others     => Scr_Map_Menu);
         when Scr_Rules => F.Scr := Scr_Difficulty;
         when Scr_Custom_Rules => F.Scr := Scr_Rules;
         when Scr_Factions =>
            F.Scr := Scr_Rules;
            F.Info := False;
         when Scr_Name => F.Scr := Scr_Factions;
         when Scr_Planetfall =>
            F.Scr := (if F.Quick then Scr_Title else Scr_Name);
            F.Quick := False;
      end case;
   end Back;

   function Get (S : Game_Setup; Fld : Integer) return Integer is
     (case Fld is
         when F_Map        => S.Map,
         when F_Size       => S.Size,
         when F_Ocean      => S.Ocean,
         when F_Erosion    => S.Erosion,
         when F_Life       => S.Life,
         when F_Clouds     => S.Clouds,
         when F_Difficulty => S.Difficulty,
         when F_Rules      => S.Rules,
         when F_Faction    => S.Faction,
         when F_Game_Rules => S.Game_Rules,
         when F_Renamed    => S.Renamed,
         when F_Gender     => S.Leader_Gender,
         when F_Own_Name   => (if S.Own_Name then 1 else 0),
         when others       => S.Factions (Fld - F_Slot_0));

   procedure Set (S : in out Game_Setup; Fld : Integer; V : Integer; Ok : out Boolean) is
   begin
      Ok := True;
      case Fld is
         when F_Map        => Ok := V in Map_Kind;  if Ok then S.Map := V; end if;
         when F_Size       => Ok := V in Size_Kind; if Ok then S.Size := V; end if;
         when F_Ocean      => Ok := V in Setting;   if Ok then S.Ocean := V; end if;
         when F_Erosion    => Ok := V in Setting;   if Ok then S.Erosion := V; end if;
         when F_Life       => Ok := V in Setting;   if Ok then S.Life := V; end if;
         when F_Clouds     => Ok := V in Setting;   if Ok then S.Clouds := V; end if;
         when F_Difficulty => Ok := V in Difficulty_Level; if Ok then S.Difficulty := V; end if;
         when F_Rules      => Ok := V in Rules_Kind; if Ok then S.Rules := V; end if;
         when F_Faction    => Ok := V in Faction_Id; if Ok then S.Faction := V; end if;
         when F_Game_Rules => Ok := V in Rule_Bits; if Ok then S.Game_Rules := V; end if;
         when F_Renamed    => Ok := V in Name_Bits; if Ok then S.Renamed := V; end if;
         when F_Gender     => Ok := V in Gender; if Ok then S.Leader_Gender := V; end if;
         when F_Own_Name   => Ok := V in 0 | 1; if Ok then S.Own_Name := V = 1; end if;
         when others       =>
            --  Slots are set one by one (a stored lineup comes back this
            --  way); Valid_Setup checks that the seven are distinct.
            Ok := V in Faction_Id; if Ok then S.Factions (Fld - F_Slot_0) := V; end if;
      end case;
   end Set;

   function Valid_Setup (S : Game_Setup; C : Caps) return Boolean is
     ((S.Map /= Map_Planet or else Has (C, Cap_Planet))
      and then (S.Map /= Map_Huge or else Has (C, Cap_Huge))
      and then (S.Rules /= Rules_Current or else Has (C, Cap_Rules))
      and then Distinct (S.Factions)
      and then In_Lineup (S.Factions, S.Faction));

   procedure Swap (S : in out Game_Setup; At_Slot : Slot; F : Faction_Id) is
      Old : constant Faction_Id := S.Factions (At_Slot);
   begin
      for J in Slot loop
         if J /= At_Slot and then S.Factions (J) = F then
            S.Factions (J) := Old;
         end if;
      end loop;
      S.Factions (At_Slot) := F;
      if S.Faction = Old and then not In_Lineup (S.Factions, Old) then
         S.Faction := F;
      end if;
   end Swap;

   function Leader_Gender_Of (F : Faction_Id) return Gender is
     (AC.Faction_File.Builtin.Leader_Gender (F));

   function Random_Slot (Seed : Pick_Seed) return Slot is
      use type U32;
      H : U32 := AC.Hash.Offset_Basis;
   begin
      AC.Hash.Add_Int (H, Seed);
      return Slot (H mod Lineup_Size);
   end Random_Slot;

   function Hash (S : Game_Setup) return U32 is
      H : U32 := AC.Hash.Offset_Basis;
   begin
      for Fld in Field loop
         AC.Hash.Add_Int (H, Get (S, Fld));
      end loop;
      return H;
   end Hash;

end AC.Setup;
