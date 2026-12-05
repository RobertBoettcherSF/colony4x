--  v0.28.0 save and load. The whole game is written to one versioned blob: the game state (map copy, sides, bases, units, research,
--  growth, blight, creatures, difficulty, faction traits, RNG state, turn, action log), the map, the rule tables, the faction file, the
--  start flow and the landing lineup, each as the bytes of its object, in this order, behind a header and before a checksum:
--
--     0  magic "AC4XSAVE"          8  format version          12  layout id (a hash of every section size and capacity)
--    16  turn                     20  seed                    24  hash of the game state (AC.Game.Hash)
--    28  .. 48  the six section lengths        52 .. 63  zero        64  sections        end - 4  FNV-1a of every byte before it
--
--  All numbers are 32-bit, little-endian. A blob only reads back into a build of the same layout (the layout id says so); an older
--  or newer format, another layout, cut or changed bytes and a state whose hash is not the one in the header are refused with their
--  own code, before anything is changed. Nothing is a pointer, so the bytes are the state. Plain Ada, no heap.

with AC.Faction_File;
with AC.Game;
with AC.Map;
with AC.Rules;
with AC.Setup;

package AC.Save is

   Format_Version : constant := 1;
   Header_Size    : constant := 64;
   Capacity       : constant := 1_700_000;   --  room for the largest blob (about 1.6 million bytes)

   --  Result codes (0 is success). Their own range, apart from the Act result codes.
   Save_OK       : constant := 0;
   Save_Short    : constant := 20;   --  fewer bytes than the header or the sections need
   Save_Magic    : constant := 21;   --  not one of ours
   Save_Version  : constant := 22;   --  another format version, older or newer
   Save_Layout   : constant := 23;   --  written by a build with another data layout
   Save_Checksum : constant := 24;   --  bytes changed
   Save_Invalid  : constant := 25;   --  the state inside is not a game: a count out of range, or its hash is not the header's

   subtype Byte_Array is AC.Rules.Byte_Array;

   --  The bytes a blob takes in this build
   function Needed return Natural;

   procedure Write
     (G      : AC.Game.State;
      M      : AC.Map.Map_State;
      R      : AC.Rules.Rule_Set;
      F      : AC.Faction_File.File_Info;
      Fl     : AC.Setup.Flow;
      Lineup : AC.Game.Faction_Id_Array;
      Buf    : in out Byte_Array;
      Len    : out Natural)
   with Pre => Buf'First = 0 and then Buf'Last + 1 >= Needed;

   --  Whether Buf (0 .. Len - 1) is a blob this build can read: a result code. Changes nothing.
   function Check (Buf : Byte_Array; Len : Natural) return Integer
   with Pre => Buf'First = 0 and then Len <= Buf'Length;

   --  Read it into the objects. Result is Check's code; on any code but Save_OK nothing was changed.
   procedure Read
     (Buf    : Byte_Array;
      Len    : Natural;
      G      : in out AC.Game.State;
      M      : in out AC.Map.Map_State;
      R      : in out AC.Rules.Rule_Set;
      F      : in out AC.Faction_File.File_Info;
      Fl     : in out AC.Setup.Flow;
      Lineup : in out AC.Game.Faction_Id_Array;
      Result : out Integer)
   with Pre => Buf'First = 0 and then Len <= Buf'Length;

   --  Write the checksum a blob of Len bytes should end with (tests make a well-formed blob with a false state this way)
   procedure Reseal (Buf : in out Byte_Array; Len : Natural)
   with Pre => Buf'First = 0 and then Len >= Header_Size + 4 and then Len <= Buf'Length;

end AC.Save;
