--  The game state and its one command entry point, Act. Player, AI and
--  Autoplay all change the game only through Act. Every call is logged
--  (refusals too), so a seed plus the action log replays to the same hash.
--
--  Item 1 holds only the turn counter, the random stream, the action log
--  and the event queue. Rules arrive in later items.

with AC.Random;
with AC.Setup;

package AC.Game is

   Log_Capacity   : constant := 8192;
   Event_Capacity : constant := 256;

   subtype Log_Count is Natural range 0 .. Log_Capacity;
   subtype Log_Index is Positive range 1 .. Log_Capacity;
   subtype Event_Count is Natural range 0 .. Event_Capacity;
   subtype Event_Index is Positive range 1 .. Event_Capacity;

   --  Fields of a log entry and of an event, as the host asks for them.
   Field_Turn   : constant := 0;
   Field_Code   : constant := 1;
   Field_A      : constant := 2;
   Field_B      : constant := 3;
   Field_C      : constant := 4;
   Field_Result : constant := 5;
   subtype Log_Field is Integer range Field_Turn .. Field_Result;
   subtype Event_Field is Integer range 0 .. 3;  --  turn, kind, a, b

   type State is limited private;

   --  A new game: the seed and the game rule options it was set up with
   --  (item 5). Both are part of the replay key.
   procedure Start (G : out State; Seed : Integer;
                    Rules : AC.Setup.Rule_Bits := AC.Setup.Standard_Rules)
   with Post => Turn (G) = 1 and then Actions (G) = 0
                and then Seed_Of (G) = Seed and then Events (G) = 1
                and then Rules_Of (G) = Rules;

   procedure Act
     (G : in out State; Code, A, B, C : Integer; Result : out Result_Code)
   with Pre  => Actions (G) <= Log_Capacity,
        Post => Actions (G) - Actions (G)'Old
                  = (if Actions (G)'Old < Log_Capacity then 1 else 0)
                and (Actions (G)'Old < Log_Capacity or Result = Err_Log_Full)
                and (Result = OK or Turn (G) = Turn (G)'Old);

   function Turn (G : State) return Turn_Number;
   function Seed_Of (G : State) return Integer;
   function Rules_Of (G : State) return AC.Setup.Rule_Bits;
   function Rng_State (G : State) return U32;
   function Actions (G : State) return Log_Count;
   function Log_Value (G : State; I : Log_Index; F : Log_Field) return Integer
   with Pre => I <= Actions (G);

   function Events (G : State) return Event_Count;
   function Events_Dropped (G : State) return Natural;
   function Event_Value (G : State; I : Event_Index; F : Event_Field) return Integer
   with Pre => I <= Events (G);
   procedure Clear_Events (G : in out State)
   with Post => Events (G) = 0 and Turn (G) = Turn (G)'Old;

   --  AC state hash, canonical text v2: FNV-1a of "[rs,turn,actions,rules]".
   function Hash (G : State) return U32;

private

   type Log_Entry is record
      Turn   : Turn_Number := 1;
      Code   : Integer := 0;
      A, B, C : Integer := 0;
      Result : Result_Code := OK;
   end record;
   type Log_Array is array (Log_Index) of Log_Entry;

   type Event_Entry is record
      Turn : Turn_Number := 1;
      Kind : Event_Kind := Ev_Game_Started;
      A, B : Integer := 0;
   end record;
   type Event_Array is array (Event_Index) of Event_Entry;

   type State is limited record
      Seed      : Integer := 0;
      Rules     : AC.Setup.Rule_Bits := AC.Setup.Standard_Rules;
      Rng       : AC.Random.Generator;
      Turn      : Turn_Number := 1;
      Log       : Log_Array;
      Log_Used  : Log_Count := 0;
      Ev        : Event_Array;
      Ev_Used   : Event_Count := 0;
      Ev_Dropped : Natural := 0;
   end record;

end AC.Game;
