with AC.Hash;

package body AC.Rules is

   use type U8;

   Max_Fields : constant := 24;
   type Field_List is array (1 .. Max_Fields) of Span;
   type Field_Set is record
      N : Natural range 0 .. Max_Fields := 0;
      F : Field_List := [others => (0, 0)];
   end record;

   New_Factions_Word : constant String := "NEWFACTIONS";

   --  Which field is the row's name, and which one other rows refer to.
   function Name_Field (S : Section_Id) return Natural is
     (case S is
         when Sec_Rules | Sec_World_Builder => 0,  --  the ; comment
         when others => 1);
   function Key_Field (S : Section_Id) return Natural is
     (case S is
         when Sec_Technology | Sec_Weapons | Sec_Defenses => 2,
         when Sec_Chassis => 1,
         when others => 0);

   procedure Add_Warning (R : in out Rule_Set; W : Warning) is
   begin
      if R.Warn_Count < Max_Warnings then
         R.Warn_Count := R.Warn_Count + 1;
         R.Warns (R.Warn_Count) := W;
      elsif R.Warn_Dropped < Natural'Last then
         R.Warn_Dropped := R.Warn_Dropped + 1;
      end if;
   end Add_Warning;

   procedure Clear (R : out Rule_Set) is
   begin
      R := (Source       => Source_None,
            Rows         => [others => 0],
            Cells        => [others => [others => [others => 0]]],
            Names        => [others => [others => (0, 0)]],
            Keys         => [others => [others => (0, 0)]],
            Lines        => [others => [others => 0]],
            Declared     => [others => -1],
            Warn_Count   => 0,
            Warns        => [others => (0, W_Missing_Section, Sec_Rules, 0)],
            Warn_Dropped => 0);
   end Clear;

   ------------------------------------------------------------------
   --  Byte helpers. Text'First = 0 and every index used is < Len.

   function Is_Space (B : U8) return Boolean is
     (B = 32 or else B = 9 or else B = 13);

   function Is_Upper (B : U8) return Boolean is
     (B in Character'Pos ('A') .. Character'Pos ('Z'));

   function Is_Digit (B : U8) return Boolean is
     (B in Character'Pos ('0') .. Character'Pos ('9'));

   --  [Pos, Stop) is one line without its LF; Next starts the next one.
   procedure Line_Bounds
     (Text : Byte_Array; Len, Pos : Natural; Stop, Next : out Natural)
   with Pre  => Text'First = 0 and then Len <= Text'Length and then Pos < Len,
        Post => Pos <= Stop and then Stop <= Len and then Next > Pos
                and then Next <= Len
   is
   begin
      Stop := Pos;
      while Stop < Len and then Text (Stop) /= 10 loop
         Stop := Stop + 1;
      end loop;
      Next := (if Stop < Len then Stop + 1 else Len);
   end Line_Bounds;

   function First_Non_Space (Text : Byte_Array; From, Stop : Natural)
     return Natural
   with Pre  => Text'First = 0 and then Stop <= Text'Length and then From <= Stop,
        Post => First_Non_Space'Result in From .. Stop
   is
      I : Natural := From;
   begin
      while I < Stop and then Is_Space (Text (I)) loop
         I := I + 1;
      end loop;
      return I;
   end First_Non_Space;

   function Trim (Text : Byte_Array; From, Stop : Natural) return Span
   with Pre => Text'First = 0 and then Stop <= Text'Length and then From <= Stop
   is
      A : constant Natural := First_Non_Space (Text, From, Stop);
      B : Natural := Stop;
   begin
      while B > A and then Is_Space (Text (B - 1)) loop
         B := B - 1;
      end loop;
      return (A, B - A);
   end Trim;

   function Is_Word (Text : Byte_Array; S : Span; W : String) return Boolean
   with Pre => Text'First = 0 and then S.Off <= Text'Length
               and then S.Len <= Text'Length - S.Off
   is
   begin
      if S.Len /= W'Length then
         return False;
      end if;
      for K in 0 .. S.Len - 1 loop
         if Text (S.Off + K) /= Character'Pos (W (W'First + K)) then
            return False;
         end if;
      end loop;
      return True;
   end Is_Word;

   function Same (Text : Byte_Array; A, B : Span) return Boolean
   with Pre => Text'First = 0
               and then A.Off <= Text'Length and then A.Len <= Text'Length - A.Off
               and then B.Off <= Text'Length and then B.Len <= Text'Length - B.Off
   is
   begin
      if A.Len /= B.Len or else A.Len = 0 then
         return False;
      end if;
      for K in 0 .. A.Len - 1 loop
         if Text (A.Off + K) /= Text (B.Off + K) then
            return False;
         end if;
      end loop;
      return True;
   end Same;

   --  Fields of [From, Stop), up to a ';' comment, split at commas and
   --  trimmed. A trailing empty field (a final comma) is dropped.
   procedure Split
     (Text : Byte_Array; From, Stop : Natural; Flds : out Field_Set;
      Comment : out Span)
   with Pre => Text'First = 0 and then Stop <= Text'Length and then From <= Stop
   is
      E : Natural := From;
      A : Natural;
   begin
      Flds := (N => 0, F => [others => (0, 0)]);
      while E < Stop and then Text (E) /= Character'Pos (';') loop
         E := E + 1;
      end loop;
      Comment := (if E < Stop then Trim (Text, E + 1, Stop) else (Stop, 0));
      A := From;
      for I in From .. E loop
         if I = E or else Text (I) = Character'Pos (',') then
            if Flds.N < Max_Fields then
               Flds.N := Flds.N + 1;
               Flds.F (Flds.N) := Trim (Text, A, I);
            end if;
            A := (if I < E then I + 1 else E);
         end if;
      end loop;
      if Flds.N > 0 and then Flds.F (Flds.N).Len = 0 then
         Flds.N := Flds.N - 1;
      end if;
   end Split;

   procedure Parse_Int
     (Text : Byte_Array; S : Span; Ok : out Boolean; V : out Integer)
   with Pre  => Text'First = 0 and then S.Off <= Text'Length
                and then S.Len <= Text'Length - S.Off,
        Post => (if Ok then V in -999_999_999 .. 999_999_999)
   is
      I      : Natural := S.Off;
      Last   : constant Natural := S.Off + S.Len;
      Neg    : Boolean := False;
      Count : Natural := 0;
      Acc    : Natural range 0 .. 999_999_999 := 0;
   begin
      Ok := False;
      V := 0;
      if S.Len = 0 then
         return;
      end if;
      if Text (I) = Character'Pos ('-') or else Text (I) = Character'Pos ('+') then
         Neg := Text (I) = Character'Pos ('-');
         I := I + 1;
      end if;
      while I < Last loop
         if not Is_Digit (Text (I)) or else Count = 9 then
            return;
         end if;
         Acc := Acc * 10 + Natural (Text (I) - Character'Pos ('0'));
         Count := Count + 1;
         I := I + 1;
      end loop;
      if Count = 0 then
         return;
      end if;
      Ok := True;
      V := (if Neg then -Acc else Acc);
   end Parse_Int;

   procedure Parse_Flags
     (Text : Byte_Array; S : Span; Ok : out Boolean; V : out Natural)
   with Pre  => Text'First = 0 and then S.Off <= Text'Length
                and then S.Len <= Text'Length - S.Off,
        Post => (if Ok then V <= Max_Value)
   is
      Acc : Natural range 0 .. Max_Value := 0;
   begin
      Ok := False;
      V := 0;
      if S.Len = 0 or else S.Len > 30 then
         return;
      end if;
      for K in 0 .. S.Len - 1 loop
         if Text (S.Off + K) = Character'Pos ('1') then
            Acc := Acc * 2 + 1;
         elsif Text (S.Off + K) = Character'Pos ('0') then
            Acc := Acc * 2;
         else
            return;
         end if;
      end loop;
      Ok := True;
      V := Acc;
   end Parse_Flags;

   ------------------------------------------------------------------
   --  The parse.

   procedure Parse (Text : Byte_Array; Len : Natural; R : out Rule_Set) is

      type Start_Table is array (Section_Id) of Natural;
      type Found_Table is array (Section_Id) of Boolean;
      Start      : Start_Table := [others => 0];
      Start_Line : Start_Table := [others => 0];
      Found      : Found_Table := [others => False];
      New_Start, New_Line : Natural := 0;
      Has_New    : Boolean := False;
      Row_Start  : Line_Table := [others => [others => 0]];

      procedure Warn (Line, Code : Natural; S : Section_Id; Field : Natural)
      with Pre => Code in Warn_Code
      is
      begin
         Add_Warning (R, (Line, Code, S, Field));
      end Warn;

      --  Index the section headers (first occurrence of each).
      procedure Find_Headers is
         P    : Natural := 0;
         Line : Natural := 1;
         Stop, Next, W : Natural;
         function Word_At (Word : String) return Boolean is
           (W - (P + 1) = Word'Length
            and then Is_Word (Text, (P + 1, Word'Length), Word));
         --  Section header words: format keywords of the file, not game
         --  text. (A case, not a String function: no secondary stack.)
         function Is_Header (S : Section_Id) return Boolean is
           (case S is
               when Sec_Rules         => Word_At ("RULES"),
               when Sec_Terrain       => Word_At ("TERRAIN"),
               when Sec_Resources     => Word_At ("RESOURCEINFO"),
               when Sec_World_Builder => Word_At ("WORLDBUILDER"),
               when Sec_World_Size    => Word_At ("WORLDSIZE"),
               when Sec_Technology    => Word_At ("TECHNOLOGY"),
               when Sec_Chassis       => Word_At ("CHASSIS"),
               when Sec_Reactors      => Word_At ("REACTORS"),
               when Sec_Weapons       => Word_At ("WEAPONS"),
               when Sec_Defenses      => Word_At ("DEFENSES"),
               when Sec_Units         => Word_At ("UNITS"),
               when Sec_Facilities    => Word_At ("FACILITIES"),
               when Sec_Factions      => Word_At ("FACTIONS"));
      begin
         while P < Len loop
            Line_Bounds (Text, Len, P, Stop, Next);
            if Text (P) = Character'Pos ('#') then
               W := P + 1;
               while W < Stop and then Is_Upper (Text (W)) loop
                  W := W + 1;
               end loop;
               for S in Section_Id loop
                  if not Found (S) and then Is_Header (S) then
                     Found (S) := True;
                     Start (S) := Next;
                     Start_Line (S) := Line + 1;
                  end if;
               end loop;
               if not Has_New and then Word_At (New_Factions_Word) then
                  Has_New := True;
                  New_Start := Next;
                  New_Line := Line + 1;
               end if;
            end if;
            exit when Line = Natural'Last;
            P := Next;
            Line := Line + 1;
         end loop;
      end Find_Headers;

      --  Pass 1: rows, names and keys of one section block.
      procedure Collect (S : Section_Id; From, First_Line : Natural;
                         Is_New : Boolean) is
         P     : Natural := From;
         Line  : Natural := First_Line;
         Stop, Next, F : Natural;
         Flds  : Field_Set;
         Cmt   : Span;
         Ok    : Boolean;
         V     : Integer;
         Full  : Boolean := False;
         I     : Row_Index;
      begin
         while P < Len loop
            Line_Bounds (Text, Len, P, Stop, Next);
            F := First_Non_Space (Text, P, Stop);
            exit when F = Stop or else Text (F) = Character'Pos ('#');
            if Text (F) /= Character'Pos (';') then
               Split (Text, P, Stop, Flds, Cmt);
               Ok := False;
               V := 0;
               if (S = Sec_Units or else S = Sec_World_Size)
                 and then R.Declared (S) = -1 and then R.Rows (S) = 0
                 and then Flds.N = 1
               then
                  Parse_Int (Text, Flds.F (1), Ok, V);
               end if;
               if Ok then
                  R.Declared (S) := (if V in 0 .. Max_Rows_All then V else 0);
               elsif R.Rows (S) >= Max_Rows (S) then
                  if not Full then
                     Warn (Line, W_Table_Full, S, 0);
                     Full := True;
                  end if;
               else
                  R.Rows (S) := R.Rows (S) + 1;
                  I := R.Rows (S);
                  R.Lines (S, I) := Line;
                  Row_Start (S, I) := P;
                  if Name_Field (S) = 0 then
                     R.Names (S, I) := Cmt;
                  elsif Flds.N >= Name_Field (S) then
                     R.Names (S, I) := Flds.F (Name_Field (S));
                  end if;
                  if Key_Field (S) > 0 and then Flds.N >= Key_Field (S) then
                     R.Keys (S, I) := Flds.F (Key_Field (S));
                  end if;
                  if S = Sec_Factions then
                     R.Cells (S, I, 1) := (if Is_New then 1 else 0);
                  end if;
               end if;
            end if;
            exit when Line = Natural'Last;
            P := Next;
            Line := Line + 1;
         end loop;
      end Collect;

      function Find_Key (Target : Section_Id; S : Span) return Integer is
      begin
         for I in 1 .. R.Rows (Target) loop
            if Same (Text, R.Keys (Target, I), S) then
               return I - 1;
            end if;
         end loop;
         return Unresolved;
      end Find_Key;

      function Find_Tech (S : Span) return Integer is
        (if Is_Word (Text, S, "None") then No_Tech
         elsif Is_Word (Text, S, "Disable") then Disabled
         else Find_Key (Sec_Technology, S));

      --  Pass 2: the cells of one row.
      procedure Convert (S : Section_Id; I : Row_Index) is
         Stop, Next : Natural;
         Flds  : Field_Set;
         Cmt   : Span;
         Line  : constant Natural := R.Lines (S, I);
         Short : Boolean := False;
         Ok    : Boolean;
         X     : Integer;
         U     : Natural;
         Spec  : Col_Spec;
         V     : Integer;
         Last  : Col_Count := Col_Counts (S);
      begin
         Line_Bounds (Text, Len, Row_Start (S, I), Stop, Next);
         Split (Text, Row_Start (S, I), Stop, Flds, Cmt);

         if S = Sec_Rules or else S = Sec_World_Builder then
            R.Cells (S, I, 1) := Natural'Min (Flds.N, 6);
            if Flds.N > 6 then
               Warn (Line, W_Out_Of_Range, S, 7);
            end if;
            Parse_Int (Text, Flds.F (1), Ok, X);
            if Flds.N = 1 and then not Ok then
               R.Cells (S, I, 2) := 1;
               V := Find_Tech (Flds.F (1));
               if V = Unresolved then
                  Warn (Line, W_Unknown_Tech, S, 1);
               end if;
               R.Cells (S, I, 3) := V;
            else
               for K in 1 .. Natural'Min (Flds.N, 6) loop
                  Parse_Int (Text, Flds.F (K), Ok, X);
                  if Ok then
                     R.Cells (S, I, K + 2) := X;
                  else
                     Warn (Line, W_Bad_Number, S, K);
                  end if;
               end loop;
            end if;
            return;
         elsif S = Sec_Factions then
            return;
         elsif S = Sec_Facilities then
            Last := 4;
            --  A secret project row ends in five AI weights.
            if Flds.N >= 11 then
               Ok := True;
               for K in Flds.N - 4 .. Flds.N loop
                  Parse_Int (Text, Flds.F (K), Ok, X);
                  exit when not Ok;
               end loop;
               if Ok then
                  R.Cells (S, I, 5) := 1;
                  for K in 0 .. 4 loop
                     Parse_Int (Text, Flds.F (Flds.N - 4 + K), Ok, X);
                     if Ok and then X in -9 .. 9 then
                        R.Cells (S, I, 6 + K) := X;
                     else
                        Warn (Line, W_Out_Of_Range, S, Flds.N - 4 + K);
                     end if;
                  end loop;
               end if;
            end if;
         end if;

         for C in 1 .. Last loop
            Spec := Columns (S) (C);
            V := Fallback (Spec);
            if Spec.Field = 0 then
               null;
            elsif Spec.Field > Flds.N then
               if not Short then
                  Warn (Line, W_Too_Few_Fields, S, Spec.Field);
                  Short := True;
               end if;
            else
               declare
                  F : constant Span := Flds.F (Spec.Field);
               begin
                  case Spec.Kind is
                     when K_Num =>
                        if Spec.Star_Ok and then Is_Word (Text, F, "*") then
                           V := Ignored;
                        else
                           Parse_Int (Text, F, Ok, X);
                           if not Ok then
                              Warn (Line, W_Bad_Number, S, Spec.Field);
                           elsif X not in Spec.Lo .. Spec.Hi then
                              Warn (Line, W_Out_Of_Range, S, Spec.Field);
                           else
                              V := X;
                           end if;
                        end if;
                     when K_Tech =>
                        X := Find_Tech (F);
                        if X = Unresolved then
                           Warn (Line, W_Unknown_Tech, S, Spec.Field);
                        end if;
                        V := X;
                     when K_Chassis | K_Weapon | K_Defense =>
                        X := Find_Key
                          ((case Spec.Kind is
                              when K_Chassis => Sec_Chassis,
                              when K_Weapon  => Sec_Weapons,
                              when others    => Sec_Defenses), F);
                        if X = Unresolved then
                           Warn (Line, W_Unknown_Name, S, Spec.Field);
                        end if;
                        V := X;
                     when K_Flags =>
                        Parse_Flags (Text, F, Ok, U);
                        if not Ok then
                           Warn (Line, W_Bad_Flags, S, Spec.Field);
                        elsif U > Spec.Hi then
                           Warn (Line, W_Out_Of_Range, S, Spec.Field);
                        else
                           V := U;
                        end if;
                     when K_Derived =>
                        null;
                  end case;
               end;
            end if;
            if V in Spec.Lo .. Spec.Hi then
               R.Cells (S, I, C) := V;
            else
               R.Cells (S, I, C) := Fallback (Spec);
            end if;
         end loop;
      end Convert;

   begin
      Clear (R);
      R.Source := Source_Text;
      Find_Headers;
      for S in Section_Id loop
         if Found (S) then
            Collect (S, Start (S), Start_Line (S), False);
         else
            Warn (0, W_Missing_Section, S, 0);
         end if;
      end loop;
      if Has_New then
         Collect (Sec_Factions, New_Start, New_Line, True);
      end if;
      for S in Section_Id loop
         if R.Declared (S) >= 0 and then R.Declared (S) /= R.Rows (S) then
            Warn (Start_Line (S), W_Count_Mismatch, S, 0);
         end if;
         for I in 1 .. R.Rows (S) loop
            Convert (S, I);
         end loop;
      end loop;
   end Parse;

   ------------------------------------------------------------------

   procedure Add_Section (H : in out U32; R : Rule_Set; S : Section_Id) is
   begin
      AC.Hash.Add_Int (H, Section_Id'Pos (S) + 1);
      AC.Hash.Add_Int (H, R.Rows (S));
      for I in 1 .. R.Rows (S) loop
         for C in 1 .. Col_Counts (S) loop
            AC.Hash.Add_Int (H, R.Cells (S, I, C));
         end loop;
      end loop;
   end Add_Section;

   function Section_Hash (R : Rule_Set; S : Section_Id) return U32 is
      H : U32 := AC.Hash.Offset_Basis;
   begin
      Add_Section (H, R, S);
      return H;
   end Section_Hash;

   function Table_Hash (R : Rule_Set) return U32 is
      H : U32 := AC.Hash.Offset_Basis;
   begin
      for S in Section_Id loop
         Add_Section (H, R, S);
      end loop;
      return H;
   end Table_Hash;

end AC.Rules;
