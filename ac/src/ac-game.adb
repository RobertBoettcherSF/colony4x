with AC.Hash;

package body AC.Game is

   procedure Push_Event (G : in out State; Kind : Event_Kind; A, B : Integer) is
   begin
      if G.Ev_Used < Event_Capacity then
         G.Ev_Used := G.Ev_Used + 1;
         G.Ev (G.Ev_Used) := (Turn => G.Turn, Kind => Kind, A => A, B => B);
      elsif G.Ev_Dropped < Natural'Last then
         G.Ev_Dropped := G.Ev_Dropped + 1;
      end if;
   end Push_Event;

   procedure Start (G : out State; Seed : Integer;
                    Rules : AC.Setup.Rule_Bits := AC.Setup.Standard_Rules) is
   begin
      G.Seed := Seed;
      G.Rules := Rules;
      AC.Random.Reset (G.Rng, Seed);
      G.Turn := 1;
      G.Log := [others => <>];
      G.Log_Used := 0;
      G.Ev := [others => <>];
      G.Ev_Used := 0;
      G.Ev_Dropped := 0;
      Push_Event (G, Ev_Game_Started, Seed, 0);
   end Start;

   procedure Do_End_Turn (G : in out State; Result : out Result_Code) is
   begin
      if G.Turn = Turn_Number'Last then
         Result := Err_Turn_Limit;
      else
         G.Turn := G.Turn + 1;
         Push_Event (G, Ev_Turn_Ended, G.Turn, 0);
         Result := OK;
      end if;
   end Do_End_Turn;

   procedure Act
     (G : in out State; Code, A, B, C : Integer; Result : out Result_Code) is
      At_Turn : constant Turn_Number := G.Turn;
   begin
      if G.Log_Used = Log_Capacity then
         Result := Err_Log_Full;
         Push_Event (G, Ev_Action_Refused, Code, Result);
         return;
      end if;
      case Code is
         when Act_End_Turn =>
            if A /= 0 or else B /= 0 or else C /= 0 then
               Result := Err_Bad_Argument;
            else
               Do_End_Turn (G, Result);
            end if;
         when others =>
            Result := Err_Unknown_Code;
      end case;
      if Result /= OK then
         Push_Event (G, Ev_Action_Refused, Code, Result);
      end if;
      G.Log_Used := G.Log_Used + 1;
      G.Log (G.Log_Used) :=
        (Turn => At_Turn, Code => Code, A => A, B => B, C => C, Result => Result);
   end Act;

   function Turn (G : State) return Turn_Number is (G.Turn);
   function Seed_Of (G : State) return Integer is (G.Seed);
   function Rules_Of (G : State) return AC.Setup.Rule_Bits is (G.Rules);
   function Rng_State (G : State) return U32 is (G.Rng.State);
   function Actions (G : State) return Log_Count is (G.Log_Used);

   function Log_Value (G : State; I : Log_Index; F : Log_Field) return Integer is
      E : constant Log_Entry := G.Log (I);
   begin
      case F is
         when Field_Turn   => return E.Turn;
         when Field_Code   => return E.Code;
         when Field_A      => return E.A;
         when Field_B      => return E.B;
         when Field_C      => return E.C;
         when Field_Result => return E.Result;
      end case;
   end Log_Value;

   function Events (G : State) return Event_Count is (G.Ev_Used);
   function Events_Dropped (G : State) return Natural is (G.Ev_Dropped);

   function Event_Value (G : State; I : Event_Index; F : Event_Field) return Integer is
      E : constant Event_Entry := G.Ev (I);
   begin
      case F is
         when 0 => return E.Turn;
         when 1 => return E.Kind;
         when 2 => return E.A;
         when 3 => return E.B;
      end case;
   end Event_Value;

   procedure Clear_Events (G : in out State) is
   begin
      G.Ev_Used := 0;
   end Clear_Events;

   function Hash (G : State) return U32 is
      H : U32 := AC.Hash.Offset_Basis;
   begin
      AC.Hash.Add_Char (H, '[');
      AC.Hash.Add_U32 (H, G.Rng.State);
      AC.Hash.Add_Char (H, ',');
      AC.Hash.Add_Int (H, G.Turn);
      AC.Hash.Add_Char (H, ',');
      AC.Hash.Add_Int (H, G.Log_Used);
      AC.Hash.Add_Char (H, ',');
      AC.Hash.Add_Int (H, G.Rules);
      AC.Hash.Add_Char (H, ']');
      return H;
   end Hash;

end AC.Game;
