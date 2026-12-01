--  Colony4X, Alien Crossfire edition: root package.
--  Plain Ada, web-safe subset (D-001): no tasking, no heap, no access
--  types, no exception handlers, fixed-size data, integers only.

with Interfaces;

package AC with Pure is

   subtype U8 is Interfaces.Unsigned_8;
   subtype U32 is Interfaces.Unsigned_32;
   subtype U64 is Interfaces.Unsigned_64;

   --  Engine and host interface versions. Bump ABI_Version when an
   --  export changes meaning.
   ABI_Version : constant := 10;  --  2: rules (item 2), 3: map (item 3), 4: map files and places (3b), 5: start flow (4), 6: game rule options (5), 7: factions (6), 8: Enter Your Name (7), 9: sound events (8), 10: intro splash (9)

   Max_Turn : constant := 100_000;
   subtype Turn_Number is Integer range 1 .. Max_Turn;

   --  Result codes returned by Act. Zero is success; every refusal has
   --  its own number so a report can name it.
   OK               : constant := 0;
   Err_Unknown_Code : constant := 1;
   Err_Bad_Argument : constant := 2;
   Err_Log_Full     : constant := 3;
   Err_Turn_Limit   : constant := 4;
   subtype Result_Code is Integer range OK .. Err_Turn_Limit;

   --  Action codes. One entry point (AC.Game.Act) takes all of them.
   Act_End_Turn : constant := 1;
   subtype Action_Code is Integer;

   --  Event kinds (numeric, D-004). The host maps them to words.
   Ev_Game_Started   : constant := 1;
   Ev_Turn_Ended     : constant := 2;
   Ev_Action_Refused : constant := 3;
   subtype Event_Kind is Integer range Ev_Game_Started .. Ev_Action_Refused;

end AC;
