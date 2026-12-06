--  Reader for faction files (item 6): the text file each faction has in
--  the player's data folder (one per #FACTIONS / #NEWFACTIONS key). Like AC.Rules
--  it keeps text as offsets and lengths into the bytes the host passed
--  in; only numbers come out as numbers. The host shows the words.
--
--  What is read:
--    the faction section (the first "#KEY" section of the file): its
--      lines, and the comma-separated fields of its first lines (line 1:
--      formal name, ideology, noun, noun gender, singular/plural, leader,
--      leader gender, five AI interests; line 2: special rules as
--      keyword, parameter pairs);
--    #BLURB (the leader's quote), #DATALINKS1 and #DATALINKS2 (the
--      faction's profile, strengths and weaknesses) as lines;
--    #BASES and #WATERBASES (v0.28.9): the names the faction gives its
--      bases, one a line (a line starting with ";" is a comment).
--
--  A bad value never stops the read: it becomes a warning with its line
--  and field, and the value is kept as Unknown.

with AC.Rules;

package AC.Faction_File with Pure is

   --  Parts of a file.
   Part_Faction : constant := 0;
   Part_Blurb   : constant := 1;
   Part_Data_1  : constant := 2;
   Part_Data_2  : constant := 3;
   Part_Bases   : constant := 4;   --  v0.28.9: #BASES, one base name a line, up to the next #END
   Part_Water   : constant := 5;   --  v0.28.9: #WATERBASES, the same for the names of coastal bases
   subtype Part_Id is Integer range Part_Faction .. Part_Water;

   Max_Lines      : constant := 40;   --  per part
   Max_Head_Lines : constant := 8;    --  faction lines split into fields
   Max_Fields     : constant := 48;   --  per split line
   Max_Rules      : constant := 24;   --  special rules (pairs of line 2)
   Max_Warnings   : constant := 16;

   subtype Line_Count is Natural range 0 .. Max_Lines;
   subtype Field_Count is Natural range 0 .. Max_Fields;
   subtype Rule_Count is Natural range 0 .. Max_Rules;

   Unknown    : constant := -99;  --  a value that was missing or bad
   Unresolved : constant := -3;   --  a parameter that is a word, not a number
   No_Ref     : constant := -1;

   --  Special rule keywords, in the order of the faction file template.
   R_Unknown      : constant := 0;
   R_Tech         : constant := 1;
   R_Morale       : constant := 2;
   R_Psi          : constant := 3;
   R_Facility     : constant := 4;
   R_Research     : constant := 5;
   R_Drone        : constant := 6;
   R_Talent       : constant := 7;
   R_Energy       : constant := 8;
   R_Interest     : constant := 9;
   R_Commerce     : constant := 10;
   R_Population   : constant := 11;
   R_Hurry        : constant := 12;
   R_Unit         : constant := 13;
   R_Techcost     : constant := 14;
   R_Sharetech    : constant := 15;
   R_Terraform    : constant := 16;
   R_Social       : constant := 17;
   R_Robust       : constant := 18;
   R_Immunity     : constant := 19;
   R_Impunity     : constant := 20;
   R_Penalty      : constant := 21;
   R_Fungnutrient : constant := 22;
   R_Fungminerals : constant := 23;
   R_Fungenergy   : constant := 24;
   R_Commfreq     : constant := 25;
   R_Mindcontrol  : constant := 26;
   R_Fanatic      : constant := 27;
   R_Votes        : constant := 28;
   R_Freeproto    : constant := 29;
   R_Aquatic      : constant := 30;
   R_Alien        : constant := 31;
   R_Freefac      : constant := 32;
   R_Revolt       : constant := 33;
   R_Nodrone      : constant := 34;
   R_Wormpolice   : constant := 35;
   R_Freeabil     : constant := 36;
   R_Probecost    : constant := 37;
   R_Defense      : constant := 38;
   R_Offense      : constant := 39;
   R_Techshare    : constant := 40;
   R_Techsteal    : constant := 41;
   subtype Rule_Code is Integer range R_Unknown .. R_Techsteal;

   --  Social effects (the parameter of SOCIAL, ROBUST and IMMUNITY).
   E_None     : constant := -1;
   E_Economy  : constant := 0;
   E_Effic    : constant := 1;
   E_Support  : constant := 2;
   E_Talent   : constant := 3;
   E_Morale   : constant := 4;
   E_Police   : constant := 5;
   E_Growth   : constant := 6;
   E_Planet   : constant := 7;
   E_Probe    : constant := 8;
   E_Industry : constant := 9;
   E_Research : constant := 10;
   subtype Effect_Code is Integer range E_None .. E_Research;

   Max_Param : constant := 1_000_000;
   subtype Param_Value is Integer range -Max_Param .. Max_Param;

   type Rule_Entry is record
      Code   : Rule_Code := R_Unknown;
      Param  : Param_Value := Unresolved;  --  the number, or Unresolved
      Effect : Effect_Code := E_None;      --  SOCIAL, ROBUST, IMMUNITY
      Delta_N : Integer range -4 .. 4 := 0; --  SOCIAL: count of + or -
      Ref    : Integer range -3 .. 255 := No_Ref;  --  TECH by id: its row
                                                   --  (built-in table only)
      Text   : AC.Rules.Span := (0, 0);    --  the parameter as written
   end record;

   --  Numbers from line 1.
   V_Noun_Gender   : constant := 0;   --  0 masculine, 1 feminine
   V_Plural        : constant := 1;   --  1 singular, 2 plural
   V_Leader_Gender : constant := 2;   --  0 male, 1 female
   V_AI_Fight      : constant := 3;   --  -1 .. 1
   V_AI_Power      : constant := 4;   --  0 .. 1
   V_AI_Tech       : constant := 5;
   V_AI_Wealth     : constant := 6;
   V_AI_Growth     : constant := 7;
   subtype Value_Id is Integer range V_Noun_Gender .. V_AI_Growth;

   --  Warnings.
   W_No_Faction  : constant := 1;   --  no "#KEY" section
   W_Bad_Value   : constant := 2;   --  line 1 number or letter out of range
   W_Missing     : constant := 3;   --  a line-1 field is missing
   W_Unknown_Rule : constant := 4;  --  a special rule keyword we do not know
   W_Odd_Rules   : constant := 5;   --  a keyword without its parameter
   W_Too_Many    : constant := 6;   --  more lines, fields or rules than kept
   W_No_Part     : constant := 7;   --  #BLURB or a #DATALINKS part is missing
   W_Bad_Param   : constant := 8;   --  a SOCIAL/ROBUST/IMMUNITY effect we do not know
   subtype Warn_Code is Integer range W_No_Faction .. W_Bad_Param;

   type Warning is record
      Code  : Warn_Code := W_No_Faction;
      Line  : Natural := 0;   --  1-based line in the file
      Field : Natural := 0;   --  1-based field, 0 = whole line
   end record;

   type Line_Table is array (Part_Id, 1 .. Max_Lines) of AC.Rules.Span;
   type Line_Counts is array (Part_Id) of Line_Count;
   type Field_Table is array (1 .. Max_Head_Lines, 1 .. Max_Fields) of AC.Rules.Span;
   type Field_Counts is array (1 .. Max_Head_Lines) of Field_Count;
   type Rule_Table is array (1 .. Max_Rules) of Rule_Entry;
   type Value_Table is array (Value_Id) of Integer;
   type Warning_List is array (1 .. Max_Warnings) of Warning;
   type Part_Flags is array (Part_Id) of Boolean;

   type File_Info is record
      Found       : Part_Flags := [others => False];
      Lines       : Line_Table := [others => [others => (0, 0)]];
      Lines_N     : Line_Counts := [others => 0];
      Fields      : Field_Table := [others => [others => (0, 0)]];
      Fields_N    : Field_Counts := [others => 0];
      Rules       : Rule_Table := [others => (others => <>)];
      Rules_N     : Rule_Count := 0;
      Values      : Value_Table := [others => Unknown];
      Warn        : Warning_List := [others => (others => <>)];
      Warn_N      : Natural range 0 .. Max_Warnings := 0;
      Warn_Dropped : Natural := 0;
      Builtin     : Boolean := False;   --  from the built-in table: no text
   end record;

   function Well_Formed (F : File_Info; Len : Natural) return Boolean is
     ((for all P in Part_Id =>
         (for all I in 1 .. F.Lines_N (P) =>
            F.Lines (P, I).Off + F.Lines (P, I).Len <= Len))
      and then (for all L in 1 .. Max_Head_Lines =>
                  (for all K in 1 .. F.Fields_N (L) =>
                     F.Fields (L, K).Off + F.Fields (L, K).Len <= Len))
      and then (for all I in 1 .. F.Rules_N =>
                  F.Rules (I).Text.Off + F.Rules (I).Text.Len <= Len));

   --  Read a faction file from Text (0 .. Len - 1). Never fails.
   procedure Parse (Text : AC.Rules.Byte_Array; Len : Natural; F : out File_Info)
   with Pre  => Text'First = 0 and then Len <= Text'Length
                and then Len <= AC.Rules.Max_Text,
        Post => not F.Builtin and then Well_Formed (F, Len);

   --  FNV-1a over everything read (spans, numbers, rules, warnings), for
   --  the native = wasm check.
   function Hash (F : File_Info) return U32;

end AC.Faction_File;
