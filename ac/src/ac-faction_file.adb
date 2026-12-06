with AC.Hash;

package body AC.Faction_File is

   use type AC.U8;
   subtype Span is AC.Rules.Span;

   Max_Digits : constant := 6;

   function Upper (B : U8) return U8 is
     (if B in 97 .. 122 then B - 32 else B);

   function Is_Space (B : U8) return Boolean is (B = 32 or else B = 9 or else B = 13);

   --  Keywords as fixed-width words, padded with spaces (a static table:
   --  no secondary stack, nothing to elaborate).
   subtype Word is String (1 .. 12);

   --  Does the span hold exactly the word W (W in capitals, padded)?
   function Is_Word (Text : AC.Rules.Byte_Array; S : Span; W : Word) return Boolean is
      N : Natural := 0;
   begin
      while N < W'Length and then W (W'First + N) /= ' ' loop
         N := N + 1;
      end loop;
      if N = 0 or else S.Len /= N or else S.Off > Text'Last or else S.Len > Text'Last - S.Off + 1 then
         return False;
      end if;
      for K in 0 .. S.Len - 1 loop
         if Upper (Text (S.Off + K)) /= Character'Pos (W (W'First + K)) then
            return False;
         end if;
      end loop;
      return True;
   end Is_Word;

   Keyword : constant array (Rule_Code) of Word :=
     [R_Unknown => "            ",
      R_Tech => "TECH        ",
      R_Morale => "MORALE      ",
      R_Psi => "PSI         ",
      R_Facility => "FACILITY    ",
      R_Research => "RESEARCH    ",
      R_Drone => "DRONE       ",
      R_Talent => "TALENT      ",
      R_Energy => "ENERGY      ",
      R_Interest => "INTEREST    ",
      R_Commerce => "COMMERCE    ",
      R_Population => "POPULATION  ",
      R_Hurry => "HURRY       ",
      R_Unit => "UNIT        ",
      R_Techcost => "TECHCOST    ",
      R_Sharetech => "SHARETECH   ",
      R_Terraform => "TERRAFORM   ",
      R_Social => "SOCIAL      ",
      R_Robust => "ROBUST      ",
      R_Immunity => "IMMUNITY    ",
      R_Impunity => "IMPUNITY    ",
      R_Penalty => "PENALTY     ",
      R_Fungnutrient => "FUNGNUTRIENT",
      R_Fungminerals => "FUNGMINERALS",
      R_Fungenergy => "FUNGENERGY  ",
      R_Commfreq => "COMMFREQ    ",
      R_Mindcontrol => "MINDCONTROL ",
      R_Fanatic => "FANATIC     ",
      R_Votes => "VOTES       ",
      R_Freeproto => "FREEPROTO   ",
      R_Aquatic => "AQUATIC     ",
      R_Alien => "ALIEN       ",
      R_Freefac => "FREEFAC     ",
      R_Revolt => "REVOLT      ",
      R_Nodrone => "NODRONE     ",
      R_Wormpolice => "WORMPOLICE  ",
      R_Freeabil => "FREEABIL    ",
      R_Probecost => "PROBECOST   ",
      R_Defense => "DEFENSE     ",
      R_Offense => "OFFENSE     ",
      R_Techshare => "TECHSHARE   ",
      R_Techsteal => "TECHSTEAL   "];

   Effect_Word : constant array (Effect_Code) of Word :=
     [E_None => "            ",
      E_Economy => "ECONOMY     ",
      E_Effic => "EFFIC       ",
      E_Support => "SUPPORT     ",
      E_Talent => "TALENT      ",
      E_Morale => "MORALE      ",
      E_Police => "POLICE      ",
      E_Growth => "GROWTH      ",
      E_Planet => "PLANET      ",
      E_Probe => "PROBE       ",
      E_Industry => "INDUSTRY    ",
      E_Research => "RESEARCH    "];

   function Rule_Of (Text : AC.Rules.Byte_Array; S : Span) return Rule_Code is
   begin
      for C in R_Tech .. Rule_Code'Last loop
         if Is_Word (Text, S, Keyword (C)) then
            return C;
         end if;
      end loop;
      return R_Unknown;
   end Rule_Of;

   function Effect_Of (Text : AC.Rules.Byte_Array; S : Span) return Effect_Code is
   begin
      for E in E_Economy .. Effect_Code'Last loop
         if Is_Word (Text, S, Effect_Word (E)) then
            return E;
         end if;
      end loop;
      return E_None;
   end Effect_Of;

   --  A whole span as a decimal integer with an optional sign.
   procedure Read_Int (Text : AC.Rules.Byte_Array; S : Span; V : out Integer; Ok : out Boolean)
   with Post => (if Ok then V in Param_Value)
   is
      P : Natural := S.Off;
      Neg : Boolean := False;
      N : Natural := 0;
      Count : Natural := 0;
   begin
      V := 0;
      Ok := False;
      if S.Len = 0 or else S.Off > Text'Last or else S.Len > Text'Last - S.Off + 1 then
         return;
      end if;
      if Text (P) = 45 or else Text (P) = 43 then   --  '-' or '+'
         Neg := Text (P) = 45;
         P := P + 1;
      end if;
      while P < S.Off + S.Len loop
         if Text (P) not in 48 .. 57 or else Count = Max_Digits then
            return;
         end if;
         N := N * 10 + Natural (Text (P) - 48);
         Count := Count + 1;
         P := P + 1;
      end loop;
      if Count = 0 then
         return;
      end if;
      V := (if Neg then -N else N);
      Ok := True;
   end Read_Int;

   procedure Add_Warn (F : in out File_Info; C : Warn_Code; Line, Field : Natural) is
   begin
      if F.Warn_N < Max_Warnings then
         F.Warn_N := F.Warn_N + 1;
         F.Warn (F.Warn_N) := (Code => C, Line => Line, Field => Field);
      elsif F.Warn_Dropped < Natural'Last then
         F.Warn_Dropped := F.Warn_Dropped + 1;
      end if;
   end Add_Warn;

   procedure Parse (Text : AC.Rules.Byte_Array; Len : Natural; F : out File_Info) is
      type Line_Nos is array (1 .. Max_Head_Lines) of Natural;
      Head_No  : Line_Nos := [others => 0];
      Part     : Integer range -1 .. Part_Id'Last := -1;
      Seen     : Boolean := False;
      Heads    : Natural := 0;
      Full     : Part_Flags := [others => False];
      Pos      : Natural := 0;
      Line_No  : Natural := 0;
      S, T, E, Q : Natural;

      procedure Split (L : Positive; A, B : Natural)
      with Pre => L <= Max_Head_Lines and then A <= B and then B <= Len
      is
         P : Natural := A;
         Fs, Fe : Natural;
         Over : Boolean := False;
      begin
         loop
            Fs := P;
            while P < B and then Text (P) /= 44 loop   --  ','
               P := P + 1;
            end loop;
            Fe := P;
            while Fs < Fe and then Is_Space (Text (Fs)) loop
               Fs := Fs + 1;
            end loop;
            while Fe > Fs and then Is_Space (Text (Fe - 1)) loop
               Fe := Fe - 1;
            end loop;
            --  A trailing comma ends the line without one more field.
            exit when P = B and then Fe = Fs and then F.Fields_N (L) > 0;
            if F.Fields_N (L) < Max_Fields then
               F.Fields_N (L) := F.Fields_N (L) + 1;
               F.Fields (L, F.Fields_N (L)) := (Off => Fs, Len => Fe - Fs);
            elsif not Over then
               Over := True;
               Add_Warn (F, W_Too_Many, Head_No (L), Max_Fields + 1);
            end if;
            exit when P >= B;
            P := P + 1;
         end loop;
      end Split;

      procedure Letter (Fld : Positive; V : Value_Id) is
         Sp : Span;
         C : U8;
      begin
         if Fld > F.Fields_N (1) then
            Add_Warn (F, W_Missing, Head_No (1), Fld);
            return;
         end if;
         Sp := F.Fields (1, Fld);
         C := (if Sp.Len > 0 and then Sp.Off <= Text'Last then Upper (Text (Sp.Off)) else 0);
         if C = 77 then        --  'M'
            F.Values (V) := 0;
         elsif C = 70 then     --  'F'
            F.Values (V) := 1;
         else
            Add_Warn (F, W_Bad_Value, Head_No (1), Fld);
         end if;
      end Letter;

      procedure Number (Fld : Positive; V : Value_Id; Lo, Hi : Integer) is
         X : Integer;
         Ok : Boolean;
      begin
         if Fld > F.Fields_N (1) then
            Add_Warn (F, W_Missing, Head_No (1), Fld);
            return;
         end if;
         Read_Int (Text, F.Fields (1, Fld), X, Ok);
         if Ok and then X in Lo .. Hi then
            F.Values (V) := X;
         else
            Add_Warn (F, W_Bad_Value, Head_No (1), Fld);
         end if;
      end Number;

      procedure Rules is
         K : Positive := 1;
         N : constant Field_Count := F.Fields_N (2);
         R : Rule_Entry;
         Ps : Span;
         X : Integer;
         Ok : Boolean;
         P : Natural;
         Signs : Integer range -4 .. 4;
      begin
         while K <= N loop
            R := (others => <>);
            R.Code := Rule_Of (Text, F.Fields (2, K));
            if R.Code = R_Unknown then
               Add_Warn (F, W_Unknown_Rule, Head_No (2), K);
            end if;
            if K = N then
               Add_Warn (F, W_Odd_Rules, Head_No (2), K);
               Ps := (Off => F.Fields (2, K).Off + F.Fields (2, K).Len, Len => 0);
            else
               Ps := F.Fields (2, K + 1);
            end if;
            R.Text := Ps;
            Read_Int (Text, Ps, X, Ok);
            if Ok then
               R.Param := X;
            end if;
            if R.Code in R_Social | R_Robust | R_Immunity then
               P := Ps.Off;
               Signs := 0;
               if R.Code = R_Social then
                  while P < Ps.Off + Ps.Len and then (Text (P) = 43 or else Text (P) = 45)
                    and then abs Signs < 4
                  loop
                     Signs := (if Text (P) = 43 then Signs + 1 else Signs - 1);
                     P := P + 1;
                  end loop;
               end if;
               R.Delta_N := Signs;
               R.Effect := Effect_Of (Text, (Off => P, Len => Ps.Off + Ps.Len - P));
               if R.Effect = E_None then
                  Add_Warn (F, W_Bad_Param, Head_No (2), K + 1);
               end if;
            end if;
            if F.Rules_N < Max_Rules then
               F.Rules_N := F.Rules_N + 1;
               F.Rules (F.Rules_N) := R;
            else
               Add_Warn (F, W_Too_Many, Head_No (2), K);
               exit;
            end if;
            K := K + 2;
         end loop;
      end Rules;

   begin
      F := (others => <>);
      while Pos < Len loop
         E := Pos;
         while E < Len and then Text (E) /= 10 loop
            E := E + 1;
         end loop;
         Line_No := Line_No + 1;
         S := Pos;
         T := E;
         while S < T and then Is_Space (Text (S)) loop
            S := S + 1;
         end loop;
         while T > S and then Is_Space (Text (T - 1)) loop
            T := T - 1;
         end loop;
         if T > S then
            if Text (S) = 35 then   --  '#'
               Q := S + 1;
               while Q < T and then (Upper (Text (Q)) in 65 .. 90 or else Text (Q) in 48 .. 57
                                     or else Text (Q) = 95)
               loop
                  Q := Q + 1;
               end loop;
               declare
                  N : constant Span := (Off => S + 1, Len => Q - S - 1);
               begin
                  if N.Len = 0 then
                     Part := -1;
                  elsif Is_Word (Text, N, "BLURB       ") then
                     Part := Part_Blurb;
                  elsif Is_Word (Text, N, "DATALINKS1  ") then
                     Part := Part_Data_1;
                  elsif Is_Word (Text, N, "DATALINKS2  ") then
                     Part := Part_Data_2;
                  elsif Is_Word (Text, N, "BASES       ") then
                     Part := Part_Bases;
                  elsif Is_Word (Text, N, "WATERBASES  ") then
                     Part := Part_Water;
                  elsif not Seen then
                     Part := Part_Faction;
                     Seen := True;
                  else
                     Part := -1;
                  end if;
                  if Part >= 0 and then F.Found (Part) and then Part /= Part_Faction then
                     Part := -1;   --  a second copy of a part is ignored
                  elsif Part >= 0 then
                     F.Found (Part) := True;
                  end if;
               end;
            elsif (Part = Part_Faction or else Part in Part_Bases | Part_Water) and then Text (S) = 59 then   --  ';' comment
               null;
            elsif Part >= 0 then
               if F.Lines_N (Part) < Max_Lines then
                  F.Lines_N (Part) := F.Lines_N (Part) + 1;
                  F.Lines (Part, F.Lines_N (Part)) := (Off => S, Len => T - S);
               elsif not Full (Part) then
                  Full (Part) := True;
                  Add_Warn (F, W_Too_Many, Line_No, 0);
               end if;
               if Part = Part_Faction and then Heads < Max_Head_Lines then
                  Heads := Heads + 1;
                  Head_No (Heads) := Line_No;
                  Split (Heads, S, T);
               end if;
            end if;
         end if;
         Pos := (if E < Len then E + 1 else Len);
      end loop;

      if not F.Found (Part_Faction) then
         Add_Warn (F, W_No_Faction, 0, 0);
      else
         Letter (4, V_Noun_Gender);
         Number (5, V_Plural, 1, 2);
         Letter (7, V_Leader_Gender);
         Number (8, V_AI_Fight, -1, 1);
         Number (9, V_AI_Power, 0, 1);
         Number (10, V_AI_Tech, 0, 1);
         Number (11, V_AI_Wealth, 0, 1);
         Number (12, V_AI_Growth, 0, 1);
         Rules;
      end if;
      for P in Part_Blurb .. Part_Data_2 loop
         if not F.Found (P) then
            Add_Warn (F, W_No_Part, 0, P);
         end if;
      end loop;
   end Parse;

   function Hash (F : File_Info) return U32 is
      H : U32 := AC.Hash.Offset_Basis;
      procedure Sp (S : Span) is
      begin
         AC.Hash.Add_Int (H, S.Off);
         AC.Hash.Add_Int (H, S.Len);
      end Sp;
   begin
      for P in Part_Id loop
         AC.Hash.Add_Int (H, (if F.Found (P) then 1 else 0));
         AC.Hash.Add_Int (H, F.Lines_N (P));
         for I in 1 .. F.Lines_N (P) loop
            Sp (F.Lines (P, I));
         end loop;
      end loop;
      for L in 1 .. Max_Head_Lines loop
         AC.Hash.Add_Int (H, F.Fields_N (L));
         for K in 1 .. F.Fields_N (L) loop
            Sp (F.Fields (L, K));
         end loop;
      end loop;
      AC.Hash.Add_Int (H, F.Rules_N);
      for I in 1 .. F.Rules_N loop
         AC.Hash.Add_Int (H, F.Rules (I).Code);
         AC.Hash.Add_Int (H, F.Rules (I).Param);
         AC.Hash.Add_Int (H, F.Rules (I).Effect);
         AC.Hash.Add_Int (H, F.Rules (I).Delta_N);
         AC.Hash.Add_Int (H, F.Rules (I).Ref);
         Sp (F.Rules (I).Text);
      end loop;
      for V in Value_Id loop
         AC.Hash.Add_Int (H, F.Values (V));
      end loop;
      AC.Hash.Add_Int (H, F.Warn_N);
      for I in 1 .. F.Warn_N loop
         AC.Hash.Add_Int (H, F.Warn (I).Code);
         AC.Hash.Add_Int (H, F.Warn (I).Line);
         AC.Hash.Add_Int (H, F.Warn (I).Field);
      end loop;
      AC.Hash.Add_Int (H, F.Warn_Dropped);
      AC.Hash.Add_Int (H, (if F.Builtin then 1 else 0));
      return H;
   end Hash;

end AC.Faction_File;
