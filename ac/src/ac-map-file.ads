--  Reader for planet map files (.MP), item 3b. The format is described in
--  docs/MP-FORMAT.md; it was worked out from sample files made for this
--  project, with no code copied from anywhere. The reader never trusts
--  the bytes: a short or malformed file is refused with a result code,
--  and a bad value inside a good file becomes a warning with its byte
--  offset or tile index, read as the nearest sensible value.

with AC.Rules;

package AC.Map.File with Pure is

   Map_Bad_File : constant := 3;   --  no header, wrong sizes, or too short

   Header_Size   : constant := 2739;   --  bytes before the first tile
   Tile_Bytes    : constant := 44;
   Max_File      : constant := 524_288;

   procedure Read
     (Data   : AC.Rules.Byte_Array;
      Len    : Natural;
      M      : out Map_State;
      Result : out Integer)
   with Pre  => Data'First = 0 and then Len <= Data'Length
                and then Data'Length <= Max_File,
        Post => Valid (M)
                and then (if Result = Map_OK then M.Count > 0 else M.Count = 0);

end AC.Map.File;
