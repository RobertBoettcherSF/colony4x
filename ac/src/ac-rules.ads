--  Rule tables, numbers only (item 2). Filled either by Parse, from the
--  bytes of a file in the alphax.txt section format, or by
--  AC.Rules.Builtin. Text never leaves this package as text: a row's name
--  is kept as an offset and length into the bytes the host passed in.
--
--  Every table has a row limit (Max_Rows) and every column a documented
--  value range (Column). Well_Formed states both and is the
--  postcondition of every procedure that fills a Rule_Set.
--
--  A bad line never stops the parse and never drops a row (rows are
--  positional: a facility's row is its id). The bad cell gets the
--  column's fallback value and a warning names the line and field.

package AC.Rules with Pure is

   type Section_Id is
     (Sec_Rules,          --  #RULES: one rule per line, 1 .. 6 values
      Sec_Terrain,        --  #TERRAIN: terraforming actions
      Sec_Resources,      --  #RESOURCEINFO: yields of special squares
      Sec_World_Builder,  --  #WORLDBUILDER: map generator constants
      Sec_World_Size,     --  #WORLDSIZE: planet sizes
      Sec_Technology,     --  #TECHNOLOGY
      Sec_Chassis,        --  #CHASSIS
      Sec_Reactors,       --  #REACTORS
      Sec_Weapons,        --  #WEAPONS (weapons and non-combat packages)
      Sec_Defenses,       --  #DEFENSES (armour)
      Sec_Units,          --  #UNITS (predefined units)
      Sec_Facilities,     --  #FACILITIES (facilities, then secret projects)
      Sec_Factions);      --  #FACTIONS then #NEWFACTIONS
   --  The host numbers sections from 1: Section_Id'Pos + 1.

   Max_Rows_All : constant := 160;
   Max_Cols     : constant := 10;
   subtype Row_Count is Natural range 0 .. Max_Rows_All;
   subtype Row_Index is Positive range 1 .. Max_Rows_All;
   subtype Col_Count is Natural range 0 .. Max_Cols;
   subtype Col_Index is Positive range 1 .. Max_Cols;

   --  Size limits per table.
   Max_Rows : constant array (Section_Id) of Row_Count :=
     [Sec_Rules => 128, Sec_Terrain => 32, Sec_Resources => 16,
      Sec_World_Builder => 64, Sec_World_Size => 8, Sec_Technology => 128,
      Sec_Chassis => 16, Sec_Reactors => 8, Sec_Weapons => 48,
      Sec_Defenses => 32, Sec_Units => 64, Sec_Facilities => 160,
      Sec_Factions => 32];

   --  Special values.
   No_Tech    : constant := -1;  --  "None": no prerequisite
   Disabled   : constant := -2;  --  "Disable": never available
   Unresolved : constant := -3;  --  a name that matched nothing (warned)
   Ignored    : constant := -1;  --  "*" in #RESOURCEINFO

   --  How a cell is read from its field.
   type Col_Kind is
     (K_Num,      --  decimal integer
      K_Tech,     --  tech id: 0-based #TECHNOLOGY row, or a special value
      K_Flags,    --  string of 0 and 1, read as a binary number
      K_Chassis,  --  0-based #CHASSIS row, matched on its first name
      K_Weapon,   --  0-based #WEAPONS row, matched on its short name
      K_Defense,  --  0-based #DEFENSES row, matched on its short name
      K_Derived); --  computed by the parser (counts, flags, project data)

   Max_Value : constant := 2 ** 30 - 1;
   subtype Cell_Value is Integer range -Max_Value .. Max_Value;

   type Col_Spec is record
      Field   : Natural;     --  source field (1-based); 0 = derived
      Kind    : Col_Kind;
      Lo, Hi  : Cell_Value;  --  documented range of the column
      Star_Ok : Boolean;     --  "*" allowed (stored as Ignored)
   end record;

   None_Col : constant Col_Spec := (0, K_Derived, 0, 0, False);
   Big : constant := Max_Value;

   type Spec_Row is array (Col_Index) of Col_Spec;

   --  Columns of each table, in order. Rules and world builder lines:
   --  value count, is-tech flag, then up to six values (a tech id is
   --  stored as its row). Facilities: cost, upkeep, prerequisite, the old
   --  "free" tech, is-project, then the five AI weights of a project.
   Columns : constant array (Section_Id) of Spec_Row :=
     [Sec_Rules | Sec_World_Builder =>
        [1 => (0, K_Derived, 0, 6, False),
         2 => (0, K_Derived, 0, 1, False),
         3 => (0, K_Derived, -Big, Big, False),
         4 => (0, K_Derived, -Big, Big, False),
         5 => (0, K_Derived, -Big, Big, False),
         6 => (0, K_Derived, -Big, Big, False),
         7 => (0, K_Derived, -Big, Big, False),
         8 => (0, K_Derived, -Big, Big, False),
         others => (0, K_Derived, 0, 0, False)],
      Sec_Terrain =>
        [1 => (2, K_Tech, Unresolved, 127, False),
         2 => (4, K_Tech, Unresolved, 127, False),
         3 => (5, K_Num, 0, 255, False),
         others => (0, K_Derived, 0, 0, False)],
      Sec_Resources =>
        [1 => (2, K_Num, Ignored, 99, True),
         2 => (3, K_Num, Ignored, 99, True),
         3 => (4, K_Num, Ignored, 99, True),
         4 => (5, K_Num, Ignored, 99, True),
         others => (0, K_Derived, 0, 0, False)],
      Sec_World_Size =>
        [1 => (2, K_Num, 1, 1024, False),
         2 => (3, K_Num, 1, 1024, False),
         others => (0, K_Derived, 0, 0, False)],
      Sec_Technology =>
        [1 => (3, K_Num, 0, 9, False),
         2 => (4, K_Num, 0, 9, False),
         3 => (5, K_Num, 0, 9, False),
         4 => (6, K_Num, 0, 9, False),
         5 => (7, K_Tech, Unresolved, 127, False),
         6 => (8, K_Tech, Unresolved, 127, False),
         7 => (9, K_Flags, 0, 65535, False),
         others => (0, K_Derived, 0, 0, False)],
      Sec_Chassis =>
        [1 => (9, K_Num, 0, 99, False),
         2 => (10, K_Num, 0, 2, False),
         3 => (11, K_Num, 0, 99, False),
         4 => (12, K_Num, 0, 1, False),
         5 => (13, K_Num, 0, 99, False),
         6 => (14, K_Num, 0, 999, False),
         7 => (15, K_Tech, Unresolved, 127, False),
         others => (0, K_Derived, 0, 0, False)],
      Sec_Reactors =>
        [1 => (3, K_Num, 1, 99, False),
         2 => (4, K_Tech, Unresolved, 127, False),
         others => (0, K_Derived, 0, 0, False)],
      Sec_Weapons =>
        [1 => (3, K_Num, -1, 999, False),
         2 => (4, K_Num, 0, 99, False),
         3 => (5, K_Num, 0, 999, False),
         4 => (6, K_Num, -1, 99, False),
         5 => (7, K_Tech, Unresolved, 127, False),
         others => (0, K_Derived, 0, 0, False)],
      Sec_Defenses =>
        [1 => (3, K_Num, -1, 999, False),
         2 => (4, K_Num, 0, 9, False),
         3 => (5, K_Num, 0, 999, False),
         4 => (6, K_Tech, Unresolved, 127, False),
         others => (0, K_Derived, 0, 0, False)],
      Sec_Units =>
        [1 => (2, K_Chassis, Unresolved, 15, False),
         2 => (3, K_Weapon, Unresolved, 47, False),
         3 => (4, K_Defense, Unresolved, 31, False),
         4 => (5, K_Num, -1, 99, False),
         5 => (6, K_Num, -1, 9999, False),
         6 => (7, K_Num, 0, 99, False),
         7 => (8, K_Tech, Unresolved, 127, False),
         8 => (9, K_Num, -1, 99, False),
         9 => (10, K_Flags, 0, Big, False),
         others => (0, K_Derived, 0, 0, False)],
      Sec_Facilities =>
        [1 => (2, K_Num, 0, 9999, False),
         2 => (3, K_Num, 0, 99, False),
         3 => (4, K_Tech, Unresolved, 127, False),
         4 => (5, K_Tech, Unresolved, 127, False),
         5 => (0, K_Derived, 0, 1, False),
         6 => (0, K_Derived, -9, 9, False),
         7 => (0, K_Derived, -9, 9, False),
         8 => (0, K_Derived, -9, 9, False),
         9 => (0, K_Derived, -9, 9, False),
         10 => (0, K_Derived, -9, 9, False)],
      Sec_Factions =>
        [1 => (0, K_Derived, 0, 1, False),
         others => (0, K_Derived, 0, 0, False)]];

   Col_Counts : constant array (Section_Id) of Col_Count :=
     [Sec_Rules | Sec_World_Builder => 8, Sec_Terrain => 3,
      Sec_Resources => 4, Sec_World_Size => 2, Sec_Technology => 7,
      Sec_Chassis => 7, Sec_Reactors => 2, Sec_Weapons => 5,
      Sec_Defenses => 4, Sec_Units => 9, Sec_Facilities => 10,
      Sec_Factions => 1];

   --  Fallback for a bad cell: 0 if the range has it, else its low end.
   function Fallback (S : Col_Spec) return Cell_Value is
     (if S.Lo <= 0 and then 0 <= S.Hi then 0 else S.Lo);

   --  Parse warnings.
   W_Missing_Section : constant := 1;
   W_Bad_Number      : constant := 2;
   W_Out_Of_Range    : constant := 3;
   W_Too_Few_Fields  : constant := 4;
   W_Unknown_Tech    : constant := 5;
   W_Unknown_Name    : constant := 6;
   W_Bad_Flags       : constant := 7;
   W_Table_Full      : constant := 8;
   W_Count_Mismatch  : constant := 9;
   W_Text_Too_Long   : constant := 10;
   subtype Warn_Code is Integer range W_Missing_Section .. W_Text_Too_Long;

   Max_Warnings : constant := 64;
   type Warning is record
      Line    : Natural;     --  1-based line in the file; 0 = whole file
      Code    : Warn_Code;
      Section : Section_Id;
      Field   : Natural;     --  1-based field, 0 = whole line
   end record;
   type Warning_List is array (1 .. Max_Warnings) of Warning;

   Source_None    : constant := 0;
   Source_Builtin : constant := 1;
   Source_Text    : constant := 2;
   subtype Source_Kind is Integer range Source_None .. Source_Text;

   type Byte_Array is array (Natural range <>) of U8;
   Max_Text : constant := 262_144;

   type Span is record
      Off : Natural;   --  0-based byte offset into the text
      Len : Natural;   --  0 = no text (built-in rules)
   end record;

   type Cell_Table is array (Section_Id, Row_Index, Col_Index) of Integer;
   type Count_Table is array (Section_Id) of Row_Count;
   type Span_Table is array (Section_Id, Row_Index) of Span;
   type Line_Table is array (Section_Id, Row_Index) of Natural;
   type Int_Table is array (Section_Id) of Integer;

   type Rule_Set is record
      Source   : Source_Kind := Source_None;
      Rows     : Count_Table := [others => 0];
      Cells    : Cell_Table := [others => [others => [others => 0]]];
      Names    : Span_Table := [others => [others => (0, 0)]];
      Keys     : Span_Table := [others => [others => (0, 0)]];
      Lines    : Line_Table := [others => [others => 0]];
      Declared : Int_Table := [others => -1];  --  count line, if any
      Warn_Count   : Natural range 0 .. Max_Warnings := 0;
      Warns        : Warning_List := [others => (0, W_Missing_Section, Sec_Rules, 0)];
      Warn_Dropped : Natural := 0;
   end record;

   function Well_Formed (R : Rule_Set) return Boolean is
     ((for all S in Section_Id => R.Rows (S) <= Max_Rows (S))
      and then
      (for all S in Section_Id =>
         (for all I in 1 .. R.Rows (S) =>
            (for all C in 1 .. Col_Counts (S) =>
               R.Cells (S, I, C) in Columns (S) (C).Lo .. Columns (S) (C).Hi))));

   procedure Clear (R : out Rule_Set)
   with Post => R.Source = Source_None and then Well_Formed (R);

   --  Read rule tables from Text (0 .. Len - 1). Never fails: problems
   --  become warnings.
   procedure Parse (Text : Byte_Array; Len : Natural; R : out Rule_Set)
   with Pre  => Text'First = 0 and then Len <= Text'Length,
        Post => R.Source = Source_Text and then Well_Formed (R);

   procedure Add_Warning (R : in out Rule_Set; W : Warning);

   function Value (R : Rule_Set; S : Section_Id; Row : Row_Index;
                   Col : Col_Index) return Integer
   is (R.Cells (S, Row, Col))
   with Pre  => Row <= R.Rows (S) and then Col <= Col_Counts (S)
                  and then Well_Formed (R),
        Post => Value'Result in Columns (S) (Col).Lo .. Columns (S) (Col).Hi;

   --  FNV-1a over the numbers only (row counts and cells, not names or
   --  line numbers), so a parse of a file and the built-in copy of the
   --  same numbers have the same hash.
   function Section_Hash (R : Rule_Set; S : Section_Id) return U32;
   function Table_Hash (R : Rule_Set) return U32;

end AC.Rules;
